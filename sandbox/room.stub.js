// sandbox/room.stub.js — "server phòng" giả cho sandbox (đề v11 §6.3). Không có mạng: dữ liệu nằm ở db.runtime['sbx.rooms']
// của DB nep-sandbox. Trả về đúng dạng /rooms của Worker để giao diện Phòng chạy như thật.
import { db, getRuntime, setRuntime } from '../db.js';
import { dayKey, addDays, weekStart } from '../engine/dates.js';

const KEY = 'sbx.rooms';
const err = (status, code) => ({ __error: code, status });
const code6 = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
const rid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 24);
const FAKE = ['Lan', 'Minh', 'Khoa', 'Vy'];

/** Cùng luật asGoals của Worker: chuỗi cũ hoặc { name, facets }. */
const goalsOf = (r) => (r.goals || []).map((x) => (typeof x === 'string' ? { name: x, facets: [] } : { name: x.name, facets: x.facets || [] }));
async function load() { return (await getRuntime(KEY)) || { rooms: [] }; }
async function save(s) { if (db.name !== 'nep-sandbox') throw new Error('not sandbox'); await setRuntime(KEY, s); }

/** Phòng mẫu: 1 phòng Nếp + 1 phòng Cày, mỗi phòng 3 người giả + mình. Gọi từ bảng kịch bản. */
export async function seedRooms() {
  const mk = (name, kind, stake, goals) => ({
    id: rid(), code: code6(), codeExpiresAt: Date.now() + 30 * 864e5, name, kind, stake, goals, owner: true,
    me: { name: 'Mình', acceptKnock: true, showHabits: false, showPresence: true },
    others: FAKE.slice(0, 3).map((n, i) => ({ id: rid(), name: n, seed: i + 1, acceptKnock: i !== 2 })),
  });
  const nep = mk('Phòng thử · Nếp', 'nep', 'Thua bao trà sữa', []);
  const cay = mk('Phòng thử · Cày', 'cay', '', [{ name: 'IELTS', facets: ['Speaking', 'Listening', 'Writing', 'Từ vựng'] }, 'Code']);
  // Đề v11 Đợt 6: phòng Nếp mình làm chủ (giao việc, xem tiến độ) · phòng Cày người khác làm chủ (mình nhận việc), im 47 ngày
  const [a, b, c] = nep.others.map((o) => o.id);
  const t0 = Date.now();
  const st = (doneAt, focusedMs) => ({ doneAt, focusedMs });
  nep.tasks = [
    { id: rid(), title: 'Đọc chương 3, tóm tắt 5 ý', plannedMin: 45, dueDate: addDays(dayKey(), 2), parentId: null, assigneeId: null, withdrawn: false,
      states: { [a]: st(t0 - 3600e3, 52 * 60000), [b]: st(null, 15 * 60000) } },
    { id: 'nstep1', title: 'Làm 20 câu trắc nghiệm', plannedMin: 30, dueDate: null, parentId: null, assigneeId: c, withdrawn: false, states: { [c]: st(null, 10 * 60000) } },
    { id: rid(), title: 'Câu 1–10', parentId: 'nstep1', assigneeId: c, withdrawn: false, states: { [c]: st(t0, 0) } },
    { id: rid(), title: 'Câu 11–20', parentId: 'nstep1', assigneeId: c, withdrawn: false, states: {} },
    { id: rid(), title: 'Nghe podcast 15 phút', plannedMin: 15, parentId: null, assigneeId: null, withdrawn: true, states: {} },
  ];
  cay.owner = false;
  cay.idleDays = 47;
  cay.others[0].owner = true;
  cay.tasks = [
    { id: 'cstep1', title: 'Viết Task 2: đề Technology', plannedMin: 40, dueDate: dayKey(), parentId: null, assigneeId: null, withdrawn: false, states: {} },
    { id: rid(), title: 'Dàn ý', parentId: 'cstep1', assigneeId: null, withdrawn: false, states: { me: st(t0, 0) } },
    { id: rid(), title: 'Viết bài 250 chữ', parentId: 'cstep1', assigneeId: null, withdrawn: false, states: {} },
    { id: rid(), title: 'Học 20 từ chủ đề Environment', plannedMin: 20, parentId: null, assigneeId: null, withdrawn: false, states: {} },
    { id: rid(), title: 'Chữa đề Reading Test 3', plannedMin: 60, parentId: null, assigneeId: null, withdrawn: true, states: {} },
  ];
  const sleepy = mk('Phòng cũ · ôn thi', 'nep', '', []);
  sleepy.dormant = true;
  await save({ rooms: [nep, cay, sleepy] });
}

/** Ô của một người giả: tất định theo seed + ngày → tải lại không nhảy lung tung. */
function fakeCells(kind, seed, dates, today) {
  return dates.map((k) => {
    if (k > today) return 'future';
    const n = [...k].reduce((a, c) => a + c.charCodeAt(0), seed * 7);
    return n % (seed + 2) === 0 ? 'none' : 'tron';
  });
}

function view(s, weekParam) {
  const today = dayKey();
  const from = weekParam && /^\d{4}-\d{2}-\d{2}$/.test(weekParam) ? weekStart(weekParam) : weekStart(today);
  const dates = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const final = today > addDays(dates[6], 2);
  const dormant = s.rooms.filter((r) => r.dormant).map((r) => ({ id: r.id, name: r.name, kind: r.kind }));
  const rooms = s.rooms.filter((r) => !r.dormant).map((r) => {
    const rows = [
      { me: true, id: 'me', name: r.me.name, cells: dates.map((k, i) => (k > today ? 'future' : i % 3 === 2 ? 'none' : 'tron')), settings: { acceptKnock: r.me.acceptKnock, showHabits: r.me.showHabits, showPresence: r.me.showPresence, hideTasks: !!r.me.hideTasks } },
      ...r.others.map((o) => ({ me: false, id: o.id, name: o.name, cells: fakeCells(r.kind, o.seed, dates, today), canKnock: o.acceptKnock && !s.knockedToday, atDesk: o.seed === 1 })),
    ].map((m) => {
      const tron = m.cells.filter((c) => c === 'tron').length;
      return { ...m, score: r.kind === 'cay' ? tron * 47 : tron, stamps: [], habits: null };
    });
    rows.sort((a, b) => b.score - a.score);
    let rank = 0, last = null;
    rows.forEach((m, i) => { if (m.score !== last) { rank = i + 1; last = m.score; } m.rank = rank; });
    if (rows[0]) rows[0].stamps = ['steady'];
    const tasks = (r.tasks || []).map((x) => ({
      id: x.id, title: x.title, plannedMin: x.plannedMin ?? null, dueDate: x.dueDate ?? null, parentId: x.parentId ?? null, assigneeId: x.assigneeId ?? null,
      withdrawn: !!x.withdrawn, mine: r.owner ? null : (x.states?.me || null), ...(r.owner ? { states: x.states || {} } : {}),
    }));
    return { id: r.id, code: r.code, codeExpiresAt: r.codeExpiresAt, name: r.name, stake: r.stake || '', owner: r.owner, kind: r.kind, goals: goalsOf(r).map((g) => g.name), members: rows,
      goalSets: r.kind === 'cay' ? goalsOf(r).map((g, gi) => ({ ...g, facetMin: g.facets.map((f, fi) => (f ? ((gi + 1) * 37 + fi * 23) % 140 : 0)) })) : [],
      idleDays: r.idleDays || 0, dormantAfter: 60, tasks };
  });
  return { rooms, dormant, knocks: [], today, week: { from, to: dates[6], dates, final }, knockedToday: !!s.knockedToday };
}

export async function handle(method, path, body = {}) {
  const [p, q] = path.split('?');
  const s = await load();
  const find = (id) => s.rooms.find((r) => r.id === id);
  let m;
  if (p === '/rooms' && method === 'GET') return view(s, new URLSearchParams(q || '').get('week'));
  if (p === '/rooms' && method === 'POST') {
    if (s.rooms.length >= 3) return err(409, 'too_many_rooms');
    s.rooms.push({ id: rid(), code: code6(), codeExpiresAt: Date.now() + 30 * 864e5, name: String(body.name || 'Phòng').slice(0, 40), kind: body.kind === 'cay' ? 'cay' : 'nep',
      stake: String(body.stake || '').slice(0, 80), goals: body.goals || [], owner: true,
      me: { name: String(body.displayName || 'Mình').slice(0, 40), acceptKnock: true, showHabits: false, showPresence: true },
      others: [{ id: rid(), name: FAKE[3], seed: 4, acceptKnock: true }] });
    await save(s); return { ok: true };
  }
  if (p === '/rooms/join' && method === 'POST') {
    const r = s.rooms.find((x) => x.code === String(body.code || '').toUpperCase());
    return r ? { ok: true, roomId: r.id } : err(404, 'no_room');
  }
  if ((m = p.match(/^\/rooms\/(\w+)\/knock$/)) && method === 'POST') { s.knockedToday = true; await save(s); return { ok: true }; }
  if ((m = p.match(/^\/rooms\/(\w+)\/code$/)) && method === 'POST') { const r = find(m[1]); if (!r) return err(404, 'no_room'); r.code = code6(); r.codeExpiresAt = Date.now() + 30 * 864e5; await save(s); return { code: r.code, codeExpiresAt: r.codeExpiresAt }; }
  if ((m = p.match(/^\/rooms\/(\w+)\/me$/))) {
    const r = find(m[1]); if (!r) return err(404, 'no_room');
    if (method === 'DELETE') { s.rooms = s.rooms.filter((x) => x !== r); await save(s); return { ok: true }; }
    if (method === 'PATCH') {
      if (body.displayName) r.me.name = String(body.displayName).slice(0, 40);
      for (const k of ['acceptKnock', 'showHabits', 'showPresence', 'hideTasks']) if (typeof body[k] === 'boolean') r.me[k] = body[k];
      await save(s); return { ok: true };
    }
  }
  if ((m = p.match(/^\/rooms\/(\w+)$/))) {
    const r = find(m[1]); if (!r) return err(404, 'no_room');
    if (method === 'DELETE') { s.rooms = s.rooms.filter((x) => x !== r); await save(s); return { ok: true }; }
    if (method === 'PATCH') {
      if (typeof body.stake === 'string') r.stake = body.stake.slice(0, 80);
      if (Array.isArray(body.goals)) { if (r.kind !== 'cay') return err(400, 'no_goals'); r.goals = body.goals.slice(0, 2).map((g, i) => ({ name: String(g.name || goalsOf(r)[i]?.name || '').slice(0, 40), facets: (g.facets || []).slice(0, 6).map((x) => String(x).slice(0, 24)) })).filter((g) => g.name); }
      await save(s); return { ok: true };
    }
  }
  /* ---------- Đề v11 Đợt 6: bài giao + vòng đời (cùng luật quyền với Worker) ---------- */
  if ((m = p.match(/^\/rooms\/(\w+)\/keep$/)) && method === 'POST') { const r = find(m[1]); if (!r) return err(404, 'not_member'); r.dormant = false; r.idleDays = 0; await save(s); return { ok: true }; }
  if ((m = p.match(/^\/rooms\/(\w+)\/tasks$/)) && method === 'POST') {
    const r = find(m[1]); if (!r) return err(404, 'not_member');
    if (!r.owner) return err(403, 'owner_only');
    const title = String(body.title || '').trim().slice(0, 120); if (!title) return err(400, 'bad_title');
    r.tasks = r.tasks || [];
    const parent = body.parentId ? r.tasks.find((x) => x.id === body.parentId && !x.parentId && !x.withdrawn) : null;
    if (body.parentId && !parent) return err(400, 'bad_parent');
    r.tasks.push({ id: rid(), title, plannedMin: parent ? null : Number(body.plannedMin) || null, dueDate: parent ? null : body.dueDate || null,
      parentId: parent?.id || null, assigneeId: parent ? parent.assigneeId : body.assigneeId || null, withdrawn: false, states: {} });
    await save(s); return { ok: true };
  }
  if ((m = p.match(/^\/rooms\/(\w+)\/tasks\/(\w+)$/)) && method === 'PATCH') {
    const r = find(m[1]); if (!r) return err(404, 'not_member');
    if (!r.owner) return err(403, 'owner_only');
    const x = (r.tasks || []).find((y) => y.id === m[2]); if (!x) return err(404, 'no_task');
    if (typeof body.withdrawn === 'boolean') for (const y of r.tasks) if (y === x || y.parentId === x.id) y.withdrawn = body.withdrawn;
    if (typeof body.title === 'string' && body.title.trim()) x.title = body.title.trim().slice(0, 120);
    if ('plannedMin' in body) x.plannedMin = Number(body.plannedMin) || null;
    if ('dueDate' in body) x.dueDate = body.dueDate || null;
    await save(s); return { ok: true };
  }
  // Đề v13 §5: xoá hẳn chỉ khi chưa ai đụng (cùng luật Worker) — có người đụng thì { deleted: false }
  if ((m = p.match(/^\/rooms\/(\w+)\/tasks\/(\w+)$/)) && method === 'DELETE') {
    const r = find(m[1]); if (!r) return err(404, 'not_member');
    if (!r.owner) return err(403, 'owner_only');
    const x = (r.tasks || []).find((y) => y.id === m[2] && !y.parentId); if (!x) return err(404, 'no_task');
    const fam = r.tasks.filter((y) => y === x || y.parentId === x.id);
    const touched = fam.some((y) => Object.values(y.states || {}).some((st) => st?.doneAt || st?.focusedMs > 0));
    if (touched) return { deleted: false };
    r.tasks = r.tasks.filter((y) => !fam.includes(y));
    await save(s); return { deleted: true };
  }
  if ((m = p.match(/^\/rooms\/(\w+)\/tasks\/(\w+)\/state$/)) && method === 'PUT') {
    const r = find(m[1]); if (!r) return err(404, 'not_member');
    const x = (r.tasks || []).find((y) => y.id === m[2]); if (!x) return err(404, 'no_task');
    if (r.owner) return err(403, 'not_assignee');
    if (x.withdrawn) return err(409, 'withdrawn');
    const cur = x.states.me || { doneAt: null, focusedMs: 0 };
    if (typeof body.done === 'boolean') cur.doneAt = body.done ? cur.doneAt || Date.now() : null;
    if (body.focusedMs != null) cur.focusedMs = Math.max(0, Math.min(12 * 3600e3, Number(body.focusedMs) || 0));
    x.states.me = cur;
    await save(s); return { ok: true };
  }
  if (p === '/knocks/seen' || p === '/presence') return { ok: true };
  return err(501, 'sandbox'); // nhắc tối, đăng nhập, đồng bộ…: không tồn tại trong sandbox
}
