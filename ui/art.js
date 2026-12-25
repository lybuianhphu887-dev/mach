// ui/art.js — hình giấy cắt của bộ "Nếp giấy và than" (ui/art/*.svg). Chỉ để trang trí: alt rỗng, không bấm được, không mang thông tin.
// Bản một file chạy module từ blob: nên không có thư mục ảnh bên cạnh → tools/build_single.py nhúng sẵn ảnh vào window.__nepArt.
// Thêm một hình mới: chép file vào ui/art/ VÀ thêm vào SHELL trong sw.js, nếu không thì mất hình khi offline.
const src = (file) => window.__nepArt?.[file] || `./ui/art/${file}.svg`;

/** Hình góc: 'goc-nhin-lai' (sách và đèn dầu) · 'goc-kho' (tủ ngăn kéo) · 'goc-phong' (đèn lồng, ấm trà). */
export const corner = (file) => `<img class="art" src="${src(file)}" width="320" height="200" alt="" loading="lazy" decoding="async" draggable="false">`;
/** Hình góc đặt vào phần THỪA của một cột: cột không thừa chỗ thì hình tự ẩn (style.css .art-rest), không bao giờ đẩy bố cục. */
export const cornerInRest = (file) => `<div class="art-rest" aria-hidden="true">${corner(file)}</div>`;

const layer = (file, cls) => `<img class="${cls}" src="${src(file)}" width="240" height="180" alt="" draggable="false">`;
/** Màn trống: tờ giấy, góc giấy gấp, cây bút. Màn vừa mở thì bút đưa đúng một nét (CSS), vẽ lại tại chỗ không chạy lại. */
export const sheet = () => `<div class="art-sheet" aria-hidden="true">${layer('giay-to', '')}${layer('giay-goc', 'a-fold')}${layer('but-long', 'a-pen')}</div>`;
