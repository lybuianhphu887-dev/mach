// ui/settings.js — Cài đặt.
import { backupState } from '../backup.js';
import { safety } from '../db.js';
import { accountSections } from './account.js';
import { isSignedIn } from '../sync.js';
import { roomTabOn } from './room.js';
import { esc, fmtTime, fmtDay, icon, NICK_MAX } from './util.js';
import { dayKey } from '../engine/dates.js';
import { fxOn, AMBIENTS, ambientKind } from '../sound.js';
import { t, getLocale } from '../i18n.js';
import { APP_VERSION, FORMULA_VERSION, FONT_PRESETS, FONT_MIN, FONT_MAX, fontPct, MAX_BUILDING, MIN_SESSION_MS } from '../constants.js';

/** Công tắc riêng của máy này, như theme: nằm trong localStorage để boot.js đọc trước lần vẽ đầu, không đồng bộ. */
const motionPick = () => { try { return localStorage.getItem('mach.reduceMotion') || ''; } catch { return ''; } };
const MOTION_LABEL = { '': 'set.theme.system', 0: 'set.motion.full', 1: 'set.motion.less' };

export function renderSettings(settings, themePref) {
  const fs = fontPct(settings);
  const density = settings.density || 'airy';
  const sound = settings.sound !== false;
  const notesOn = settings.focusNotes !== false, voice = settings.focusVoice === 'bancungban' ? 'bancungban' : 'nep';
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
    <div class="col">
    <section>
      <h2 class="sec-title">${t('set.look')}</h2>
      <form class="inline-form nick-form" data-form="nickname">
        <label>${t('set.nick')}<input name="nick" maxlength="${NICK_MAX}" autocomplete="nickname" value="${esc(settings.nickname || '')}"></label>
        <button type="submit">${t('common.save')}</button>
      </form>
      <p class="quiet small">${t('set.nickHint')}</p>
      <div class="seg" role="radiogroup" aria-label="${t('set.theme')}">
        ${['light', 'dark', 'system'].map((v) => `<button type="button" role="radio" aria-checked="${themePref === v}" class="${themePref === v ? 'on' : ''}" data-act="set-theme" data-v="${v}">${t('set.theme.' + v)}</button>`).join('')}
      </div>
      <div class="seg" role="radiogroup" aria-label="${t('set.lang')}">
        ${['vi', 'en'].map((v) => `<button type="button" role="radio" aria-checked="${getLocale() === v}" class="${getLocale() === v ? 'on' : ''}" data-act="set-locale" data-v="${v}">${v === 'vi' ? 'Tiếng Việt' : 'English'}</button>`).join('')}
      </div>
      <div class="set-row"><span class="lbl">${t('set.fontSize')}</span>
        <div class="fs-ctl">
          <button type="button" class="fs-step" data-act="set-fs" data-v="down" aria-label="${t('set.fontDown')}" ${fs <= FONT_MIN ? 'disabled' : ''}>${icon.minus}</button>
          <div class="seg" role="radiogroup" aria-label="${t('set.fontSize')}">
            ${FONT_PRESETS.map((v) => `<button type="button" role="radio" aria-checked="${fs === v}" class="${fs === v ? 'on' : ''}" data-act="set-fs" data-v="${v}">${v}%</button>`).join('')}
          </div>
          <button type="button" class="fs-step" data-act="set-fs" data-v="up" aria-label="${t('set.fontUp')}" ${fs >= FONT_MAX ? 'disabled' : ''}>${icon.plus}</button>
          ${FONT_PRESETS.includes(fs) ? '' : `<span class="fs-now">${fs}%</span>`}
          ${fs !== 100 ? `<button type="button" class="text-btn" data-act="set-fs" data-v="100">${t('set.fontDefault')}</button>` : ''}
        </div>
      </div>
      <div class="fs-preview" aria-label="${t('set.fontPreview')}">
        <p class="pv-date">${esc(t('set.previewDate'))}</p>
        <p class="pv-note">${esc(t('set.previewNote'))}</p>
        <p class="pv-num"><span>128</span> <small>${t('set.previewNum')}</small></p>
      </div>
      <div class="set-row"><span class="lbl">${t('set.density')}</span>
        <div class="seg" role="radiogroup" aria-label="${t('set.density')}">
          ${['compact', 'airy'].map((v) => `<button type="button" role="radio" aria-checked="${density === v}" class="${density === v ? 'on' : ''}" data-act="set-density" data-v="${v}">${t('set.density.' + v)}</button>`).join('')}
        </div>
      </div>
      <div class="set-row"><span class="lbl">${t('set.motion')}</span>
        <div class="seg" role="radiogroup" aria-label="${t('set.motion')}">
          ${['', '0', '1'].map((v) => `<button type="button" role="radio" aria-checked="${motionPick() === v}" class="${motionPick() === v ? 'on' : ''}" data-act="set-motion" data-v="${v}">${t(MOTION_LABEL[v])}</button>`).join('')}
        </div>
      </div>
      <div class="set-row"><span class="lbl">${t('set.fx')}</span>
        <div class="seg" role="radiogroup" aria-label="${t('set.fx')}">
          ${[true, false].map((v) => `<button type="button" role="radio" aria-checked="${fxOn() === v}" class="${fxOn() === v ? 'on' : ''}" data-act="set-fx" data-v="${v}">${t(v ? 'set.on' : 'set.off')}</button>`).join('')}
        </div>
      </div>
      <div class="set-row"><span class="lbl">${t('set.roomTab')}</span>
        <div class="seg" role="radiogroup" aria-label="${t('set.roomTab')}">
          ${[true, false].map((v) => `<button type="button" role="radio" aria-checked="${roomTabOn() === v}" class="${roomTabOn() === v ? 'on' : ''}" data-act="set-roomtab" data-v="${v}">${t(v ? 'set.on' : 'set.off')}</button>`).join('')}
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
      <p class="quiet small">${t('set.pomodoroNote', { n: MIN_SESSION_MS / 60000 })}</p>
      <div class="set-row"><span class="lbl">${t('set.sound')}</span>
        <div class="seg" role="radiogroup" aria-label="${t('set.sound')}">
          ${[true, false].map((v) => `<button type="button" role="radio" aria-checked="${sound === v}" class="${sound === v ? 'on' : ''}" data-act="set-sound" data-v="${v}">${t(v ? 'set.on' : 'set.off')}</button>`).join('')}
        </div>
        <button type="button" class="link-btn" data-act="test-chime">${t('set.testChime')}</button>
      </div>
      <div class="set-row"><span class="lbl">${t('set.ambient')}</span>
        <div class="seg" role="radiogroup" aria-label="${t('set.ambient')}">
          ${AMBIENTS.map((v) => `<button type="button" role="radio" aria-checked="${ambientKind() === v}" class="${ambientKind() === v ? 'on' : ''}" data-act="set-ambient" data-v="${v}">${t('set.ambient.' + v)}</button>`).join('')}
        </div>
      </div>
      <div class="set-row"><span class="lbl">${t('set.focusNotes')}</span>
        <div class="seg" role="radiogroup" aria-label="${t('set.focusNotes')}">
          ${[true, false].map((v) => `<button type="button" role="radio" aria-checked="${notesOn === v}" class="${notesOn === v ? 'on' : ''}" data-act="set-focus-notes" data-v="${v}">${t(v ? 'set.on' : 'set.off')}</button>`).join('')}
        </div>
      </div>
      ${notesOn ? `<div class="set-row"><span class="lbl">${t('set.focusVoice')}</span>
        <div class="seg" role="radiogroup" aria-label="${t('set.focusVoice')}">
          ${['nep', 'bancungban'].map((v) => `<button type="button" role="radio" aria-checked="${voice === v}" class="${voice === v ? 'on' : ''}" data-act="set-focus-voice" data-v="${v}">${t('set.voice.' + v)}</button>`).join('')}
        </div>
      </div>
      <p class="quiet small">${esc(t('set.voiceSample', { a: t(`focus.note.${voice === 'bancungban' ? 'ban' : 'nep'}.start`) }))}</p>` : ''}
    </section>

    <section>
      <h2 class="sec-title">${t('set.shortcuts')}</h2>
      <p><button type="button" data-act="onboarding">${t('set.onboarding')}</button></p>
      <p class="kbd-list"><kbd>N</kbd> ${t('kbd.n')} · <kbd>F</kbd> ${t('kbd.f')} · <kbd>0</kbd> ${t('kbd.0')} · <kbd>1</kbd>–<kbd>${MAX_BUILDING}</kbd> ${t('kbd.15', { max: MAX_BUILDING })} · <kbd>Esc</kbd> ${t('kbd.esc')} · <kbd>Space</kbd> ${t('kbd.space')}</p>
    </section>

    <section>
      <h2 class="sec-title">${t('vault.pauses')}</h2>
      <p class="quiet small">${t('vault.pauseNote')}</p>
      <button type="button" data-act="pause-all">${t('set.pauseAll')}</button>
    </section>
    </div>

    <div class="col">
    ${accountSections()}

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
      ${safety.at ? `<p class="quiet small">${t(safety.reason === 'switch' ? 'set.safety.switch' : 'set.safety.update', { when: `${fmtDay(dayKey(safety.at), { day: 'numeric', month: 'numeric' })} ${fmtTime(safety.at)}` })}
        <button type="button" class="link-btn" data-act="safety-get">${t('set.safetyGet')}</button></p>` : ''}
    </section>

    <section>
      <h2 class="sec-title">${t('set.history')}</h2>
      <p class="quiet small">${t('set.recomputeNote', { v: FORMULA_VERSION })}</p>
      <button type="button" data-act="recompute">${t('set.recompute')}</button>
    </section>

    <section>
      <p>${t('set.version', { v: APP_VERSION })} · <button type="button" class="link-btn" data-act="whats-new">${t('set.whatsNew')}</button></p>
      <p class="quiet small">${t('set.updateNote')}</p>
      <p class="quiet small">${t('app.name')} ${APP_VERSION} · ${t('set.formula', { v: FORMULA_VERSION })} · <a href="./privacy.html">${t('set.privacy')}</a> · <a href="./tests/">${t('set.tests')}</a></p>
    </section>
    </div>
  </div>`;
}
