// sandbox/room.stub.js — "server phòng" giả cho sandbox (đề v11 §6.3). Không có mạng: dữ liệu nằm ở db.runtime['sbx.rooms']
// của DB nep-sandbox. Trả về đúng dạng /rooms của Worker để giao diện Phòng chạy như thật.
import { db, getRuntime, setRuntime } from '../db.js';
import { dayKey, addDays, weekStart } from '../engine/dates.js';

const KEY = 'sbx.rooms';
const err = (status, code) => ({ __error: code, status });
const code6 = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
const rid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 24);
const FAKE = ['Lan', 'Minh', 'Khoa', 'Vy'];

async function load() { return (await getRuntime(KEY)) || { rooms: [] }; }
async function save(s) { if (db.name !== 'nep-sandbox') throw new Error('not sandbox'); await setRuntime(KEY, s); }

/** Phòng mẫu: 1 phòng Nếp + 1 phòng Cày, mỗi phòng 3 người giả + mình. Gọi từ bảng kịch bản. */
export async function seedRooms() {
  const mk = (name, kind, stake, goals) => ({
    id: rid(), code: code6(), codeExpiresAt: Date.now() + 30 * 864e5, name, kind, stake, goals, owner: true,
    me: { name: 'Mình', acceptKnock: true, showHabits: false, showPresence: true },
    others: FAKE.slice(0, 3).map((n, i) => ({ id: rid(), name: n, seed: i + 1, acceptKnock: i !== 2 })),
  });
  await save({ rooms: [mk('Phòng thử · Nếp', 'nep', 'Thua bao trà sữa', []), mk('Phòng thử · Cày', 'cay', '', ['IELTS', 'Code'])] });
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
  const rooms = s.rooms.map((r) => {
    const rows = [
      { me: true, id: 'me', name: r.me.name, cells: dates.map((k, i) => (k > today ? 'future' : i % 3 === 2 ? 'none' : 'tron')), settings: { acceptKnock: r.me.acceptKnock, showHabits: r.me.showHabits, showPresence: r.me.showPresence } },
      ...r.others.map((o) => ({ me: false, id: o.id, name: o.name, cells: fakeCells(r.kind, o.seed, dates, today), canKnock: o.acceptKnock && !s.knockedToday, atDesk: o.seed === 1 })),
    ].map((m) => {
      const tron = m.cells.filter((c) => c === 'tron').length;
      return { ...m, score: r.kind === 'cay' ? tron * 47 : tron, stamps: [], habits: null };
    });
    rows.sort((a, b) => b.score - a.score);
    let rank = 0, last = null;
    rows.forEach((m, i) => { if (m.score !== last) { rank = i + 1; last = m.score; } m.rank = rank; });
    if (rows[0]) rows[0].stamps = ['steady'];
    return { id: r.id, code: r.code, codeExpiresAt: r.codeExpiresAt, name: r.name, stake: r.stake || '', owner: r.owner, kind: r.kind, goals: r.goals || [], members: rows };
  });
  return { rooms, knocks: [], today, week: { from, to: dates[6], dates, final }, knockedToday: !!s.knockedToday };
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
    if (method === 'PATCH') { Object.assign(r.me, { name: body.displayName ? String(body.displayName).slice(0, 40) : r.me.name, acceptKnock: !!body.acceptKnock, showHabits: !!body.showHabits, showPresence: body.showPresence ?? r.me.showPresence }); await save(s); return { ok: true }; }
  }
  if ((m = p.match(/^\/rooms\/(\w+)$/))) {
    const r = find(m[1]); if (!r) return err(404, 'no_room');
    if (method === 'DELETE') { s.rooms = s.rooms.filter((x) => x !== r); await save(s); return { ok: true }; }
    if (method === 'PATCH') { r.stake = String(body.stake || '').slice(0, 80); await save(s); return { ok: true }; }
  }
  if (p === '/knocks/seen' || p === '/presence') return { ok: true };
  return err(501, 'sandbox'); // nhắc tối, đăng nhập, đồng bộ…: không tồn tại trong sandbox
}
