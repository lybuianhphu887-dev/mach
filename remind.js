// remind.js — D · Nhắc buổi tối (Web Push). Quyền thông báo CHỈ xin khi người dùng bấm "Bật nhắc", không bao giờ lúc mở app.
import { api } from './sync.js';

const LS = 'mach.remind';
const b64uToBytes = (s) => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
};

/** → 'ok' | 'denied' | 'unsupported' */
export async function enableRemind(at) {
  if (!('serviceWorker' in navigator) || !('PushManager' in self)) return 'unsupported';
  const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (perm !== 'granted') return 'denied';
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const { key } = await api('/push/key');
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(key) });
  }
  const out = await api('/push/subscribe', { method: 'POST', body: { subscription: sub.toJSON(), remindAt: at } });
  try { localStorage.setItem(LS, out.remindAt); } catch { /* bỏ qua */ }
  return 'ok';
}

export async function disableRemind() {
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (sub) {
    await api('/push/subscribe', { method: 'DELETE', body: { endpoint: sub.endpoint } }).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  }
  try { localStorage.removeItem(LS); } catch { /* bỏ qua */ }
}

export const testRemind = () => api('/push/test', { method: 'POST' });
export function forgetRemindLocal() { try { localStorage.removeItem(LS); } catch { /* bỏ qua */ } }
