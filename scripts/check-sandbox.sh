#!/usr/bin/env bash
# Đề v11 §6.3 — chốt cô lập sandbox. Fail nếu:
#   1) file trong sandbox/ có bất kỳ đường mạng nào (fetch, XHR, WebSocket, sendBeacon, EventSource, importScripts, <script src=http>)
#   2) app thật có link tới sandbox (ngoài db.js/tabs.js chọn DB theo đường dẫn)
#   3) sw.js precache sandbox
#   4) import map của sandbox.html không khớp hash trong _headers, hoặc thiếu noindex
set -u
cd "$(dirname "$0")/.."
fail=0
if grep -nE 'fetch|XMLHttpRequest|WebSocket|sendBeacon|EventSource|importScripts|https?://' sandbox/*.js; then echo "check-sandbox: sandbox/ có đường mạng"; fail=1; fi
if grep -nl 'sandbox' index.html privacy.html app.js store.js focus.js sync.js remind.js ui/*.js 2>/dev/null; then echo "check-sandbox: app thật nhắc tới sandbox"; fail=1; fi
if grep -n "sandbox" sw.js | grep -v '^\s*//' | grep -q "'\./sandbox"; then echo "check-sandbox: sw.js precache sandbox"; fail=1; fi
grep -q 'name="robots" content="noindex' sandbox.html || { echo "check-sandbox: thiếu noindex"; fail=1; }
python -I tools/csp_hash.py >/dev/null || { echo "check-sandbox: hash import map lệch _headers"; fail=1; }
[ $fail = 0 ] && echo "check-sandbox: ok"
exit $fail
