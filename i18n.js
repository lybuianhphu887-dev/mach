// i18n.js — Nếp (vi) · Ember (en)
// Luật: mọi chữ hiện lên màn hình đều đi qua t(key).
// Văn phong vi: tiếng Việt tự nhiên, ấm và gọn. Không từ tiếng Anh, không từ nội bộ.
// Thuật ngữ thống nhất: thói quen · việc · mạch · phao · tập trung · lịch sử.

const STORAGE_KEY = 'mach.locale';

export const dict = {
  vi: {
    'app.name': 'Nếp',
    'nav.today': 'Hôm nay', 'nav.review': 'Nhìn lại', 'nav.vault': 'Kho', 'nav.settings': 'Cài đặt',
    'action.theme.toLight': 'Sáng', 'action.theme.toDark': 'Tối', 'action.locale': 'EN',

    'common.ok': 'Đã rõ', 'common.yes': 'Xong rồi', 'common.undo': 'Hoàn tác', 'common.save': 'Lưu',
    'common.cancel': 'Huỷ', 'common.edit': 'Sửa', 'common.view': 'Xem',

    'status.done': 'đã làm', 'status.mini': 'làm gọn', 'status.patched': 'có dùng phao',
    'status.miss': 'bỏ lỡ', 'status.rest': 'ngày nghỉ', 'status.paused': 'đang tạm nghỉ',
    'status.open': 'chưa làm', 'status.before': '',

    'band.0': 'Chưa mở', 'band.1': 'Có mặt', 'band.2': 'Đủ', 'band.3': 'Ngày Đỉnh',

    'strip.total': 'Tổng ngày', 'strip.streak': 'Mạch', 'strip.today': 'Hôm nay',
    'strip.invite': '35 ô đang chờ. Hôm nay là ô đầu tiên.',
    'strip.meta': '{m} phút tập trung · {n} việc xong',
    'strip.shields': '{n} phao',

    'grid.aria': 'Lưới 35 ngày',
    'grid.detail': '{day} · {score} điểm · {h}/{e} thói quen · {m} phút tập trung · {n} việc',
    'grid.detailNoHabit': '{day} · {score} điểm · {m} phút tập trung · {n} việc',

    'today.emptyTitle': 'Bắt đầu với ba thói quen',
    'today.emptyBody': 'Đi tập 4 buổi mỗi tuần · Đọc sách 25 phút mỗi tối · Học HSK mỗi ngày.',
    'today.seed': 'Bắt đầu với ba thói quen này', 'today.addOwn': 'Tự thêm thói quen',
    'today.heroUnit': 'ngày',
    'today.peak': 'Ba tuần nay chưa có ngày nào đậm như hôm nay.',
    'today.tasks': 'Việc hôm nay', 'today.noTasks': 'Trang hôm nay còn trắng.',
    'today.moreTasks': 'còn {n} việc nữa trong Kho', 'today.addTask': 'Thêm việc…',

    'habits.allDone': 'Hôm nay đã giữ trọn mạch.', 'habits.reopen': 'Mở lại',
    'habits.select': 'Xem mạch của {name} trên lưới',
    'note.placeholder': 'Một dòng cho hôm nay…', 'note.aria': 'Ghi chú hôm nay',

    'stat.streak': 'Mạch', 'stat.resilience': 'Độ bền', 'stat.total': 'Tổng ngày', 'stat.best': 'Dài nhất', 'stat.shields': 'Phao',

    'habit.pausedToday': 'Đang tạm nghỉ', 'habit.restToday': 'Hôm nay nghỉ',
    'habit.weekProgress': 'tuần này {done}/{n}', 'habit.duration': '{goal} phút',
    'habit.durationProgress': '{got}/{goal} phút', 'habit.done': 'đã làm', 'habit.mini': 'làm gọn',
    'habit.notDone': 'chưa làm', 'habit.miniTitle': 'Làm gọn: {def}', 'habit.miniShort': 'gọn',
    'habit.miniDef': 'Làm gọn',

    'focus.start': 'Bắt đầu tập trung', 'focus.forHabit': 'Tập trung cho thói quen này',
    'focus.forTask': 'Tập trung vào việc này', 'focus.free': 'Tập trung',
    'focus.custom': 'Số phút tự chọn (5–180), Enter để bắt đầu', 'focus.minUnit': 'phút',
    'focus.stop': 'Dừng', 'focus.minimize': 'Thu nhỏ',
    'focus.hint': 'Nhấn phím cách để tạm dừng', 'focus.paused': 'Đang tạm dừng — nhấn phím cách để làm tiếp',
    'focus.otherTab': 'Đang chạy ở một tab khác',
    'focus.tooShort': 'Chưa tới 5 phút nên lần này không được ghi lại.',
    'focus.recovered': 'Phiên tập trung đã hết giờ lúc {time}. Ghi lại {n} phút chứ?',
    'focus.recoverYes': 'Ghi lại', 'focus.recoverNo': 'Bỏ qua',
    'focus.doneNotify': 'Hết giờ tập trung', 'focus.taskDoneQ': 'Việc “{title}” xong chưa?', 'focus.notYet': 'Chưa xong',

    'task.pending': 'dời {n} ngày', 'task.delete': 'Xoá', 'task.edit': 'Sửa tên việc',
    'task.ask7': 'Việc này đã dời {n} ngày rồi. Làm hôm nay hay bỏ?',
    'task.doToday': 'Làm hôm nay', 'task.drop': 'Bỏ',

    'review.empty': 'Chưa có thói quen nào.',
    'review.thisWeek': 'Tuần này', 'review.weekFocus': '{n} phút tập trung', 'review.weekTasks': '{n} việc xong',
    'review.allHabits': 'Mọi thói quen',
    'legend.bands': 'độ đậm của ngày', 'legend.streak': 'mạch', 'legend.patched': 'có dùng phao',
    'legend.mini': 'Làm gọn', 'legend.rest': 'ngày nghỉ',

    'shelf.title': 'Kệ kỷ niệm', 'shelf.days': '{n} ngày', 'shelf.left': 'còn {n} ngày',
    'shelf.range': '{from} – {to}',

    'vault.tasks': 'Việc chờ làm · {n}', 'vault.taskTitle': 'Tên việc', 'vault.linkHabit': 'Gắn với thói quen',
    'vault.noLink': 'Không gắn', 'vault.up': 'Đưa lên', 'vault.down': 'Đưa xuống',
    'vault.noTasks': 'Không còn việc nào chờ.',
    'vault.taskNote': 'Gắn việc với một thói quen: làm xong việc không tự đánh dấu thói quen, nhưng thời gian tập trung cho việc đó thì được tính.',
    'vault.habits': 'Thói quen · {n}/{max}', 'vault.archive': 'Cất đi', 'vault.newHabit': 'Thêm thói quen',
    'vault.habitCap': 'Đã đủ {max} thói quen. Cất bớt một cái thì mới thêm được.',
    'vault.archived': 'Đã cất', 'vault.restore': 'Lấy lại',
    'vault.archiveQ': 'Cất “{name}” đi?',
    'vault.archiveBody': 'Lịch sử vẫn còn nguyên, lấy lại lúc nào cũng được.',
    'vault.pauses': 'Tạm nghỉ dài',
    'vault.pauseNote': 'Ốm hay đi xa: chuỗi vẫn được giữ nguyên, và việc chờ làm không bị tính là trễ.',
    'vault.allHabits': 'Mọi thói quen', 'vault.from': 'Từ ngày', 'vault.to': 'Đến ngày', 'vault.forHabit': 'Áp dụng cho',
    'vault.reason': 'Lý do', 'vault.reasonPh': 'có thể bỏ trống', 'vault.addPause': 'Thêm',

    'sched.daily': 'mỗi ngày', 'sched.weekdays': 'thứ Hai đến thứ Sáu', 'sched.timesPerWeek': '{n} buổi mỗi tuần',
    'sched.dailyRest': 'mỗi ngày, nghỉ {days}',
    'sched.dailyLabel': 'Mỗi ngày', 'sched.weekdaysLabel': 'Ngày thường (T2–T6)', 'sched.timesPerWeekLabel': 'Vài buổi mỗi tuần',
    'kind.binary': 'Làm hay không', 'kind.duration': 'Theo thời gian', 'kind.counter': 'Đếm số lượng',
    'kind.durationN': '{n} phút',
    'wd.0': 'CN', 'wd.1': 'T2', 'wd.2': 'T3', 'wd.3': 'T4', 'wd.4': 'T5', 'wd.5': 'T6', 'wd.6': 'T7',

    'form.name': 'Tên', 'form.kind': 'Cách tính', 'form.minutes': 'Số phút (nếu theo thời gian)',
    'form.schedule': 'Lịch', 'form.timesPerWeek': 'Số buổi mỗi tuần', 'form.restDays': 'Ngày nghỉ cố định (với lịch mỗi ngày)',
    'form.mini': 'Hôm bận thì làm gọn thế nào?', 'form.miniPh': 'ví dụ: đọc 5 phút, hoặc một trang',

    'set.look': 'Giao diện', 'set.theme': 'Chế độ', 'set.theme.light': 'Sáng', 'set.theme.dark': 'Tối',
    'set.theme.system': 'Theo máy', 'set.lang': 'Ngôn ngữ',
    'set.pomodoro': 'Tập trung', 'set.preset1': 'Phiên thường (phút)', 'set.preset2': 'Phiên dài (phút)',
    'set.pomodoroNote': 'Dừng giữa chừng vẫn ghi đúng số phút đã ngồi. Dưới 5 phút thì không ghi.',
    'set.backup': 'Tự sao lưu',
    'set.fsaChoose': 'Chọn file sao lưu',
    'set.fsaWhy': 'Chọn một file trên máy một lần duy nhất, ví dụ Nep/nep.json. Từ đó mỗi lần có thay đổi, Nếp tự ghi vào file này.',
    'set.fsaResume': 'Tiếp tục sao lưu vào file đã chọn',
    'set.fsaOn': 'Đang tự sao lưu vào {name}', 'set.fsaLast': 'Lần gần nhất: {when}', 'set.fsaForget': 'Ngừng sao lưu',
    'set.fsaNo': 'Trình duyệt này không tự ghi file được. Hãy dùng nút Tải bản sao bên dưới.',
    'set.persistOn': 'Tự động giữ dữ liệu trên trình duyệt: đang bật.',
    'set.persistOff': 'Tự động giữ dữ liệu trên trình duyệt: chưa bật. Cài Nếp thành ứng dụng thường sẽ bật được.',
    'set.data': 'Dữ liệu', 'set.export': 'Tải bản sao', 'set.import': 'Nhập từ file…',
    'set.importNote': 'Trước khi nhập, Nếp cho xem số thói quen, số lần đánh dấu và khoảng ngày để bạn xác nhận.',
    'set.history': 'Lịch sử',
    'set.recomputeNote': 'Những ngày đã chốt giữ nguyên cách tính lúc chốt. Cách tính hiện tại: số {v}.',
    'set.recompute': 'Tính lại toàn bộ lịch sử',
    'set.recomputeQ': 'Mọi ngày đã chốt sẽ được tính lại theo cách hiện tại. Màu của các ô cũ có thể thay đổi.',
    'set.recomputeYes': 'Tính lại', 'set.tests': 'chạy bài kiểm tra', 'set.formula': 'cách tính số {v}',

    'toast.done': 'Đã đánh dấu {name}', 'toast.mini': '{name}: làm gọn', 'toast.undone': 'Đã bỏ đánh dấu {name}',
    'toast.taskDeleted': 'Đã xoá việc', 'toast.saved': 'Đã lưu', 'toast.autoTick': 'Đủ thời gian — đã đánh dấu {name}',
    'toast.toVault': 'Đã thêm vào Kho',

    'seed.gym': 'Đi tập', 'seed.gymMini': 'Vận động ở nhà 15 phút',
    'seed.read': 'Đọc sách', 'seed.readMini': 'Đọc 5 phút, hoặc một trang',
    'seed.hsk': 'Học HSK', 'seed.hskMini': 'Ôn lại 5 từ cũ',

    'import.invalid': 'File này không phải bản sao của Nếp.',
    'import.newer': 'File này được tạo từ phiên bản Nếp mới hơn. Hãy cập nhật Nếp trước.',
    'import.title': 'Nhập dữ liệu', 'import.habits': '{n} thói quen', 'import.logs': '{n} lần đánh dấu',
    'import.tasks': '{n} việc', 'import.sessions': '{n} phiên tập trung', 'import.range': 'Từ {range}',
    'import.modes': 'Gộp: giữ cả hai, nếu trùng thì ưu tiên bản sửa gần đây nhất. Thay toàn bộ: xoá dữ liệu đang có.',
    'import.merge': 'Gộp', 'import.replace': 'Thay toàn bộ',
    'import.replaceQ': 'Xoá hết dữ liệu đang có và thay bằng file này?', 'import.done': 'Đã nhập xong',

    'break.line1': 'Mạch {name} dừng lại ở {n} ngày.',
    'break.line2': 'Tổng ngày vẫn là {total} — con số này không bao giờ giảm.',
    'break.line3': 'Làm đủ ba ngày tới, bạn sẽ được thêm một phao.',
    'break.button': 'Tiếp tục',

    'break.why': 'Bạn từng viết: “{why}”',

    'detail.tasks': 'Việc đã xong: {list}', 'detail.noTasks': 'Hôm đó không có việc nào xong.',
    'detail.done': 'Đã làm', 'detail.mini': 'Làm gọn', 'detail.close': 'Đóng',

    'milestone.just': 'Vừa chạm mốc {n} ngày {name}', 'milestone.view': 'Xem thẻ',
    'milestone.viewCard': 'Xem thẻ kỷ niệm', 'milestone.reached': 'Vừa chạm mốc {n} ngày',
    'milestone.next': 'Mốc {n} ngày · {name}', 'milestone.left': 'Còn {n} ngày',
    'ms.7': 'Bảy dấu', 'ms.21': 'Trang gấp', 'ms.30': 'Đầy trang', 'ms.66': 'Ngọn đèn',
    'ms.100': 'Than hồng', 'ms.365': 'Trọn năm',

    'habits.names': 'Chọn thói quen để xem mạch trên lưới',
    'lock.cta': 'Khoá sổ hôm nay', 'lock.summary': 'Hôm nay: {h}/{e} thói quen · {m} phút · {n} việc',

    'focus.startTitle': 'Đồng hồ bàn làm việc: tập trung không cần gắn với việc nào',
    'focus.tryTitle': 'Chỉ cần ngồi 2 phút. Qua phút thứ 2, phiên tự thành {n} phút.',
    'focus.customGo': 'Bắt đầu với số phút này', 'focus.try2': 'Thử 2 phút', 'focus.remaining': 'còn lại',
    'focus.pause': 'Tạm dừng', 'focus.resume': 'Tiếp tục',
    'focus.stopQ': 'Dừng ở phút {n}? Phút tập trung vẫn được ghi.', 'focus.keepGoing': 'Làm tiếp', 'focus.stopYes': 'Dừng',
    'focus.capture': 'Gõ để ghi nhanh một ý', 'focus.captured': 'Đã ghi vào Kho',

    'form.icon': 'Biểu tượng', 'form.iconNone': 'Không',
    'form.why': 'Vì sao bắt đầu thói quen này?', 'form.whyPh': 'một câu cho chính mình, chỉ hiện lại khi đứt mạch',
    'icon.dumbbell': 'Tạ', 'icon.shoe': 'Giày chạy', 'icon.book': 'Sách mở', 'icon.brush': 'Bút lông',
    'icon.pen': 'Bút máy', 'icon.headphones': 'Tai nghe', 'icon.mic': 'Micro', 'icon.bowl': 'Bát cơm',
    'icon.tea': 'Ly trà', 'icon.sprout': 'Cây nhỏ', 'icon.meditate': 'Thiền', 'icon.drop': 'Giọt nước',

    'review.notes': 'Ghi chú', 'review.noNotes': 'Chưa có ghi chú nào.',
    'today.habitsTitle': 'Thói quen',
    'legend.thread': 'nét đỏ: mạch của {name}',
    'legend.band': 'nền ô: độ đỉnh của cả ngày',
    'habits.manage': '+ Quản lý',
    'habit.miniIs': 'làm gọn = {def}',
    'focus.title': 'Tập trung',
    'milestone.days': '{n} ngày',
    'detail.notePh': 'Một dòng cho ngày này…',
    'set.fontSize': 'Cỡ chữ',
    'set.fs.s': 'Nhỏ',
    'set.fs.m': 'Vừa',
    'set.fs.l': 'Lớn',
    'set.density': 'Độ thoáng',
    'set.density.compact': 'Gọn',
    'set.density.airy': 'Thoáng',
    'set.sound': 'Chuông hết giờ',
    'set.on': 'Bật',
    'set.off': 'Tắt',
    'set.testChime': 'Nghe thử',
    'ms.3': 'Nét đầu',
    'ms.14': 'Nếp mới',
    'ms.180': 'Giữ lửa',
    'grid.allDay': 'Cả ngày',
    'grid.modes': 'Chế độ lưới',
    'legend.less': 'Ít',
    'legend.more': 'Nhiều',
    'legend.shields': 'Phao',
    'legend.done': 'Đã làm',
    'legend.shield': 'Phao',
    'legend.progress': 'Dở dang',
    'legend.miss': 'Bỏ lỡ',
    'counter.progress': '{n}/{target} {unit}',
    'counter.plus': 'Thêm một',
    'counter.minus': 'Bớt một',
    'detail.score': '{n} điểm',
    'detail.habits': '{h}/{e} thói quen',
    'detail.focus': '{m} phút tập trung',
    'detail.tasksN': '{n} việc',
    'battery.ready': 'Sẵn sàng',
    'battery.full': 'Xong hết',
    'battery.count': '{done}/{total} việc',
    'battery.aria': 'Đã xong {pct}% · {done}/{total} việc',
    'stamp.allDone': 'Trọn',
    'stamp.peak': 'Đỉnh',
    'sub.add': '+ Bước',
    'sub.placeholder': 'Thêm bước nhỏ…',
    'sub.ready': 'Sẵn sàng chốt',
    'sub.toggle': 'Bung hoặc thu các bước',
    'done.hide': 'Thu {n} việc đã xong',
    'done.show': 'Hiện {n} việc đã xong',
    'add.when': 'Hẹn ngày',
    'add.today': 'Hôm nay',
    'add.tomorrow': 'Ngày mai',
    'add.pick': 'Chọn ngày',
    'toast.scheduled': 'Đã hẹn {date} — nằm trong Kho',
    'vault.scheduled': 'Đã hẹn ngày · {n}',
    'vault.due': 'Hẹn {date}',
    'vault.steps': '{n}/{total} bước',
    'form.countTarget': 'Mục tiêu mỗi ngày',
    'form.countUnit': 'Đơn vị',
    'form.countUnitPh': 'từ, trang, ly…',
    'note.saved': 'Đã lưu',
    'focus.tooShort2': 'Chưa tới 2 phút nên lần này không được ghi lại.',
    'set.shortcuts': 'Phím tắt',
    'kbd.n': 'thêm việc',
    'kbd.f': 'tập trung',
    'kbd.0': 'lưới Cả ngày',
    'kbd.15': 'đổi sang thói quen 1–5',
    'kbd.esc': 'bỏ ghim ngày',
    'kbd.space': 'tạm dừng khi tập trung',
    'rv.span4': '4 tháng',
    'rv.span12': 'Cả năm',
    'rv.spanAria': 'Khoảng thời gian',
    'rv.prev': '‹ Trước',
    'rv.next': 'Sau ›',
    'rv.now': 'Hiện tại',
    'rv.summary': '{range} · {days} ngày có mặt · {peaks} Ngày Đỉnh · {hours} giờ tập trung',
    'rv.habitDays': '{name}: {n} ngày',
    'rv.allMonths': 'Mọi tháng',
    'rv.noteMonth': 'Lọc ghi chú theo tháng',
    'shelf.empty': 'Chưa có mốc nào. Mốc đầu tiên là 3 ngày.',
    'seed.hskUnit': 'từ',

  },

  en: {
    'app.name': 'Ember',
    'nav.today': 'Today', 'nav.review': 'Look back', 'nav.vault': 'Vault', 'nav.settings': 'Settings',
    'action.theme.toLight': 'Light', 'action.theme.toDark': 'Dark', 'action.locale': 'VI',

    'common.ok': 'Got it', 'common.yes': 'Done', 'common.undo': 'Undo', 'common.save': 'Save',
    'common.cancel': 'Cancel', 'common.edit': 'Edit', 'common.view': 'View',

    'status.done': 'done', 'status.mini': 'kept it small', 'status.patched': 'used a shield',
    'status.miss': 'missed', 'status.rest': 'rest day', 'status.paused': 'paused',
    'status.open': 'not yet', 'status.before': '',

    'band.0': 'Not started', 'band.1': 'Showed up', 'band.2': 'Full day', 'band.3': 'Peak day',

    'strip.total': 'Total days', 'strip.streak': 'Streak', 'strip.today': 'Today',
    'strip.invite': '35 squares are waiting. Today is the first.',
    'strip.meta': '{m} focus minutes · {n} tasks done',
    'strip.shields': '{n} shields',

    'grid.aria': '35-day grid',
    'grid.detail': '{day} · {score} pts · {h}/{e} habits · {m} focus min · {n} tasks',
    'grid.detailNoHabit': '{day} · {score} pts · {m} focus min · {n} tasks',

    'today.emptyTitle': 'Start with three habits',
    'today.emptyBody': 'Work out 4 times a week · Read 25 minutes every evening · Study HSK every day.',
    'today.seed': 'Start with these three', 'today.addOwn': 'Add my own habit',
    'today.heroUnit': 'days',
    'today.peak': 'Your strongest day in three weeks.',
    'today.tasks': 'Today’s tasks', 'today.noTasks': 'Today’s page is still blank.',
    'today.moreTasks': '{n} more in the Vault', 'today.addTask': 'Add a task…',

    'habits.allDone': 'Every habit kept today.', 'habits.reopen': 'Reopen',
    'habits.select': 'Show the {name} streak on the grid',
    'note.placeholder': 'One line for today…', 'note.aria': 'Today’s note',

    'stat.streak': 'Streak', 'stat.resilience': 'Resilience', 'stat.total': 'Total days', 'stat.best': 'Longest', 'stat.shields': 'Shields',

    'habit.pausedToday': 'Paused', 'habit.restToday': 'Rest day',
    'habit.weekProgress': 'this week {done}/{n}', 'habit.duration': '{goal} min',
    'habit.durationProgress': '{got}/{goal} min', 'habit.done': 'done', 'habit.mini': 'kept it small',
    'habit.notDone': 'not done', 'habit.miniTitle': 'Small version: {def}', 'habit.miniShort': 'small',
    'habit.miniDef': 'Small version',

    'focus.start': 'Start focus', 'focus.forHabit': 'Focus on this habit',
    'focus.forTask': 'Focus on this task', 'focus.free': 'Focus',
    'focus.custom': 'Custom minutes (5–180), press Enter to start', 'focus.minUnit': 'min',
    'focus.stop': 'Stop', 'focus.minimize': 'Minimise',
    'focus.hint': 'Press Space to pause', 'focus.paused': 'Paused — press Space to resume',
    'focus.otherTab': 'Running in another tab',
    'focus.tooShort': 'Under 5 minutes, so this one wasn’t recorded.',
    'focus.recovered': 'Your focus session ended at {time}. Record {n} minutes?',
    'focus.recoverYes': 'Record', 'focus.recoverNo': 'Skip',
    'focus.doneNotify': 'Focus time is up', 'focus.taskDoneQ': 'Is “{title}” done?', 'focus.notYet': 'Not yet',

    'task.pending': 'moved {n} days', 'task.delete': 'Delete', 'task.edit': 'Rename task',
    'task.ask7': 'This has been moved for {n} days. Do it today, or drop it?',
    'task.doToday': 'Do it today', 'task.drop': 'Drop',

    'review.empty': 'No habits yet.',
    'review.thisWeek': 'This week', 'review.weekFocus': '{n} focus minutes', 'review.weekTasks': '{n} tasks done',
    'review.allHabits': 'All habits',
    'legend.bands': 'day intensity', 'legend.streak': 'streak', 'legend.patched': 'used a shield',
    'legend.mini': 'Small', 'legend.rest': 'rest day',

    'shelf.title': 'Keepsakes', 'shelf.days': '{n} days', 'shelf.left': '{n} days to go',
    'shelf.range': '{from} – {to}',

    'vault.tasks': 'Waiting tasks · {n}', 'vault.taskTitle': 'Task name', 'vault.linkHabit': 'Link to a habit',
    'vault.noLink': 'Not linked', 'vault.up': 'Move up', 'vault.down': 'Move down',
    'vault.noTasks': 'Nothing waiting.',
    'vault.taskNote': 'Linking a task to a habit: finishing the task doesn’t check the habit, but focus time on that task counts towards it.',
    'vault.habits': 'Habits · {n}/{max}', 'vault.archive': 'Put away', 'vault.newHabit': 'Add a habit',
    'vault.habitCap': 'You already have {max} habits. Put one away to add another.',
    'vault.archived': 'Put away', 'vault.restore': 'Bring back',
    'vault.archiveQ': 'Put “{name}” away?',
    'vault.archiveBody': 'Its history stays intact, and you can bring it back any time.',
    'vault.pauses': 'Long break',
    'vault.pauseNote': 'Ill or away: your streak is kept as it is, and waiting tasks don’t count as late.',
    'vault.allHabits': 'All habits', 'vault.from': 'From', 'vault.to': 'To', 'vault.forHabit': 'Applies to',
    'vault.reason': 'Reason', 'vault.reasonPh': 'optional', 'vault.addPause': 'Add',

    'sched.daily': 'every day', 'sched.weekdays': 'Monday to Friday', 'sched.timesPerWeek': '{n} times a week',
    'sched.dailyRest': 'every day, rest on {days}',
    'sched.dailyLabel': 'Every day', 'sched.weekdaysLabel': 'Weekdays (Mon–Fri)', 'sched.timesPerWeekLabel': 'A few times a week',
    'kind.binary': 'Done or not', 'kind.duration': 'By time', 'kind.counter': 'By count',
    'kind.durationN': '{n} min',
    'wd.0': 'Sun', 'wd.1': 'Mon', 'wd.2': 'Tue', 'wd.3': 'Wed', 'wd.4': 'Thu', 'wd.5': 'Fri', 'wd.6': 'Sat',

    'form.name': 'Name', 'form.kind': 'How it counts', 'form.minutes': 'Minutes (if by time)',
    'form.schedule': 'Schedule', 'form.timesPerWeek': 'Times per week', 'form.restDays': 'Fixed rest days (every-day schedule)',
    'form.mini': 'What’s the small version on a busy day?', 'form.miniPh': 'e.g. read 5 minutes, or one page',

    'set.look': 'Appearance', 'set.theme': 'Mode', 'set.theme.light': 'Light', 'set.theme.dark': 'Dark',
    'set.theme.system': 'Match device', 'set.lang': 'Language',
    'set.pomodoro': 'Focus', 'set.preset1': 'Regular session (min)', 'set.preset2': 'Long session (min)',
    'set.pomodoroNote': 'Stopping early still records the minutes you actually sat. Under 5 minutes isn’t recorded.',
    'set.backup': 'Automatic backup',
    'set.fsaChoose': 'Choose a backup file',
    'set.fsaWhy': 'Pick a file on this computer once, e.g. Ember/ember.json. From then on, Ember writes to it after every change.',
    'set.fsaResume': 'Resume backing up to the chosen file',
    'set.fsaOn': 'Backing up to {name}', 'set.fsaLast': 'Last saved: {when}', 'set.fsaForget': 'Stop backing up',
    'set.fsaNo': 'This browser can’t write files directly. Use Download a copy below.',
    'set.persistOn': 'Keep data in this browser automatically: on.',
    'set.persistOff': 'Keep data in this browser automatically: not yet. Installing Ember as an app usually turns it on.',
    'set.data': 'Data', 'set.export': 'Download a copy', 'set.import': 'Import from file…',
    'set.importNote': 'Before importing, Ember shows the habits, check-ins and date range so you can confirm.',
    'set.history': 'History',
    'set.recomputeNote': 'Settled days keep the scoring they were settled with. Current scoring: version {v}.',
    'set.recompute': 'Recalculate all history',
    'set.recomputeQ': 'Every settled day will be recalculated with the current scoring. Colours of older squares may change.',
    'set.recomputeYes': 'Recalculate', 'set.tests': 'run the checks', 'set.formula': 'scoring version {v}',

    'toast.done': '{name} checked', 'toast.mini': '{name}: kept it small', 'toast.undone': '{name} unchecked',
    'toast.taskDeleted': 'Task deleted', 'toast.saved': 'Saved', 'toast.autoTick': 'Time reached — {name} checked',
    'toast.toVault': 'Added to the Vault',

    'seed.gym': 'Work out', 'seed.gymMini': '15 minutes moving at home',
    'seed.read': 'Read', 'seed.readMini': 'Read 5 minutes, or one page',
    'seed.hsk': 'Study HSK', 'seed.hskMini': 'Review 5 old words',

    'import.invalid': 'This file isn’t an Ember backup.',
    'import.newer': 'This file comes from a newer version of Ember. Update Ember first.',
    'import.title': 'Import data', 'import.habits': '{n} habits', 'import.logs': '{n} check-ins',
    'import.tasks': '{n} tasks', 'import.sessions': '{n} focus sessions', 'import.range': 'From {range}',
    'import.modes': 'Merge: keep both, and where they overlap prefer the most recent edit. Replace all: wipe current data.',
    'import.merge': 'Merge', 'import.replace': 'Replace all',
    'import.replaceQ': 'Wipe all current data and replace it with this file?', 'import.done': 'Import finished',

    'break.line1': 'Your {name} streak stopped at {n} days.',
    'break.line2': 'Your total is still {total} days — that number never goes down.',
    'break.line3': 'Keep it up for the next three days and you’ll earn a shield.',
    'break.button': 'Continue',

    'break.why': 'You once wrote: “{why}”',

    'detail.tasks': 'Tasks done: {list}', 'detail.noTasks': 'No tasks were finished that day.',
    'detail.done': 'Done', 'detail.mini': 'Kept it small', 'detail.close': 'Close',

    'milestone.just': 'Just reached {n} days of {name}', 'milestone.view': 'See the card',
    'milestone.viewCard': 'See the keepsake', 'milestone.reached': 'Just reached {n} days',
    'milestone.next': '{n}-day mark · {name}', 'milestone.left': '{n} days to go',
    'ms.7': 'Seven marks', 'ms.21': 'Dog-eared page', 'ms.30': 'A full page', 'ms.66': 'A small lamp',
    'ms.100': 'Glowing ember', 'ms.365': 'A full year',

    'habits.names': 'Choose a habit to show its streak on the grid',
    'lock.cta': 'Close the day', 'lock.summary': 'Today: {h}/{e} habits · {m} min · {n} tasks',

    'focus.startTitle': 'Desk clock: focus without tying it to a task',
    'focus.tryTitle': 'Just sit for 2 minutes. After that it becomes a {n}-minute session.',
    'focus.customGo': 'Start with these minutes', 'focus.try2': 'Try 2 minutes', 'focus.remaining': 'left',
    'focus.pause': 'Pause', 'focus.resume': 'Resume',
    'focus.stopQ': 'Stop at minute {n}? Your focus minutes are still recorded.', 'focus.keepGoing': 'Keep going', 'focus.stopYes': 'Stop',
    'focus.capture': 'Type to jot down a thought', 'focus.captured': 'Saved to the Vault',

    'form.icon': 'Icon', 'form.iconNone': 'None',
    'form.why': 'Why are you starting this habit?', 'form.whyPh': 'one line for yourself, shown only if the streak breaks',
    'icon.dumbbell': 'Dumbbell', 'icon.shoe': 'Running shoe', 'icon.book': 'Open book', 'icon.brush': 'Brush',
    'icon.pen': 'Fountain pen', 'icon.headphones': 'Headphones', 'icon.mic': 'Microphone', 'icon.bowl': 'Rice bowl',
    'icon.tea': 'Cup of tea', 'icon.sprout': 'Sprout', 'icon.meditate': 'Meditation', 'icon.drop': 'Water drop',

    'review.notes': 'Notes', 'review.noNotes': 'No notes yet.',
    'today.habitsTitle': 'Habits',
    'legend.thread': 'red line: {name} streak',
    'legend.band': 'square shade: the whole day’s intensity',
    'habits.manage': '+ Manage',
    'habit.miniIs': 'small version = {def}',
    'focus.title': 'Focus',
    'milestone.days': '{n} days',
    'detail.notePh': 'One line for this day…',
    'set.fontSize': 'Text size',
    'set.fs.s': 'Small',
    'set.fs.m': 'Medium',
    'set.fs.l': 'Large',
    'set.density': 'Spacing',
    'set.density.compact': 'Compact',
    'set.density.airy': 'Airy',
    'set.sound': 'End-of-session chime',
    'set.on': 'On',
    'set.off': 'Off',
    'set.testChime': 'Play sample',
    'ms.3': 'First stroke',
    'ms.14': 'A new fold',
    'ms.180': 'Guarding the flame',
    'grid.allDay': 'All day',
    'grid.modes': 'Grid mode',
    'legend.less': 'Less',
    'legend.more': 'More',
    'legend.shields': 'Shields',
    'legend.done': 'Done',
    'legend.shield': 'Shield',
    'legend.progress': 'In progress',
    'legend.miss': 'Missed',
    'counter.progress': '{n}/{target} {unit}',
    'counter.plus': 'Add one',
    'counter.minus': 'Remove one',
    'detail.score': '{n} pts',
    'detail.habits': '{h}/{e} habits',
    'detail.focus': '{m} focus min',
    'detail.tasksN': '{n} tasks',
    'battery.ready': 'Ready',
    'battery.full': 'All done',
    'battery.count': '{done}/{total} tasks',
    'battery.aria': '{pct}% done · {done}/{total} tasks',
    'stamp.allDone': 'Kept',
    'stamp.peak': 'Peak',
    'sub.add': '+ Step',
    'sub.placeholder': 'Add a small step…',
    'sub.ready': 'Ready to close',
    'sub.toggle': 'Expand or collapse steps',
    'done.hide': 'Fold {n} done tasks',
    'done.show': 'Show {n} done tasks',
    'add.when': 'Due date',
    'add.today': 'Today',
    'add.tomorrow': 'Tomorrow',
    'add.pick': 'Pick a date',
    'toast.scheduled': 'Scheduled for {date} — in the Vault',
    'vault.scheduled': 'Scheduled · {n}',
    'vault.due': 'Due {date}',
    'vault.steps': '{n}/{total} steps',
    'form.countTarget': 'Daily target',
    'form.countUnit': 'Unit',
    'form.countUnitPh': 'words, pages, cups…',
    'note.saved': 'Saved',
    'focus.tooShort2': 'Under 2 minutes, so this one was not recorded.',
    'set.shortcuts': 'Keyboard shortcuts',
    'kbd.n': 'add a task',
    'kbd.f': 'start focus',
    'kbd.0': 'All-day grid',
    'kbd.15': 'switch to habit 1–5',
    'kbd.esc': 'unpin the day',
    'kbd.space': 'pause while focusing',
    'rv.span4': '4 months',
    'rv.span12': 'Full year',
    'rv.spanAria': 'Time span',
    'rv.prev': '‹ Earlier',
    'rv.next': 'Later ›',
    'rv.now': 'Now',
    'rv.summary': '{range} · {days} days present · {peaks} peak days · {hours} focus hours',
    'rv.habitDays': '{name}: {n} days',
    'rv.allMonths': 'All months',
    'rv.noteMonth': 'Filter notes by month',
    'shelf.empty': 'No milestones yet. The first one is 3 days.',
    'seed.hskUnit': 'words',

  },
};

// Kiểm tra lúc dev: hai bản phải cùng bộ khoá
{
  const vi = Object.keys(dict.vi), en = Object.keys(dict.en);
  const drift = [...vi.filter((k) => !(k in dict.en)), ...en.filter((k) => !(k in dict.vi))];
  if (drift.length) console.warn('[i18n] khoá lệch giữa vi và en:', drift);
}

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

/** Thiếu khoá ở ngôn ngữ hiện tại → lùi về tiếng Việt → lùi về chính khoá (dễ thấy để sửa). */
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
