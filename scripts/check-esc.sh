#!/usr/bin/env bash
# Đề v11 §4.5 + v13-4 P4 B1 — chốt XSS, hai tầng:
#  1) CỨNG (fail): trường chữ người dùng (tên nếp/việc/phòng/thành viên, kèo, mục tiêu, nhánh, ghi chú…) nội suy
#     thẳng vào template mà không qua esc(). Dòng an toàn có lý do (canvas, setAttribute, esc ở chỗ khác) ghi `esc-ok: lý do`.
#  2) MỀM (chỉ cảnh báo): mọi nội suy ${…} trong ui/*.js không bắt đầu bằng hàm quen — rà tay khi thêm nguồn chữ mới.
# Chạy: bash scripts/check-esc.sh      (thêm -v để in từng dòng tầng 2)
set -u
cd "$(dirname "$0")/.."
FIELDS='name|title|stake|facet|goal|nickname|roomName|text|reason|label|displayName|givenName|note|habits'
HARD='\$\{\s*[\w.?\[\]]*\.('"$FIELDS"')\s*\}'
bad=$(grep -nP "$HARD" app.js focus.js ui/*.js | grep -v 'esc-ok' || true)
SAFE='esc\(|t\(|icon\.|icon\[|fmt|String\(|Number\(|Math\.|mascot\(|stamp\(|milestoneIcon\(|svg|cls|i\b|n\b|pct|w\b|h\b|x\b|y\b'
PAT='\$\{(?!'"$SAFE"')'
hits=$(grep -nP "$PAT" ui/*.js | grep -vP '^\S+:\d+:\s*//' || true)
count=$(printf '%s' "$hits" | grep -c . || true)
echo "check-esc: $count nội suy cần rà tay (cảnh báo)"
[ "${1:-}" = "-v" ] && printf '%s\n' "$hits"
if [ -n "$bad" ]; then
  echo "check-esc: FAIL — chữ người dùng chưa qua esc():"; printf '%s\n' "$bad"; exit 1
fi
echo "check-esc: OK (0 trường chữ người dùng nội suy thô)"
