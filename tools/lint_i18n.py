"""Lint i18n (đề v9.1 §11.5): bộ khoá VI/EN khớp · từ cấm · định dạng giờ.
Dùng:  python -I tools/lint_i18n.py   → in vi phạm, mã thoát 1 nếu có."""
import re, sys, pathlib
sys.stdout.reconfigure(encoding='utf-8')
src = (pathlib.Path(__file__).resolve().parent.parent / 'i18n.js').read_text(encoding='utf-8')
vi = src[src.index('vi: {'):src.index('en: {')]
en = src[src.index('en: {'):src.index('\n};')]
PAIR = re.compile(r"'([\w.]+)':\s*'((?:[^'\\\n]|\\.)*)'")
dv, de = dict(PAIR.findall(vi)), dict(PAIR.findall(en))
bad = []
for k in sorted(set(dv) ^ set(de)):
    bad.append(f'khoá lệch: {k} ({"chỉ VI" if k in dv else "chỉ EN"})')
VI_BAN = [(r'(?i)\bbạn\b', 'có "bạn" — sổ không gọi tên chủ nó'), (r'(?i)uổng', '"uổng" — cần guilt (đề v10 §6.6)'), (r'(?i)toang', '"toang" — cần guilt (đề v10 §6.8)'), (r'(?i)chúc mừng', '"Chúc mừng"'), (r'!', 'dấu than'), (r'(?i)đừng.*đứt|đứt.*đừng', 'mệnh lệnh đạo đức'),
          (r'(?i)\bchào\b|\bơi\b', 'hô ngữ — nickname chỉ là nhãn ngôi thứ ba (đề v11 §6.1)'),
          (r'(?i)\bkhối\b', '"khối" (bộ ngôn ngữ chốt, đợt 7)'), (r'(?i)thói quen', '"thói quen" — trên UI là "nếp" (chỉ onb.1.body được giữ)')]
EN_BAN = [(r'(?i)\bstreaks?\b', '"streak" — dùng "run" (bộ ngôn ngữ chốt, đợt 7)'), (r'(?i)\bblocks?\b', '"block" (bộ ngôn ngữ chốt, đợt 7)'),
          (r'(?i)light version', '"light version" (đụng "lit")'), (r'(?i)\bshelve', '"shelve" (đụng "shelf")'), (r'(?i)\bvault\b', '"vault"'),
          (r'(?i)congrats', '"Congrats"'), (r'!', 'dấu than'), (r'(?i)you should|you must|you need to', 'mệnh lệnh "you should/must"'),
          (r'(?i)\b(hi|hello|hey|welcome back)\b', 'hô ngữ (đề v11 §6.1)'), (r'(?i)active days?', 'thuật ngữ: "days present" (khớp "Ngày có mặt", đề v11 §6.2)')]
TIME = re.compile(r'\d+:\d\d')
# Đề v13 §7.4: tiếng lóng khoang Phòng (sủi · nha · kìa · ghost · lock-in) không nằm trong danh sách cấm nên không cần ngoại lệ;
# room.nudge.* vẫn chịu đủ luật chung: không '!', không 'bạn', không uổng/toang/Đừng + mất mát.
NAME_OK = {('VI', 'set.voice.bancungban')}  # tên riêng của bộ giọng (đề v10 §6.3), không phải xưng hô
THOI_QUEN_OK = {('VI', 'onb.1.body')}  # đúng một lần "thói quen": câu mở đầu onboarding (bộ ngôn ngữ chốt, đợt 7)
for d, rules, lang in ((dv, VI_BAN, 'VI'), (de, EN_BAN, 'EN')):
    for k, v in d.items():
        for pat, why in rules:
            if (lang, k) in NAME_OK and 'bạn' in why: continue
            if (lang, k) in THOI_QUEN_OK and 'thói quen' in why: continue
            if re.search(pat, v): bad.append(f'{lang} {k}: {why} — {v}')
        if TIME.search(v): bad.append(f'{lang} {k}: định dạng giờ kiểu 5:00 — {v}')
        if k.startswith('room.nudge.') and '{name}' not in v: bad.append(f'{lang} {k}: câu Gõ bàn phải có {{name}} (đề v13 §7.2)')
for b in bad: print(b)
print(f'{len(dv)} khoá VI · {len(de)} khoá EN · {len(bad)} vi phạm')
sys.exit(1 if bad else 0)
