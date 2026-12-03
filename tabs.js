// Nếp — tabs.js: hai tab cùng một app.
// BroadcastChannel('mach'): mọi thay đổi phát một tin, tab kia vẽ lại.
// ownerTabId: chỉ tab chủ được ghi phiên focus. Tab khác vẫn tính đúng đồng hồ từ timestamp.

import { db } from './db.js';

export const tabId = crypto.randomUUID();
// Sandbox (đề v11 §6.3) dùng kênh riêng: tab sandbox không bao giờ giành quyền tab chủ phiên focus của sổ thật.
const channel = 'BroadcastChannel' in self ? new BroadcastChannel(db.name) : null;
const handlers = new Map();

export function on(type, fn) { handlers.set(type, fn); }
export function post(type, payload = {}) { channel?.postMessage({ type, from: tabId, ...payload }); }

if (channel) {
  channel.onmessage = (e) => {
    const m = e.data;
    if (!m || m.from === tabId) return;
    handlers.get(m.type)?.(m);
  };
}

/** Hỏi tab chủ còn sống không. Trả true nếu có ai trả lời trong `ms`. */
export function pingOwner(ownerId, ms = 600) {
  if (!channel) return Promise.resolve(false);
  return new Promise((resolve) => {
    const prev = handlers.get('pong-owner');
    const timer = setTimeout(() => { handlers.set('pong-owner', prev); resolve(false); }, ms);
    handlers.set('pong-owner', (m) => {
      if (m.owner !== ownerId) return;
      clearTimeout(timer); handlers.set('pong-owner', prev); resolve(true);
    });
    post('ping-owner', { owner: ownerId });
  });
}
