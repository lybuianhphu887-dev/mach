#!/usr/bin/env bash
# Đề v11 §4.5 — chốt XSS (heuristic, chỉ CẢNH BÁO, không fail): nội suy ${…} trong ui/*.js không bắt đầu bằng esc( / t( / icon. / số / hàm vẽ quen.
# Mỗi dòng in ra phải rà tay: chữ người dùng (tên nếp/việc/ghi chú, tên phòng/kèo/mục tiêu, tên thành viên) PHẢI qua esc() hoặc textContent.
# Chạy: bash scripts/check-esc.sh      (thêm -v để in từng dòng)
set -u
cd "$(dirname "$0")/.."
SAFE='esc\(|t\(|icon\.|icon\[|fmt|String\(|Number\(|Math\.|mascot\(|stamp\(|milestoneIcon\(|svg|cls|i\b|n\b|pct|w\b|h\b|x\b|y\b'
PAT='\$\{(?!'"$SAFE"')'
hits=$(grep -nP "$PAT" ui/*.js | grep -vP '^\S+:\d+:\s*//' || true)
count=$(printf '%s' "$hits" | grep -c . || true)
echo "check-esc: $count nội suy cần rà tay (không fail build)"
[ "${1:-}" = "-v" ] && printf '%s\n' "$hits"
exit 0
