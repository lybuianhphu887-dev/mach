// Mạch — backup.js: hai cơ chế im lặng thay cho nhắc sao lưu.
// 1. navigator.storage.persist() — gọi một lần lúc khởi động.
// 2. File System Access — chọn file một lần, app tự ghi đè âm thầm sau mỗi thay đổi.

import { exportData, getRuntime, setRuntime, delRuntime, setSetting } from './db.js';
import { BACKUP_DEBOUNCE_MS } from './constants.js';

export const backupState = { supported: 'showSaveFilePicker' in self, handle: null, permission: 'none', lastAt: null, error: null, persisted: false };

export async function initBackup() {
  try {
    if (navigator.storage?.persist) {
      backupState.persisted = (await navigator.storage.persisted()) || (await navigator.storage.persist());
    }
  } catch { /* bỏ qua */ }
  if (!backupState.supported) return;
  backupState.handle = (await getRuntime('backupHandle')) || null;
  backupState.lastAt = (await getRuntime('backupLastAt')) || null;
  if (backupState.handle) {
    try { backupState.permission = await backupState.handle.queryPermission({ mode: 'readwrite' }); }
    catch { backupState.permission = 'prompt'; }
  }
}

/** Người dùng bấm "Chọn file sao lưu" (cần cử chỉ người dùng). */
export async function chooseBackupFile() {
  const handle = await self.showSaveFilePicker({
    suggestedName: 'mach.json',
    types: [{ description: 'Mạch JSON', accept: { 'application/json': ['.json'] } }],
  });
  backupState.handle = handle;
  backupState.permission = 'granted';
  await setRuntime('backupHandle', handle);
  await writeBackup();
}

/** Sau khi mở lại trình duyệt, Chrome có thể đòi xác nhận lại quyền — chỉ một cú bấm, không nhắc. */
export async function resumeBackup() {
  if (!backupState.handle) return;
  backupState.permission = await backupState.handle.requestPermission({ mode: 'readwrite' });
  if (backupState.permission === 'granted') await writeBackup();
}

export async function forgetBackup() {
  backupState.handle = null; backupState.permission = 'none';
  await delRuntime('backupHandle');
}

let t = null;
/** Gọi sau mỗi thay đổi. Ghi gộp sau BACKUP_DEBOUNCE_MS, chỉ khi đã có quyền. */
export function scheduleBackup() {
  if (!backupState.handle || backupState.permission !== 'granted') return;
  clearTimeout(t);
  t = setTimeout(() => writeBackup().catch(() => {}), BACKUP_DEBOUNCE_MS);
}

async function writeBackup() {
  try {
    const data = await exportData();
    const w = await backupState.handle.createWritable();
    await w.write(JSON.stringify(data, null, 1));
    await w.close();
    backupState.lastAt = Date.now();
    backupState.error = null;
    await setRuntime('backupLastAt', backupState.lastAt);
    await setSetting('lastBackupAt', backupState.lastAt);
  } catch (e) {
    backupState.error = e.name || 'error';
    if (e.name === 'NotAllowedError') backupState.permission = 'prompt';
  }
}

/** Lùi về tải bản sao thủ công (trình duyệt không hỗ trợ FSA). */
export async function downloadCopy() {
  const data = await exportData();
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `mach-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
