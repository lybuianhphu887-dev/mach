// sync.js — B · Đồng bộ sổ cá nhân.
// Hai biến tách bạch: server_seq (KÉO: WHERE server_seq > since, không sót do lệch giờ) · hlc (PHÂN XỬ: bản SỬA mới hơn thắng).
// So sánh hlc nằm ngay trong câu SQL (ON CONFLICT … WHERE excluded.hlc > records.hlc) → nguyên tử, không có "ai gửi sau thắng".
// Ngày đã khoá sổ (today − BACKFILL_DAYS) — sửa đè bản đã có bị từ chối, trả bản của server về cho máy khách.
// 1.14 · body.merge: máy khách biết gộp theo trường → không cho nó ghi đè lên bản nó CHƯA THẤY (server_seq > since). Dòng bị chặn nằm trong
// `conflicts`, bản đang có nằm trong `changes`; máy khách gộp rồi đẩy lại. Máy khách cũ không gửi cờ này → vẫn luật cũ.
import { HttpError, localDayKey, localMinutes, addDays, isDayKey, BACKFILL_DAYS, DAY_BOUNDARY_HOUR, safeTz, readJson } from './util.js';

const TABLES = new Set(['habits', 'logs', 'tasks', 'focusSessions', 'pauses', 'ledger', 'settings', 'notes']);
const LOCKABLE = new Set(['logs', 'notes']);
const MAX_CHANGES = 300;
const MAX_DATA = 20000;
const PULL_LIMIT = 400;
const CLOCK_SKEW_MS = 2 * 60 * 1000;
const CLOCK_ABSURD_MS = 400 * 86400000;
const HLC_RE = /^(\d{13})-(\d{4})-([A-Za-z0-9_-]{1,32})$/;
const RESET_HLC = '0000000000000-0000-reset';
const MAX_SYNC_BODY = 2 * 1024 * 1024; // đề v11 §4.3: /sync được 2 MB (300 thay đổi × 20 KB đã là trần cứng bên trong)
const SYNC_PER_DAY = 600;              // đề v11 §4.4: vượt → 429 tới 0:00 UTC, không ghi gì thêm
const SESSION_CAP = 60, DAY_CAP = 360; // đề v11 §4.6: trần phút Phòng Cày, áp lại ở server

/** Mốc sửa muộn nhất trong những trường mà bản gửi lên KHÁC bản đang có. '' = chỉ xoá hoặc chỉ khôi phục, không đụng nội dung.
    Bản gộp từ hai máy mang mốc ngoài là giờ GỘP → phải hỏi mốc riêng của từng trường (clk), không thì chữ viết đúng ngày mà gửi muộn vẫn bị coi là sửa lại chuyện cũ. */
const NOT_CONTENT = new Set(['deletedAt', 'updatedAt', 'hlc', 'syncedHlc', 'clk']);
function lastEdit(had, sent, hlc) {
  try {
    const a = JSON.parse(had), b = JSON.parse(sent);
    const clk = b.clk?.f && b.clk.v === b.hlc ? b.clk : { b: hlc, f: {} };
    let last = '';
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (NOT_CONTENT.has(k) || JSON.stringify(a[k] ?? null) === JSON.stringify(b[k] ?? null)) continue;
      const own = clk.f[k] || clk.b, h = HLC_RE.test(own) ? own : hlc; // mốc viết sai dạng: coi như vừa sửa
      if (h > last) last = h;
    }
    return last;
  } catch { return hlc; }
}

/** Kẹp mốc hlc vượt giờ server quá xa (máy chỉnh giờ sai) — giữ bộ đếm và mã máy.
    Máy khách 1.14 tự chỉnh mốc theo giờ server và mang mốc riêng của từng trường trong `data`: kẹp mốc ngoài là hai mốc lệch nhau → chỉ kẹp khi vô lý. */
function clampHlc(hlc, now, max) {
  const m = HLC_RE.exec(hlc || '');
  if (!m) return null;
  if (Number(m[1]) > now + max) return `${String(now).padStart(13, '0')}-${m[2]}-${m[3]}`;
  return hlc;
}

export async function sync(req, env, user) {
  const now = Date.now();
  const utcDay = new Date(now).toISOString().slice(0, 10);
  if (user.sync_day === utcDay && user.sync_count >= SYNC_PER_DAY) {
    const nextUtc = Date.parse(`${utcDay}T00:00:00Z`) + 86400000;
    throw new HttpError(429, 'rate_limited', { 'Retry-After': String(Math.ceil((nextUtc - now) / 1000)) });
  }
  const body = await readJson(req, MAX_SYNC_BODY);
  const tz = safeTz(body.tz || user.tz);
  const locale = body.locale === 'en' ? 'en' : 'vi';
  const today = localDayKey(now, tz);
  const sinceBoundary = (localMinutes(now, tz) - DAY_BOUNDARY_HOUR * 60 + 1440) % 1440 + 1; // +1: phút đang chạy dở
  const lockBefore = addDays(today, -BACKFILL_DAYS);
  const since = Math.max(0, Number(body.since) || 0);
  const DB = env.DB;

  // 1 · Nhập sổ kiểu "Thay toàn bộ": mọi bản ghi cũ trên server thành bia mộ có hlc nhỏ nhất (bản nhập mới luôn thắng).
  if (body.replace === true) {
    await DB.batch([
      DB.prepare('UPDATE users SET seq = seq + (SELECT COUNT(*) FROM records WHERE user_id = ?1) WHERE id = ?1').bind(user.id),
      DB.prepare(`UPDATE records SET deleted = 1, data = NULL, hlc = ?2,
          server_seq = (SELECT seq FROM users WHERE id = ?1) - x.rn + 1
        FROM (SELECT tbl AS t, rid AS r, row_number() OVER (ORDER BY server_seq) AS rn FROM records WHERE user_id = ?1) AS x
        WHERE records.user_id = ?1 AND records.tbl = x.t AND records.rid = x.r`).bind(user.id, RESET_HLC),
    ]);
  }

  // 2 · Kiểm tra từng thay đổi
  const raw = Array.isArray(body.changes) ? body.changes.slice(0, MAX_CHANGES) : [];
  const clean = [];
  for (const c of raw) {
    if (!c || !TABLES.has(c.tbl) || typeof c.rid !== 'string' || !c.rid || c.rid.length > 120) continue;
    const hlc = clampHlc(c.hlc, now, body.merge ? CLOCK_ABSURD_MS : CLOCK_SKEW_MS);
    if (!hlc) continue;
    const data = c.deleted ? null : (typeof c.data === 'string' ? c.data : JSON.stringify(c.data ?? null));
    if (data && data.length > MAX_DATA) continue;
    clean.push({ tbl: c.tbl, rid: c.rid, data, hlc, deleted: c.deleted ? 1 : 0, day: isDayKey(c.day) ? c.day : null });
  }

  // 3 · Ngày đã khoá sổ: không cho sửa đè bản đã có trên server
  const rejected = [];
  let accepted = clean;
  const lockCandidates = clean.filter((c) => LOCKABLE.has(c.tbl) && c.day && c.day < lockBefore);
  if (lockCandidates.length) {
    // CROSS JOIN = giữ đúng thứ tự: đi từng dòng gửi lên rồi tra khoá chính. JOIN thường thì SQLite quét cả sổ của người này cho TỪNG dòng gửi lên
    // (sổ 5.000 dòng × lô 250 = 1,25 triệu dòng đọc mỗi lượt, trong khi gói free cho cả app 5 triệu dòng mỗi ngày).
    const existing = await DB.prepare(`SELECT r.tbl, r.rid, r.data, r.hlc, r.deleted, r.day, r.server_seq FROM json_each(?2) j CROSS JOIN records r
      ON r.user_id = ?1 AND r.tbl = json_extract(j.value, '$.tbl') AND r.rid = json_extract(j.value, '$.rid')`).bind(user.id, JSON.stringify(lockCandidates.map((c) => ({ tbl: c.tbl, rid: c.rid })))).all();
    const byKey = new Map(existing.results.map((r) => [`${r.tbl}|${r.rid}`, r]));
    accepted = clean.filter((c) => {
      const cur = byKey.get(`${c.tbl}|${c.rid}`);
      if (!cur || !LOCKABLE.has(c.tbl) || !c.day || c.day >= lockBefore) return true;
      if (cur.hlc === RESET_HLC || cur.data === c.data) return true;
      // Khoá sổ là khoá việc SỬA LẠI chuyện cũ, không phải khoá việc GỬI MUỘN: sửa lúc ngày đó còn mở (máy không có mạng tới hôm nay) thì nhận.
      // Xoá cả một nếp (và hoàn tác) kéo theo mọi tick cũ của nó: không phải sửa nội dung ngày cũ. Từ chối là tick của nếp đã xoá sống lại.
      const edit = cur.data && c.data ? lastEdit(cur.data, c.data, c.hlc) : c.hlc;
      if (!edit || localDayKey(Number(edit.slice(0, 13)), tz) <= addDays(c.day, BACKFILL_DAYS)) return true;
      if (c.hlc > cur.hlc) { rejected.push(cur); return false; }
      return true; // bản cũ hơn: câu SQL tự bỏ qua
    });
  }

  // 4 · Ghi: cấp server_seq + so hlc trong CÙNG một transaction
  const stmts = [];
  const n = accepted.length;
  const guard = body.merge && body.replace !== true ? 1 : 0;
  let conflictAt = -1;
  stmts.push(DB.prepare(`UPDATE users SET seq = seq + ?2, tz = ?3, locale = ?4,
      sync_count = CASE WHEN sync_day = ?5 THEN sync_count + 1 ELSE 1 END, sync_day = ?5 WHERE id = ?1`).bind(user.id, n, tz, locale, utcDay));
  if (n) {
    stmts.push(DB.prepare(`INSERT INTO records (user_id, tbl, rid, data, hlc, deleted, day, server_seq)
      SELECT ?1, json_extract(j.value, '$.tbl'), json_extract(j.value, '$.rid'), json_extract(j.value, '$.data'),
             json_extract(j.value, '$.hlc'), json_extract(j.value, '$.deleted'), json_extract(j.value, '$.day'),
             (SELECT seq FROM users WHERE id = ?1) - ?3 + 1 + j.key
      FROM json_each(?2) j WHERE true
      ON CONFLICT (user_id, tbl, rid) DO UPDATE SET data = excluded.data, hlc = excluded.hlc, deleted = excluded.deleted,
        day = excluded.day, server_seq = excluded.server_seq
      WHERE excluded.hlc > records.hlc AND (?4 = 0 OR records.server_seq <= ?5)`).bind(user.id, JSON.stringify(accepted), n, guard, since));
    if (body.merge) {
      // Dòng nào sau câu trên vẫn không mang mốc vừa gửi = không được nhận.
      conflictAt = stmts.push(DB.prepare(`SELECT r.tbl, r.rid FROM json_each(?2) j CROSS JOIN records r
        ON r.user_id = ?1 AND r.tbl = json_extract(j.value, '$.tbl') AND r.rid = json_extract(j.value, '$.rid')
        WHERE r.hlc <> json_extract(j.value, '$.hlc')`).bind(user.id, JSON.stringify(accepted.map(({ tbl, rid, hlc }) => ({ tbl, rid, hlc }))))) - 1;
    }
  }

  // Bốn bảng dưới đây được client gửi lại ĐỦ CẢ CỬA SỔ 21 ngày mỗi lượt đồng bộ, dù không đổi gì. D1 tính mọi dòng UPDATE là một dòng ghi
  // (kể cả ghi đè đúng giá trị cũ), gói free chỉ có 100.000 dòng/ngày cho CẢ APP và từ 1/9/2026 vượt là mọi truy vấn bị từ chối tới 0:00 UTC.
  // → mỗi câu upsert có WHERE so giá trị: chỉ ghi dòng thật sự khác (`IS NOT` để NULL cũng so được).

  // Tóm tắt ngày cho phòng đua (C) — chỉ 4 cờ, ≤ 21 ngày gần nhất
  const days = (Array.isArray(body.days) ? body.days : [])
    .filter((d) => d && isDayKey(d.date) && d.date <= today && d.date >= addDays(today, -21)).slice(0, 22)
    .map((d) => ({ date: d.date, tron: d.tron ? 1 : 0, patched: d.patched ? 1 : 0, imported: d.imported ? 1 : 0, paused: d.paused ? 1 : 0, full: d.full ? 1 : 0 }));
  if (days.length) {
    stmts.push(DB.prepare(`INSERT INTO room_days (user_id, date, tron, patched, imported, paused, full)
      SELECT ?1, json_extract(j.value, '$.date'), json_extract(j.value, '$.tron'), json_extract(j.value, '$.patched'),
             json_extract(j.value, '$.imported'), json_extract(j.value, '$.paused'), json_extract(j.value, '$.full')
      FROM json_each(?2) j WHERE true
      ON CONFLICT (user_id, date) DO UPDATE SET tron = excluded.tron, patched = excluded.patched, imported = excluded.imported, paused = excluded.paused, full = excluded.full
      WHERE room_days.tron IS NOT excluded.tron OR room_days.patched IS NOT excluded.patched OR room_days.imported IS NOT excluded.imported
        OR room_days.paused IS NOT excluded.paused OR room_days.full IS NOT excluded.full`)
      .bind(user.id, JSON.stringify(days)));
  }
  // Số nếp còn lại (D) — hôm nay + 7 ngày tới
  const remind = (Array.isArray(body.remind) ? body.remind : [])
    .filter((d) => d && isDayKey(d.date) && d.date >= today && d.date <= addDays(today, 8)).slice(0, 9)
    .map((d) => ({ date: d.date, left: Math.max(0, Math.min(20, Number(d.left) || 0)) }));
  if (remind.length) {
    stmts.push(DB.prepare(`INSERT INTO remind_days (user_id, date, left_count)
      SELECT ?1, json_extract(j.value, '$.date'), json_extract(j.value, '$.left') FROM json_each(?2) j WHERE true
      ON CONFLICT (user_id, date) DO UPDATE SET left_count = excluded.left_count
      WHERE remind_days.left_count IS NOT excluded.left_count`).bind(user.id, JSON.stringify(remind)));
    stmts.push(DB.prepare('DELETE FROM remind_days WHERE user_id = ?1 AND date < ?2').bind(user.id, addDays(today, -7)));
  }
  // Tên thói quen cho phòng: chỉ ghi vào phòng nơi người dùng ĐÃ bật show_habits (tắt thì cột đã bị xoá NULL)
  if (Array.isArray(body.habitNames)) {
    const names = body.habitNames.slice(0, 5).map((s) => String(s).trim().slice(0, 40)).filter(Boolean);
    stmts.push(DB.prepare('UPDATE room_members SET habit_names = ?2 WHERE user_id = ?1 AND show_habits = 1 AND habit_names IS NOT ?2').bind(user.id, JSON.stringify(names)));
  }
  // Phòng Cày (đề v9.1 §9.6): phút đã lọc theo mục tiêu + áp trần ở CLIENT. Server chỉ đếm, không biết nếp nào.
  const roomDays = (Array.isArray(body.roomDays) ? body.roomDays : [])
    .filter((d) => d && typeof d.roomId === 'string' && isDayKey(d.date) && d.date <= today && d.date >= addDays(today, -21)).slice(0, 8 * 22)
    .map((d) => {
      const sessions = Math.max(0, Math.min(50, Math.round(Number(d.sessions) || 0)));
      if (d.minutes == null) return { roomId: d.roomId, date: d.date, minutes: null, sessions };
      // Không tin số client: ≤ 360/ngày · ≤ 60 × số phiên · hôm nay thì ≤ số phút đã trôi từ mốc sang ngày (4:00).
      let minutes = Math.max(0, Math.min(DAY_CAP, sessions * SESSION_CAP, Math.round(Number(d.minutes) || 0)));
      if (d.date === today) minutes = Math.min(minutes, sinceBoundary);
      return { roomId: d.roomId, date: d.date, minutes, sessions };
    });
  if (roomDays.length) {
    // Dòng đã có: phút không tăng nhanh hơn thời gian thật đã trôi từ lần ghi trước (+2 phút lệch đồng hồ). Giảm thì luôn được.
    // "Lần ghi trước" = lần con số thật sự đổi (không phải lượt đồng bộ gần nhất): máy khác để mở sẵn không còn ăn mất phần phút của máy đang offline.
    stmts.push(DB.prepare(`INSERT INTO room_day (room_id, user_id, date, minutes, sessions, updated_at)
      SELECT json_extract(j.value, '$.roomId'), ?1, json_extract(j.value, '$.date'), json_extract(j.value, '$.minutes'), json_extract(j.value, '$.sessions'), ?3
      FROM json_each(?2) j
      WHERE EXISTS (SELECT 1 FROM room_members m JOIN rooms r ON r.id = m.room_id
        WHERE m.user_id = ?1 AND m.room_id = json_extract(j.value, '$.roomId') AND r.state = 'active') -- phòng đang ngủ: chỉ đọc
      ON CONFLICT (room_id, user_id, date) DO UPDATE SET
        minutes = CASE WHEN excluded.minutes IS NULL THEN NULL
          ELSE MIN(excluded.minutes, COALESCE(room_day.minutes, 0) + (excluded.updated_at - room_day.updated_at) / 60000 + 2) END,
        sessions = excluded.sessions, updated_at = excluded.updated_at
      WHERE room_day.minutes IS NOT excluded.minutes OR room_day.sessions IS NOT excluded.sessions`)
      .bind(user.id, JSON.stringify(roomDays), now));
  }
  // Đề v13 §2.5: phút theo nhánh của mục tiêu chung — client đã lọc + áp trần; server chỉ cộng, không biết tên việc.
  const roomFacets = (Array.isArray(body.roomFacets) ? body.roomFacets : [])
    .filter((d) => d && typeof d.roomId === 'string' && isDayKey(d.date) && d.date <= today && d.date >= addDays(today, -21)
      && Number.isInteger(d.g) && d.g >= 0 && d.g < 2 && Number.isInteger(d.f) && d.f >= 0 && d.f < 6).slice(0, 600)
    .map((d) => {
      let minutes = Math.max(0, Math.min(DAY_CAP, Math.round(Number(d.minutes) || 0)));
      if (d.date === today) minutes = Math.min(minutes, sinceBoundary);
      return { roomId: d.roomId, date: d.date, g: d.g, f: d.f, minutes };
    });
  if (roomFacets.length) {
    // Cùng luật chống thổi phút như room_day: không tăng nhanh hơn thời gian thật (+2 phút). Chỉ Phòng Lửa đang thức.
    stmts.push(DB.prepare(`INSERT INTO room_day_facet (room_id, user_id, date, goal_idx, facet_idx, minutes, updated_at)
      SELECT json_extract(j.value, '$.roomId'), ?1, json_extract(j.value, '$.date'), json_extract(j.value, '$.g'), json_extract(j.value, '$.f'), json_extract(j.value, '$.minutes'), ?3
      FROM json_each(?2) j
      WHERE EXISTS (SELECT 1 FROM room_members m JOIN rooms r ON r.id = m.room_id
        WHERE m.user_id = ?1 AND m.room_id = json_extract(j.value, '$.roomId') AND r.state = 'active' AND r.kind = 'cay')
      ON CONFLICT (room_id, user_id, date, goal_idx, facet_idx) DO UPDATE SET
        minutes = MIN(excluded.minutes, room_day_facet.minutes + (excluded.updated_at - room_day_facet.updated_at) / 60000 + 2),
        updated_at = excluded.updated_at
      WHERE room_day_facet.minutes IS NOT excluded.minutes`)
      .bind(user.id, JSON.stringify(roomFacets), now));
  }
  const done = await DB.batch(stmts);

  // 5 · Kéo thay đổi
  const pulled = await DB.prepare(`SELECT tbl, rid, data, hlc, deleted, server_seq FROM records
    WHERE user_id = ?1 AND server_seq > ?2 ORDER BY server_seq LIMIT ?3`).bind(user.id, since, PULL_LIMIT).all();
  const changes = pulled.results;
  return {
    changes,
    seq: changes.length ? changes[changes.length - 1].server_seq : since,
    more: changes.length === PULL_LIMIT,
    rejected,
    accepted: n,
    today,
    ...(body.merge ? { conflicts: conflictAt < 0 ? [] : done[conflictAt].results } : {}),
    // Máy khách nhớ một mốc xa hơn mọi mốc từng cấp: server vừa được khôi phục về bản cũ → máy khách phải kéo lại từ đầu, không thì bỏ sót.
    ...(since > user.seq + n ? { reset: true } : {}),
  };
}
