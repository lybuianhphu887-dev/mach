// Mạch — i18n.js
// Luật: mọi chữ hiện lên màn hình đều đi qua t(key). Không có ngoại lệ.

const STORAGE_KEY = 'mach.locale';

export const dict = {
  vi: {
    'app.name': 'Mạch',
    'nav.today': 'Hôm nay', 'nav.review': 'Mạch', 'nav.vault': 'Kho', 'nav.settings': 'Cài đặt',
    'action.theme.toLight': 'Sáng', 'action.theme.toDark': 'Tối', 'action.locale': 'EN',

    'common.ok': 'Được', 'common.yes': 'Có', 'common.undo': 'Hoàn tác', 'common.save': 'Lưu',
    'common.cancel': 'Thôi', 'common.edit': 'Sửa',

    'status.done': 'đã làm', 'status.mini': 'bản tối giản', 'status.patched': 'được phao vá',
    'status.miss': 'trượt', 'status.rest': 'ngày nghỉ', 'status.paused': 'tạm nghỉ',
    'status.open': 'chưa làm', 'status.before': '—',
    'grid.score': '{n} điểm',

    'today.emptyTitle': 'Bắt đầu với 3 thói quen',
    'today.emptyBody': 'Đi tập 4 buổi/tuần · Đọc sách 25 phút mỗi tối · HSK mỗi ngày — bộ đã chốt cho 21 ngày dogfood.',
    'today.seed': 'Tạo 3 habit dogfood', 'today.addOwn': 'Tự thêm habit',
    'today.heroUnit': 'ngày', 'today.heroAria': 'Mạch {name}: {n} ngày',
    'today.shields': '{n} phao', 'today.switcher': 'Chọn habit cho lưới',
    'today.gridAria': 'Lưới 35 ngày của {name}',
    'today.peak': 'Ngày đậm nhất trong 3 tuần.',
    'today.tasks': 'Việc hôm nay', 'today.noTasks': 'Chưa có việc nào.',
    'today.moreTasks': 'còn {n} việc', 'today.addTask': 'Thêm việc, Enter là xong',
    'today.focusToday': 'Hôm nay {n} phút tập trung', 'today.tasksDone': '{n} việc xong',

    'stat.streak': 'Mạch', 'stat.resilience': 'Độ bền', 'stat.total': 'Tổng', 'stat.best': 'Kỷ lục', 'stat.shields': 'Phao',

    'habit.pausedToday': 'Đang tạm nghỉ', 'habit.restToday': 'Hôm nay nghỉ',
    'habit.weekProgress': '{done}/{n} tuần này', 'habit.duration': '{goal} phút',
    'habit.durationProgress': '{got}/{goal} phút', 'habit.done': 'đã làm', 'habit.mini': 'bản tối giản',
    'habit.notDone': 'chưa làm', 'habit.miniTitle': 'Bản tối giản: {def}', 'habit.miniShort': '½',
    'habit.miniDef': 'Bản tối giản',

    'focus.start': 'Bắt đầu tập trung', 'focus.forHabit': 'Tập trung cho habit này',
    'focus.forTask': 'Tập trung vào việc này', 'focus.free': 'Tập trung',
    'focus.stop': 'Dừng', 'focus.minimize': 'Thu nhỏ',
    'focus.hint': 'Space để tạm dừng', 'focus.paused': 'Đang tạm dừng — Space để tiếp tục',
    'focus.otherTab': 'Đang chạy ở tab khác',
    'focus.tooShort': 'Dưới 5 phút — phiên này không được ghi.',
    'focus.recovered': 'Phiên kết thúc lúc {time}. Ghi {n} phút?',
    'focus.recoverYes': 'Ghi', 'focus.recoverNo': 'Bỏ',
    'focus.doneNotify': 'Hết giờ tập trung', 'focus.taskDoneQ': 'Xong việc “{title}”?', 'focus.notYet': 'Chưa',

    'task.pending': 'Đã nằm đó {n} ngày', 'task.delete': 'Xoá',
    'task.ask7': 'Việc này đã nằm đó {n} ngày. Làm hôm nay, hay bỏ?',
    'task.doToday': 'Làm hôm nay', 'task.drop': 'Bỏ',

    'review.empty': 'Chưa có habit nào.',
    'review.milestone': 'Tổng {n} ngày {name}',
    'review.nextMilestone': 'Mốc kế tiếp: {n} ngày',
    'review.thisWeek': 'Tuần này', 'review.weekFocus': '{n} phút tập trung', 'review.weekTasks': '{n} việc xong',
    'review.allHabits': 'Tất cả habit',
    'legend.bands': 'độ đỉnh của ngày', 'legend.streak': 'mạch', 'legend.patched': 'phao vá',
    'legend.mini': 'bản tối giản', 'legend.rest': 'ngày nghỉ',

    'vault.tasks': 'Việc còn nợ · {n}', 'vault.taskTitle': 'Tên việc', 'vault.linkHabit': 'Gắn với habit',
    'vault.noLink': 'Không gắn habit', 'vault.up': 'Lên', 'vault.down': 'Xuống',
    'vault.noTasks': 'Không còn việc nào.',
    'vault.taskNote': 'Gắn task với habit: hoàn thành task không tự tick habit, nhưng phiên tập trung chạy trên task thì có.',
    'vault.habits': 'Habit · {n}/{max}', 'vault.archive': 'Lưu trữ', 'vault.newHabit': 'Thêm habit',
    'vault.habitCap': 'Đã đủ {max} habit. Lưu trữ một cái để thêm cái mới.',
    'vault.archived': 'Đã lưu trữ', 'vault.restore': 'Khôi phục',
    'vault.archiveQ': 'Lưu trữ “{name}”?',
    'vault.archiveBody': 'Lịch sử được giữ nguyên. Có thể khôi phục bất cứ lúc nào.',
    'vault.pauses': 'Tạm nghỉ dài',
    'vault.pauseNote': 'Ốm, đi xa: những ngày này mạch đi xuyên qua, task không già thêm.',
    'vault.allHabits': 'Tất cả habit', 'vault.from': 'Từ', 'vault.to': 'Đến', 'vault.forHabit': 'Cho',
    'vault.reason': 'Lý do', 'vault.reasonPh': 'không bắt buộc', 'vault.addPause': 'Thêm',

    'sched.daily': 'mỗi ngày', 'sched.weekdays': 'thứ Hai – thứ Sáu', 'sched.timesPerWeek': '{n} lần/tuần',
    'sched.dailyRest': 'mỗi ngày, nghỉ {days}',
    'sched.dailyLabel': 'Mỗi ngày', 'sched.weekdaysLabel': 'Ngày thường (T2–T6)', 'sched.timesPerWeekLabel': 'N lần/tuần',
    'kind.binary': 'Có / không', 'kind.duration': 'Thời lượng', 'kind.counter': 'Định lượng',
    'kind.durationN': '{n} phút',
    'wd.0': 'CN', 'wd.1': 'T2', 'wd.2': 'T3', 'wd.3': 'T4', 'wd.4': 'T5', 'wd.5': 'T6', 'wd.6': 'T7',

    'form.name': 'Tên', 'form.kind': 'Loại', 'form.minutes': 'Số phút (thời lượng)',
    'form.schedule': 'Lịch', 'form.timesPerWeek': 'Số lần/tuần', 'form.restDays': 'Ngày nghỉ định kỳ (lịch mỗi ngày)',
    'form.mini': 'Bản tối giản là gì?', 'form.miniPh': 'ví dụ: ≥ 5 phút, hoặc 1 trang',
    'form.counterNote': 'Định lượng: đã lưu vào dữ liệu, nhưng giao diện +1 làm ở V1.5 — tạm thời đánh dấu như Có/không.',

    'set.look': 'Giao diện', 'set.theme': 'Chế độ', 'set.theme.light': 'Sáng', 'set.theme.dark': 'Tối',
    'set.theme.system': 'Theo máy', 'set.lang': 'Ngôn ngữ',
    'set.pomodoro': 'Tập trung', 'set.preset1': 'Phiên chính (phút)', 'set.preset2': 'Phiên dài (phút)',
    'set.pomodoroNote': 'Dừng giữa chừng vẫn ghi đủ số phút thật. Dưới 5 phút không ghi.',
    'set.backup': 'Tự sao lưu',
    'set.fsaChoose': 'Chọn file sao lưu',
    'set.fsaWhy': 'Chọn một lần một file trên máy (ví dụ Mach/mach.json). Từ đó app tự ghi đè âm thầm sau mỗi thay đổi.',
    'set.fsaResume': 'Tiếp tục sao lưu vào file đã chọn',
    'set.fsaOn': 'Đang tự sao lưu vào {name}', 'set.fsaLast': 'Lần cuối: {when}', 'set.fsaForget': 'Ngừng sao lưu',
    'set.fsaNo': 'Trình duyệt này không hỗ trợ tự ghi file. Dùng nút Tải bản sao bên dưới.',
    'set.persistOn': 'Bộ nhớ bền vững: đã bật — trình duyệt sẽ không tự xoá dữ liệu khi thiếu dung lượng.',
    'set.persistOff': 'Bộ nhớ bền vững: trình duyệt chưa cấp. Cài thành app (PWA) thường sẽ được cấp.',
    'set.data': 'Dữ liệu', 'set.export': 'Tải bản sao (JSON)', 'set.import': 'Nhập từ file…',
    'set.importNote': 'Nhập luôn xem trước số habit, số log, khoảng ngày rồi mới xác nhận.',
    'set.history': 'Lịch sử độ đỉnh',
    'set.recomputeNote': 'Ngày đã đóng dấu giữ công thức lúc đóng dấu. Công thức hiện tại: phiên bản {v}.',
    'set.recompute': 'Tính lại toàn bộ lịch sử',
    'set.recomputeQ': 'Mọi ngày đã đóng dấu sẽ được tính lại bằng công thức hiện tại. Màu lưới cũ có thể đổi.',
    'set.recomputeYes': 'Tính lại', 'set.tests': 'chạy test engine',

    'toast.done': 'Đã đánh dấu {name}', 'toast.mini': '{name}: bản tối giản', 'toast.undone': 'Đã bỏ đánh dấu {name}',
    'toast.taskDeleted': 'Đã xoá việc', 'toast.saved': 'Đã lưu', 'toast.autoTick': 'Đủ thời lượng — đã tự đánh dấu {name}',

    'seed.gym': 'Đi tập', 'seed.gymMini': '≥ 15 phút vận động tại nhà',
    'seed.read': 'Đọc sách', 'seed.readMini': '≥ 5 phút, hoặc 1 trang',
    'seed.hsk': 'HSK', 'seed.hskMini': 'Ôn 5 từ cũ',

    'import.invalid': 'File này không phải bản sao của Mạch.',
    'import.newer': 'File được tạo bởi phiên bản Mạch mới hơn. Cập nhật app trước.',
    'import.title': 'Nhập dữ liệu', 'import.habits': '{n} habit', 'import.logs': '{n} lần đánh dấu',
    'import.tasks': '{n} việc', 'import.sessions': '{n} phiên tập trung', 'import.range': 'Khoảng ngày: {range}',
    'import.modes': 'Hợp nhất: giữ cả hai, bản nào sửa sau thắng. Thay toàn bộ: xoá dữ liệu hiện có.',
    'import.merge': 'Hợp nhất', 'import.replace': 'Thay toàn bộ',
    'import.replaceQ': 'Xoá toàn bộ dữ liệu hiện có và thay bằng file này?', 'import.done': 'Đã nhập xong',

    'break.line1': 'Mạch {name} dừng ở {n} ngày.',
    'break.line2': 'Tổng vẫn là {total} ngày — con số này không bao giờ giảm.',
    'break.line3': 'Làm đủ 3 ngày tới để nhận lại 1 phao.',
    'break.button': 'Tiếp tục',
  },

  en: {
    'app.name': 'Mạch',
    'nav.today': 'Today', 'nav.review': 'Streaks', 'nav.vault': 'Vault', 'nav.settings': 'Settings',
    'action.theme.toLight': 'Light', 'action.theme.toDark': 'Dark', 'action.locale': 'VI',

    'common.ok': 'OK', 'common.yes': 'Yes', 'common.undo': 'Undo', 'common.save': 'Save',
    'common.cancel': 'Cancel', 'common.edit': 'Edit',

    'status.done': 'done', 'status.mini': 'minimum version', 'status.patched': 'covered by a shield',
    'status.miss': 'missed', 'status.rest': 'rest day', 'status.paused': 'paused',
    'status.open': 'not yet', 'status.before': '—',
    'grid.score': '{n} pts',

    'today.emptyTitle': 'Start with 3 habits',
    'today.emptyBody': 'Workout 4×/week · Read 25 minutes every evening · HSK daily — the set chosen for the 21-day dogfood.',
    'today.seed': 'Create the 3 dogfood habits', 'today.addOwn': 'Add my own',
    'today.heroUnit': 'days', 'today.heroAria': '{name} streak: {n} days',
    'today.shields': '{n} shields', 'today.switcher': 'Choose the habit for the grid',
    'today.gridAria': '35-day grid for {name}',
    'today.peak': 'Your strongest day in 3 weeks.',
    'today.tasks': 'Today’s tasks', 'today.noTasks': 'No tasks yet.',
    'today.moreTasks': '{n} more', 'today.addTask': 'Add a task, press Enter',
    'today.focusToday': '{n} focus minutes today', 'today.tasksDone': '{n} tasks done',

    'stat.streak': 'Streak', 'stat.resilience': 'Resilience', 'stat.total': 'Total', 'stat.best': 'Best', 'stat.shields': 'Shields',

    'habit.pausedToday': 'Paused', 'habit.restToday': 'Rest day',
    'habit.weekProgress': '{done}/{n} this week', 'habit.duration': '{goal} min',
    'habit.durationProgress': '{got}/{goal} min', 'habit.done': 'done', 'habit.mini': 'minimum version',
    'habit.notDone': 'not done', 'habit.miniTitle': 'Minimum version: {def}', 'habit.miniShort': '½',
    'habit.miniDef': 'Minimum version',

    'focus.start': 'Start focus', 'focus.forHabit': 'Focus on this habit',
    'focus.forTask': 'Focus on this task', 'focus.free': 'Focus',
    'focus.stop': 'Stop', 'focus.minimize': 'Minimise',
    'focus.hint': 'Space to pause', 'focus.paused': 'Paused — Space to resume',
    'focus.otherTab': 'Running in another tab',
    'focus.tooShort': 'Under 5 minutes — this session wasn’t recorded.',
    'focus.recovered': 'The session ended at {time}. Record {n} minutes?',
    'focus.recoverYes': 'Record', 'focus.recoverNo': 'Discard',
    'focus.doneNotify': 'Focus session finished', 'focus.taskDoneQ': 'Is “{title}” done?', 'focus.notYet': 'Not yet',

    'task.pending': 'Waiting for {n} days', 'task.delete': 'Delete',
    'task.ask7': 'This has waited {n} days. Do it today, or drop it?',
    'task.doToday': 'Do it today', 'task.drop': 'Drop',

    'review.empty': 'No habits yet.',
    'review.milestone': '{n} days of {name} in total',
    'review.nextMilestone': 'Next milestone: {n} days',
    'review.thisWeek': 'This week', 'review.weekFocus': '{n} focus minutes', 'review.weekTasks': '{n} tasks done',
    'review.allHabits': 'All habits',
    'legend.bands': 'day intensity', 'legend.streak': 'streak', 'legend.patched': 'shield patch',
    'legend.mini': 'minimum version', 'legend.rest': 'rest day',

    'vault.tasks': 'Open tasks · {n}', 'vault.taskTitle': 'Task title', 'vault.linkHabit': 'Link to habit',
    'vault.noLink': 'No habit', 'vault.up': 'Up', 'vault.down': 'Down',
    'vault.noTasks': 'Nothing left.',
    'vault.taskNote': 'Linked tasks: finishing the task doesn’t tick the habit, but a focus session on it does.',
    'vault.habits': 'Habits · {n}/{max}', 'vault.archive': 'Archive', 'vault.newHabit': 'Add habit',
    'vault.habitCap': '{max} habits is the limit. Archive one to add another.',
    'vault.archived': 'Archived', 'vault.restore': 'Restore',
    'vault.archiveQ': 'Archive “{name}”?',
    'vault.archiveBody': 'History is kept. You can restore it any time.',
    'vault.pauses': 'Long pause',
    'vault.pauseNote': 'Sick, travelling: the streak passes through these days and tasks don’t age.',
    'vault.allHabits': 'All habits', 'vault.from': 'From', 'vault.to': 'To', 'vault.forHabit': 'For',
    'vault.reason': 'Reason', 'vault.reasonPh': 'optional', 'vault.addPause': 'Add',

    'sched.daily': 'every day', 'sched.weekdays': 'Monday – Friday', 'sched.timesPerWeek': '{n}×/week',
    'sched.dailyRest': 'every day, rest on {days}',
    'sched.dailyLabel': 'Every day', 'sched.weekdaysLabel': 'Weekdays (Mon–Fri)', 'sched.timesPerWeekLabel': 'N times a week',
    'kind.binary': 'Yes / no', 'kind.duration': 'Duration', 'kind.counter': 'Counter',
    'kind.durationN': '{n} min',
    'wd.0': 'Sun', 'wd.1': 'Mon', 'wd.2': 'Tue', 'wd.3': 'Wed', 'wd.4': 'Thu', 'wd.5': 'Fri', 'wd.6': 'Sat',

    'form.name': 'Name', 'form.kind': 'Type', 'form.minutes': 'Minutes (duration)',
    'form.schedule': 'Schedule', 'form.timesPerWeek': 'Times per week', 'form.restDays': 'Regular rest days (every-day schedule)',
    'form.mini': 'What is the minimum version?', 'form.miniPh': 'e.g. ≥ 5 minutes, or 1 page',
    'form.counterNote': 'Counter: stored in the data now, the +1 controls arrive in V1.5 — it works like Yes/no for now.',

    'set.look': 'Appearance', 'set.theme': 'Mode', 'set.theme.light': 'Light', 'set.theme.dark': 'Dark',
    'set.theme.system': 'System', 'set.lang': 'Language',
    'set.pomodoro': 'Focus', 'set.preset1': 'Main session (min)', 'set.preset2': 'Long session (min)',
    'set.pomodoroNote': 'Stopping early still records the real minutes. Under 5 minutes is not recorded.',
    'set.backup': 'Automatic backup',
    'set.fsaChoose': 'Choose backup file',
    'set.fsaWhy': 'Pick a file on this computer once (e.g. Mach/mach.json). From then on the app quietly overwrites it after every change.',
    'set.fsaResume': 'Resume backup to the chosen file',
    'set.fsaOn': 'Backing up to {name}', 'set.fsaLast': 'Last: {when}', 'set.fsaForget': 'Stop backing up',
    'set.fsaNo': 'This browser can’t write files directly. Use Download a copy below.',
    'set.persistOn': 'Persistent storage: on — the browser won’t clear this data when space runs low.',
    'set.persistOff': 'Persistent storage: not granted yet. Installing the app (PWA) usually grants it.',
    'set.data': 'Data', 'set.export': 'Download a copy (JSON)', 'set.import': 'Import from file…',
    'set.importNote': 'Import always previews habits, check-ins and the date range before you confirm.',
    'set.history': 'Intensity history',
    'set.recomputeNote': 'Sealed days keep the formula they were sealed with. Current formula: version {v}.',
    'set.recompute': 'Recompute all history',
    'set.recomputeQ': 'Every sealed day will be recomputed with the current formula. Old grid colours may change.',
    'set.recomputeYes': 'Recompute', 'set.tests': 'run engine tests',

    'toast.done': '{name} checked', 'toast.mini': '{name}: minimum version', 'toast.undone': '{name} unchecked',
    'toast.taskDeleted': 'Task deleted', 'toast.saved': 'Saved', 'toast.autoTick': 'Time reached — {name} checked',

    'seed.gym': 'Workout', 'seed.gymMini': '≥ 15 minutes moving at home',
    'seed.read': 'Reading', 'seed.readMini': '≥ 5 minutes, or 1 page',
    'seed.hsk': 'HSK', 'seed.hskMini': 'Review 5 old words',

    'import.invalid': 'This file isn’t a Mạch backup.',
    'import.newer': 'This file comes from a newer version of Mạch. Update the app first.',
    'import.title': 'Import data', 'import.habits': '{n} habits', 'import.logs': '{n} check-ins',
    'import.tasks': '{n} tasks', 'import.sessions': '{n} focus sessions', 'import.range': 'Date range: {range}',
    'import.modes': 'Merge: keep both, the most recently edited record wins. Replace: wipe current data.',
    'import.merge': 'Merge', 'import.replace': 'Replace all',
    'import.replaceQ': 'Wipe all current data and replace it with this file?', 'import.done': 'Import finished',

    'break.line1': 'Your {name} streak stopped at {n} days.',
    'break.line2': 'Your total is still {total} days — that number never goes down.',
    'break.line3': 'Do the next 3 days to earn a shield back.',
    'break.button': 'Continue',
  },
};

export const LOCALES = Object.keys(dict);

function readSaved() {
  try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
}

let locale = (() => {
  const saved = readSaved();
  if (saved && dict[saved]) return saved;
  return (navigator.language || 'vi').toLowerCase().startsWith('vi') ? 'vi' : 'en';
})();

export function getLocale() { return locale; }

export function setLocale(next) {
  if (!dict[next]) return;
  locale = next;
  try { localStorage.setItem(STORAGE_KEY, next); } catch { /* bỏ qua */ }
  document.documentElement.lang = next;
  applyI18n();
}

/**
 * t('today.moreTasks', { n: 3 }) → "còn 3 việc"
 * Thiếu key ở ngôn ngữ hiện tại → lùi về tiếng Việt → lùi về chính key (dễ thấy để sửa).
 */
export function t(key, params) {
  let s = dict[locale][key] ?? dict.vi[key] ?? key;
  if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m));
  return s;
}

/** Điền chữ cho mọi phần tử có data-i18n="key". */
export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
}
