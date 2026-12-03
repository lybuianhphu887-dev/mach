#!/usr/bin/env bash
# Đề v11 §4.5 — chốt SQL: fail nếu có câu prepare()/exec() dựng bằng template có ${…} (kể cả template nhiều dòng).
# Chạy: bash scripts/check-sql.sh   (CI: docs/ci/checks.yml)
set -u
cd "$(dirname "$0")/.."
bad=$(perl -0777 -ne 'while (/\.(prepare|exec)\(\s*`[^`]*\$\{/g) { my $pre = substr($_, 0, $-[0]); my $n = ($pre =~ tr/\n//) + 1; print "$ARGV:$n\n"; }' server/src/*.js)
if [ -n "$bad" ]; then echo "$bad"; echo "SQL nối chuỗi — dùng .bind()"; exit 1; fi
if grep -n '\.exec(' server/src/*.js | grep -v 'RegExp\|_RE\.exec\|\.exec(hlc' ; then echo "CẢNH BÁO: .exec() của D1 không bind được — xem lại"; fi
echo "check-sql: OK ($(grep -o '\.prepare(' server/src/*.js | wc -l) prepare, 0 nối chuỗi)"
