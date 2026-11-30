// tools/demo-seed.js — dữ liệu mẫu 28 tuần cho bản xem thử và để thử local.
// Đủ để thử MỌI thứ của v6: 4 tháng + "‹ Trước" vẫn còn dữ liệu · ≥ 2 Ngày Đỉnh · ≥ 3 ngày dùng phao
// · ≥ 3 ngày làm gọn · thói quen đếm số có ngày dở dang · 6 ghi chú · whyStarted cho cả 3 thói quen
// · một việc cha có việc con · một việc hẹn ngày mai · vài ngày chỉ xong một phần việc · một lần đứt mạch gần đây.
// Dùng: const { seedDemo } = await import('./tools/demo-seed.js'); await seedDemo(db, { addDays, dayKey });

export async function seedDemo(db, { addDays, dayKey }) {
  const DAYS = 28 * 7;
  const today = dayKey();
  const start = addDays(today, -DAYS);
  const now = Date.now();
  const id = () => crypto.randomUUID();
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  await Promise.all(['habits', 'logs', 'tasks', 'focusSessions', 'pauses', 'dailySummary', 'runtime', 'notes'].map((t) => db[t].clear()));

  const H = (name, kind, schedule, miniLabel, extra) => ({
    id: id(), name, kind, schedule, miniLabel, startDate: start, createdAt: now, archivedAt: null, deletedAt: null, updatedAt: now, ...extra,
  });
  const gym = H('Đi tập', 'binary', { type: 'timesPerWeek', n: 4 }, 'Vận động ở nhà 15 phút',
    { sortOrder: 0, iconKey: 'dumbbell', whyStarted: 'Muốn đủ sức đứng lớp cả ngày mà không đuối.' });
  const read = H('Đọc sách', 'duration', { type: 'daily', restDays: [] }, 'Đọc 5 phút, hoặc một trang',
    { sortOrder: 1, durationTargetMs: 25 * 60000, iconKey: 'book', whyStarted: 'Đọc để có chuyện hay kể cho học viên.' });
  const hsk = H('Học HSK', 'counter', { type: 'daily', restDays: [] }, 'Ôn lại 5 từ cũ',
    { sortOrder: 2, countTarget: 20, countUnit: 'từ', iconKey: 'brush', whyStarted: 'Đi Đài Loan mùa hè tới mà không cần phiên dịch.' });

  const logs = [], sessions = [], tasks = [], notes = [];
  const L = (h, d, status, hh, extra = {}) => logs.push({ id: id(), habitId: h.id, date: d, status, checkedAtUtc: Date.parse(`${d}T${hh}`), updatedAt: now, ...extra });
  const PEAKS = new Set([40, 95, 150, 176]);         // Ngày Đỉnh: đủ thói quen + 4 giờ + 5 việc
  const READ_SINGLE_MISS = new Set([60, 100, 140]);  // trượt lẻ sau chuỗi dài → phao vá
  const READ_GAP = [DAYS - 6, DAYS - 5, DAYS - 4, DAYS - 3]; // nghỉ 4 ngày gần đây → vượt 2 phao → đứt mạch

  for (let i = 0; i < DAYS; i++) {
    const d = addDays(start, i);
    const wd = new Date(`${d}T12:00`).getDay();
    const peak = PEAKS.has(i);
    if (peak || ([1, 3, 5, 6].includes(wd) && rnd() > 0.15)) L(gym, d, 'done', '07:00');
    if (peak) L(read, d, 'done', '22:30');
    else if (!READ_SINGLE_MISS.has(i) && !READ_GAP.includes(i)) {
      if (i % 17 === 5) L(read, d, 'mini', '22:40');      // làm gọn
      else if (rnd() > 0.03) L(read, d, 'done', '22:30');
    }
    if (!peak && i % 19 === 3) L(hsk, d, 'progress', '12:10', { count: 8 + (i % 9) }); // dở dang: ô nhạt, mạch vẫn đứt
    else if (peak || rnd() > 0.12) L(hsk, d, 'done', '12:00', { count: 20 });

    // Ngày thường: 0–60 phút → hiếm khi chạm ngưỡng; Ngày Đỉnh chủ yếu đến từ các ngày dựng sẵn ở PEAKS
    const fm = peak ? 240 : [0, 0, 25, 25, 25, 50, 50, 60][Math.floor(rnd() * 8)];
    if (fm) sessions.push({ id: id(), date: d, focusedMs: fm * 60000, plannedMs: fm * 60000, completed: true, startedAtUtc: Date.parse(`${d}T09:00`), endedAtUtc: Date.parse(`${d}T09:00`) + fm * 60000, targetType: 'none', targetId: null, pauses: [], updatedAt: now });
    const tn = peak ? 5 : Math.floor(rnd() * 3);
    for (let k = 0; k < tn; k++) tasks.push({ id: id(), title: `Việc ${i + 1}.${k + 1}`, dueDate: d, originalDueDate: d, createdAt: Date.parse(`${d}T08:00`), sortOrder: Date.parse(`${d}T08:00`) + k, completedAt: Date.parse(`${d}T18:00`), completedDate: d, parentTaskId: null, updatedAt: now });
  }
  // Hôm nay: HSK dở dang 12/20; Đọc sách + Đi tập chưa làm
  L(hsk, today, 'progress', '12:00', { count: 12 });

  const NOTES = ['Lớp tối nay học viên hỏi nhiều, vui.', 'Mệt nhưng vẫn đọc được 10 trang.', 'Mưa cả ngày, tập ở nhà.', 'Chấm xong 12 bài Writing.', 'Học được 20 chữ Hán mới.', 'Ngủ sớm, mai dậy chạy.'];
  NOTES.forEach((text, j) => { const d = addDays(start, 15 + j * 33); notes.push({ id: d, date: d, text, updatedAt: now, deletedAt: null }); });

  const T = (title, ago, k, extra = {}) => ({ id: id(), title, dueDate: addDays(today, -ago), originalDueDate: addDays(today, -ago), createdAt: now - ago * 864e5, sortOrder: k, completedAt: null, completedDate: null, parentTaskId: null, updatedAt: now, ...extra });
  const parent = T('Soạn đề kiểm tra giữa kỳ', 0, 1);
  tasks.push(parent, T('Trả lời email phụ huynh', 4, 2), T('Soạn giáo án IELTS tuần sau', 8, 3));
  // Việc cha 4 bước, xong 2 → pin nhích đúng nửa suất của việc đó
  ['Chọn bài đọc', 'Viết 10 câu hỏi', 'Làm đáp án', 'In đề'].forEach((title, k) => tasks.push({
    ...T(title, 0, 10 + k), parentTaskId: parent.id, completedAt: k < 2 ? now - 3600e3 : null, completedDate: k < 2 ? today : null,
  }));
  // Một việc đã xong hôm nay — pin không phải 0, cũng không phải 100
  tasks.push({ ...T('Gửi hoá đơn tháng này', 0, 4), completedAt: now - 1800e3, completedDate: today });
  // Việc hẹn ngày mai: không hiện ở Hôm nay, nằm trong Kho có nhãn ngày
  tasks.push({ ...T('Mua sách HSK 4', -1, 5) });

  await db.habits.bulkPut([gym, read, hsk]);
  await db.logs.bulkPut(logs);
  await db.focusSessions.bulkPut(sessions);
  await db.tasks.bulkPut(tasks);
  await db.notes.bulkPut(notes);
  try { Object.keys(localStorage).filter((k) => k.startsWith('mach.breakSeen')).forEach((k) => localStorage.removeItem(k)); } catch { /* bỏ qua */ }
  return { logs: logs.length, tasks: tasks.length, sessions: sessions.length, notes: notes.length };
}
