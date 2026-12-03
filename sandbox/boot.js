// sandbox/boot.js — chạy ĐỒNG BỘ trước boot.js, chỉ trong sandbox.html (đề v11 §6.3).
// localStorage dùng chung cả origin với sổ thật → mọi khoá của sandbox mang tiền tố "sbx:".
// Nhờ vậy sandbox không thấy token đăng nhập, theme, cờ đã xem màn mốc… của sổ thật, và không ghi đè chúng.
(function () {
  var P = 'sbx:';
  var S = Storage.prototype, get = S.getItem, set = S.setItem, del = S.removeItem, key = S.key;
  S.getItem = function (k) { return get.call(this, P + k); };
  S.setItem = function (k, v) { return set.call(this, P + k, v); };
  S.removeItem = function (k) { return del.call(this, P + k); };
  // clear() chỉ xoá khoá sandbox, không bao giờ đụng khoá của sổ thật
  S.clear = function () {
    for (var i = this.length - 1; i >= 0; i--) { var k = key.call(this, i); if (k && k.indexOf(P) === 0) del.call(this, k); }
  };
  document.documentElement.classList.add('sandbox');
})();
