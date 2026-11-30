// ui/util.js — tiện ích hiển thị dùng chung.
import { getLocale } from '../i18n.js';
import { keyToDate } from '../engine/dates.js';
import { svg, ui } from './icons.js';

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

/** Icon giao diện — cùng một bộ với ui/icons.js (viewBox 24, stroke 1.6, round). */
export const icon = {
  play: svg(ui.play, 'sm'),
  x: svg(ui.x, 'sm'),
  pencil: svg(ui.pencil, 'sm'),
  up: svg(ui.up, 'sm'),
  down: svg(ui.down, 'sm'),
  shield: svg(ui.shield, 'sm'),
  shieldEmpty: svg(ui.shieldEmpty, 'sm'),
  half: svg(ui.half),
  sun: svg(ui.sun),
  moon: svg(ui.moon),
};
