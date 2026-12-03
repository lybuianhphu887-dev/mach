#!/usr/bin/env bash
# Sao lưu D1 (đề v11 §2.5). D1 gói free KHÔNG có point-in-time recovery → export tay là đường phục hồi duy nhất.
# Chạy tay mỗi tuần từ thư mục mach/:   bash scripts/backup-d1.sh
# Giữ 8 bản gần nhất. Chép thư mục backup/ ra ngoài máy (Drive) — đừng để chung chỗ với repo (backup/ đã nằm trong .gitignore).
# Mất D1 KHÔNG mất sổ của ai (mỗi máy giữ sổ trong IndexedDB, client sẽ đẩy lại) — chỉ mất bảng phòng và con trỏ server_seq.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p backup
out="backup/nep-d1-$(date +%F).sql"
( cd server && npx wrangler d1 export nep-db --remote --output "../$out" )
echo "Đã xuất: $out ($(wc -c < "$out") byte)"
ls -1t backup/nep-d1-*.sql | tail -n +9 | xargs -r rm -f --
echo "Đang giữ: $(ls -1 backup/nep-d1-*.sql | wc -l) bản"
