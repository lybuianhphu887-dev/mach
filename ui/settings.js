// ui/settings.js — Cài đặt.
import { backupState } from '../backup.js';
import { esc, fmtTime, fmtDay } from './util.js';
import { dayKey } from '../engine/dates.js';
import { t, getLocale } from '../i18n.js';
import { APP_VERSION, FORMULA_VERSION } from '../constants.js';

export function renderSettings(settings, themePref) {
  const fs = settings.fontScale || 'm';
  const density = settings.density || 'airy';
  const sound = settings.sound !== false;
  const presets = settings.pomodoroPresets || [25, 50];
  const b = backupState;
  let backup;
  if (!b.supported) backup = `<p class="quiet small">${t('set.fsaNo')}</p>`;
  else if (!b.handle) backup = `<button type="button" class="primary" data-act="backup-choose">${t('set.fsaChoose')}</button>
      <p class="quiet small">${t('set.fsaWhy')}</p>`;
  else if (b.permission !== 'granted') backup = `<button type="button" data-act="backup-resume">${t('set.fsaResume')}</button>`;
  else backup = `<p>${t('set.fsaOn', { name: esc(b.handle.name) })}</p>
      <p class="quiet small">${b.lastAt ? t('set.fsaLast', { when: `${fmtDay(dayKey(b.lastAt), { day: 'numeric', month: 'numeric' })} ${fmtTime(b.lastAt)}` }) : ''}</p>
      <button type="button" data-act="backup-forget">${t('set.fsaForget')}</button>`;

  return `<div class="page settings">
    <section>
      <h2 class="sec-title">${t('set.look')}</h2>
      <div class="seg" role="radiogroup" aria-label="${t('set.theme')}">
        ${['light', 'dark', 'system'].map((v) => `<button type="button" role="radio" aria-checked="${themePref === v}" class="${themePref === v ? 'on' : ''}" data-act="set-theme" data-v="${v}">${t('set.theme.' + v)}</button>`).join('')}
      </div>
      <div class="seg" role="radiogroup" aria-label="${t('set.lang')}">
        ${['vi', 'en'].map((v) => `<button type="button" role="radio" aria-checked="${getLocale() === v}" class="${getLocale() === v ? 'on' : ''}" data-act="set-locale" data-v="${v}">${v === 'vi' ? 'Tiếng Việt' : 'English'}</button>`).join('')}
      </div>
      <div class="set-row"><span class="lbl">${t('set.fontSize')}</span>
        <div class="seg" role="radiogroup" aria-label="${t('set.fontSize')}">
          ${['s', 'm', 'l'].map((v) => `<button type="button" role="radio" aria-checked="${fs === v}" class="${fs === v ? 'on' : ''}" data-act="set-fs" data-v="${v}">${t('set.fs.' + v)}</button>`).join('')}
        </div>
      </div>
      <div class="set-row"><span class="lbl">${t('set.density')}</span>
        <div class="seg" role="radiogroup" aria-label="${t('set.density')}">
          ${['compact', 'airy'].map((v) => `<button type="button" role="radio" aria-checked="${density === v}" class="${density === v ? 'on' : ''}" data-act="set-density" data-v="${v}">${t('set.density.' + v)}</button>`).join('')}
        </div>
      </div>
    </section>

    <section>
      <h2 class="sec-title">${t('set.pomodoro')}</h2>
      <form class="inline-form" data-form="presets">
        <label>${t('set.preset1')}<input type="number" name="p1" min="5" max="180" value="${presets[0]}"></label>
        <label>${t('set.preset2')}<input type="number" name="p2" min="5" max="180" value="${presets[1] || ''}"></label>
        <button type="submit">${t('common.save')}</button>
      </form>
      <p class="quiet small">${t('set.pomodoroNote')}</p>
      <div class="set-row"><span class="lbl">${t('set.sound')}</span>
        <div class="seg" role="radiogroup" aria-label="${t('set.sound')}">
          ${[true, false].map((v) => `<button type="button" role="radio" aria-checked="${sound === v}" class="${sound === v ? 'on' : ''}" data-act="set-sound" data-v="${v}">${t(v ? 'set.on' : 'set.off')}</button>`).join('')}
        </div>
        <button type="button" class="link-btn" data-act="test-chime">${t('set.testChime')}</button>
      </div>
    </section>

    <section>
      <h2 class="sec-title">${t('set.shortcuts')}</h2>
      <p class="kbd-list"><kbd>N</kbd> ${t('kbd.n')} · <kbd>F</kbd> ${t('kbd.f')} · <kbd>0</kbd> ${t('kbd.0')} · <kbd>1</kbd>–<kbd>5</kbd> ${t('kbd.15')} · <kbd>Esc</kbd> ${t('kbd.esc')} · <kbd>Space</kbd> ${t('kbd.space')}</p>
    </section>

    <section>
      <h2 class="sec-title">${t('set.backup')}</h2>
      ${backup}
      <p class="quiet small">${b.persisted ? t('set.persistOn') : t('set.persistOff')}</p>
    </section>

    <section>
      <h2 class="sec-title">${t('set.data')}</h2>
      <div class="row-actions">
        <button type="button" data-act="export">${t('set.export')}</button>
        <label class="btn file-btn">${t('set.import')}<input type="file" accept="application/json,.json" data-edit="import-file" hidden></label>
      </div>
      <p class="quiet small">${t('set.importNote')}</p>
    </section>

    <section>
      <h2 class="sec-title">${t('set.history')}</h2>
      <p class="quiet small">${t('set.recomputeNote', { v: FORMULA_VERSION })}</p>
      <button type="button" data-act="recompute">${t('set.recompute')}</button>
    </section>

    <section>
      <p class="quiet small">${t('app.name')} ${APP_VERSION} · ${t('set.formula', { v: FORMULA_VERSION })} ·<a href="./tests/">${t('set.tests')}</a></p>
    </section>
  </div>`;
}
