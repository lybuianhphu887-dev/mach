// ui/util.js — tiện ích hiển thị dùng chung.
import { getLocale } from '../i18n.js';
import { keyToDate } from '../engine/dates.js';

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

const intlLocale = () => (getLocale() === 'vi' ? 'vi-VN' : 'en-GB');

export function fmtDay(key, opts = { weekday: 'long', day: 'numeric', month: 'numeric' }) {
  return new Intl.DateTimeFormat(intlLocale(), opts).format(keyToDate(key));
}
export function fmtTime(ts) {
  return new Intl.DateTimeFormat(intlLocale(), { hour: '2-digit', minute: '2-digit' }).format(new Date(ts));
}
export function fmtNum(n, digits = 0) {
  return new Intl.NumberFormat(intlLocale(), { maximumFractionDigits: digits }).format(n);
}
export function mmss(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const p = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(sec)}` : `${p(m)}:${p(sec)}`;
}
export const minutes = (ms) => Math.round(ms / 60000);

/** Icon SVG inline — không thư viện icon. */
export const icon = {
  play: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 2.5v11l9-5.5z" fill="currentColor"/></svg>',
  x: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  up: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 10l4-4 4 4" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>',
  down: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>',
  shield: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 1.5l5 2v4c0 3.2-2.2 5.6-5 7-2.8-1.4-5-3.8-5-7v-4z" fill="currentColor"/></svg>',
  shieldEmpty: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 1.5l5 2v4c0 3.2-2.2 5.6-5 7-2.8-1.4-5-3.8-5-7v-4z" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>',
  min: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 11h10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
};
