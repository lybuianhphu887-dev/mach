// sandbox/main.js — cửa vào của sandbox.html (đề v11 §6.3).
// Cổng: chỉ khởi động app khi DB đang mở đúng là nep-sandbox. Nếu service worker còn phục vụ db.js của bản cũ
// (chưa biết DB sandbox), app KHÔNG chạy — thà trang trắng có lời nhắc còn hơn mở sổ thật dưới vỏ sandbox.
import { db } from '../db.js';

if (db.name !== 'nep-sandbox') {
  document.getElementById('app').textContent = 'Sandbox cần bản app mới nhất: mở app thật, bấm Cập nhật, rồi quay lại trang này.';
} else {
  await import('../app.js');
  const { mountPanel } = await import('./panel.js');
  mountPanel();
}
