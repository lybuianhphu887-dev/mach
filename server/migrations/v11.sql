-- Đề v11 §4 (Đợt 3) · khoá Worker. Chạy MỘT lần trên DB đã có (ALTER không chạy lại được):
--   npx wrangler d1 execute nep-db --remote --file=migrations/v11.sql
-- Mã mời có hạn 30 ngày; phòng đang có được tính hạn từ lúc chạy migration (không ai bị mất mã ngay).
ALTER TABLE rooms ADD COLUMN code_expires_at INTEGER;
UPDATE rooms SET code_expires_at = CAST(strftime('%s', 'now') AS INTEGER) * 1000 + 30 * 86400000 WHERE code_expires_at IS NULL;
-- Giới hạn sync/ngày: ăn ké câu UPDATE users đã chạy sẵn mỗi lần sync — không thêm dòng ghi nào.
ALTER TABLE users ADD COLUMN sync_day TEXT;
ALTER TABLE users ADD COLUMN sync_count INTEGER NOT NULL DEFAULT 0;
-- Dò mã mời: 10 lần sai trong 1 giờ → khoá join 1 giờ. Chỉ ghi khi SAI (vào đúng không tốn dòng ghi).
CREATE TABLE IF NOT EXISTS join_fail (
  user_id      TEXT PRIMARY KEY,
  count        INTEGER NOT NULL,
  first_at     INTEGER NOT NULL,
  locked_until INTEGER NOT NULL DEFAULT 0
);
