# Mạch — Blueprint v2.1

Bản thiết kế hệ thống · Nov 30, 2026 · @Phú Lý

> **v2.1 đã chốt (30/11/2026):** hai điểm mở cuối cùng đã được trả lời — xem mục *Năm habit thật*. Không còn câu hỏi mở nào trước Chặng 0.

> v2 thêm Tasks, Pomodoro và đường dẫn tới V3 xây nhà — và đảo một số quyết định của v1 để làm được việc đó. Bản v1 vẫn giữ nguyên để đối chiếu.

## Bối cảnh đã chốt và những gì đảo so với v1

### Bốn câu hỏi mở của v1, đã trả lời

| Câu hỏi | Chốt | Hệ quả kiến trúc |
| --- | --- | --- |
| Nền tảng | **Web HTML, chưa làm app.** Dùng cá nhân | Không Capacitor, không React Native. Toàn bộ phần PWA/iOS của v1 hạ xuống "để sau" |
| Thiết bị chính | **Laptop cá nhân** | Mở được layout hai cột, phím tắt, Document PiP. Mobile thành ưu tiên hai |
| Ngôn ngữ UI | **Việt + Anh, có nút chuyển** | Cần lớp i18n **từ đầu** — nhét sau sẽ phải sờ vào từng dòng chữ |
| 3 habit đầu tiên | **Đã chốt (v2.1):** Đi tập · Đọc sách · HSK | Xem mục *Năm habit thật* |

**3 habit dogfood** (đã xác nhận ở v2.1): *Đi tập 4 buổi/tuần*, *Đọc sách mỗi tối*, *Học tiếng Trung HSK*.

Ba cái này **may mắn là phủ đủ cả ba loại lịch** mà engine cần: `timesPerWeek` (gym), `daily` dạng thời lượng (Kindle — nối trực tiếp vào Pomodoro), `daily` dạng định lượng (HSK — đếm số từ). Nếu đúng, đây là bộ test tự nhiên tốt nhất có thể.

### Các quyết định của v1 bị đảo

Một blueprint v2 trung thực phải nói rõ nó đã đạp đổ gì của chính mình.

| v1 nói | v2 nói | Vì sao |
| --- | --- | --- |
| "Điểm / XP / coin" nằm trong danh sách Không-bao-giờ | Habits **vẫn** không có điểm. Tasks + Focus **có** tích lũy tài nguyên | Crowding-out chỉ xảy ra khi có động lực nội tại để bị lấn át. Xem Luật Hai Nền Kinh Tế |
| Độ đậm ô = độ dài mạch | Độ đậm ô = **độ đỉnh của ngày**. Mạch do nét nối gánh | v1 mã hoá mạch bằng **hai** kênh (nét nối + độ đậm) — thừa. v2 giải phóng một kênh |
| Xuất JSON | Xuất **và nhập** JSON + nhắc sao lưu | **Lỗ hổng thật của v1.** Export mà không import là một nửa tính năng |
| Chỉ có ngày nghỉ định kỳ | Thêm **Tạm nghỉ dài** có ngày kết thúc | **Lỗ hổng thật.** Ốm 4 ngày vượt quá sức che của 2 phao |
| Lớp 3: phao kiếm được mỗi 10 ngày | Thêm nguồn thứ hai: **thưởng hồi phục** | v1 xác định "Khoảnh khắc Trở lại" là then chốt nhưng **không đưa ra cơ chế nào cho nó**. Thiếu sót |
| Một màn hình duy nhất | Một màn hình **chính** + ba màn phụ gọi theo ý định | Tasks và Focus không nhét vừa một màn. Nhưng phân tầng theo **ý định**, không theo loại dữ liệu |
| Vite + React + Zustand + Tailwind | **Không build step.** ES modules + CSS thuần | Xem phần hạ tầng cuối tài liệu |

### Cái không đổi

Bảy thứ này là linh hồn của Mạch và v2 không đụng vào:

- Mạch Mềm 4 lớp, và Lớp 0 **Tổng ngày không bao giờ giảm**
- Màn hình đứt mạch **tĩnh, không màu đỏ, một nút**
- Nguyên tắc trung thực: ân hạn không được vẽ ra bức tranh sai
- Giới hạn **5 habit**
- `logs` là sự thật, mọi thứ khác là dẫn xuất
- Ngày địa phương `YYYY-MM-DD`, mốc đổi ngày 4:00
- Thẩm mỹ **cuốn sổ nhật trình**, không phải dashboard

## 12 quyết định kiến trúc

Mỗi mục là một quyết định đã chốt, kèm lý do. Ba trong số này **bác bỏ đề xuất trong yêu cầu v2** — đánh dấu rõ.

### Nhóm 1 · Triết lý và tâm lý học

**Q1 · Hòa giải chống-gamification với xây nhà V3.** Ranh giới **không nằm ở "có coin hay không"** mà nằm ở **cái gì sinh ra tài nguyên**. Crowding-out chỉ xảy ra khi có sẵn động lực nội tại để bị lấn át. Đi gym có động lực nội tại; soạn giáo án và trả lời tin nhắn thì không. **Gắn thưởng ngoại lai vào việc vốn đã không có động lực nội tại thì không có gì để lấn át.** → Habits không bao giờ sinh vật liệu. Tasks + Focus thì có. Chi tiết ở Luật Hai Nền Kinh Tế.

**Q2 · Tránh bẫy Life OS.** Phân tầng theo **ý định của người dùng**, không theo loại dữ liệu. Tab *Habits / Tasks / Focus / Stats* là cách chia của lập trình viên, và nó bắt người dùng nhớ mình đang ở đâu. Bốn màn hình đúng là: **Hôm nay** (95% thời gian) · **Mạch** (nhìn lại) · **Kho** (sắp xếp) · **Cài đặt**. Trên laptop, hai cột giết luôn nhu cầu chuyển tab trong 95% kia.

### Nhóm 2 · Cộng hưởng và trực quan hoá

**Q3 · Định nghĩa Độ đỉnh.** **Độ đỉnh không được trộn vào Mạch.** Mạch đo **tính liên tục của bản sắc**; Độ đỉnh đo **cường độ sản lượng của một ngày**. Hai thứ độc lập → hai kênh thị giác độc lập. Ngày *quên 1 habit nhưng cày 8 task* hiển thị là **ô đậm, nét nối đứt**. Hai sự thật cùng tồn tại mà không mâu thuẫn — nhìn vào biết ngay "hôm đó làm nhiều, nhưng bỏ thói quen".

**Q4 · Chống lạm phát task.** Bốn chốt chặn, và **một đề xuất bị bác**:

1. **Trần task rất thấp** — tối đa 10 điểm từ task. Chia 1 việc thành 10 mảnh cũng chỉ ăn được điểm của 5.
2. **Phút focus là trụ cột** (\~55% tổng điểm). Không fake được phút mà không thật sự ngồi đó.
3. **Subtask không tính điểm.** Chỉ task cha tính → triệt tiêu động cơ chia nhỏ.
4. **BÁC ĐỀ XUẤT S/M/L.** Cho người dùng tự gán độ khó = cho người dùng tự chấm điểm mình, và thêm một quyết định phải ra mỗi lần tạo task. **Thời gian đã bỏ ra là thước đo độ khó trung thực nhất, và nó tự đo.**

**Q5 · Tách kênh thị giác.** Bốn kênh, mỗi kênh đúng một việc: **nét nối** = mạch · **độ đậm nền ô** = độ đỉnh · **ký hiệu trong ô** = bản tối giản hay đầy đủ · **viền** = trạng thái đặc biệt. Y6 không bị rối vì v2 **trả lại một kênh đang bị dùng thừa** ở v1.

**Q6 · Micro-reward cho Ngày Đỉnh.** Mực lan ra (ink bleed) \~600ms, một lần, khi vượt ngưỡng. Cộng một dòng chữ nhỏ **chỉ hiện khi đúng sự thật**. Và luật cứng: **Ngày Đỉnh không được là một mục tiêu hiển thị** — không có thanh "còn 12 điểm nữa". Nó là thứ **được phát hiện sau khi xảy ra**, không phải thứ được nhắm tới. Biến nó thành mục tiêu là biến nó thành cỗ máy cày.

### Nhóm 3 · Luồng UX

**Q7 · Rollover và Zeigarnik.** Tự chuyển sang hôm nay, **không màu đỏ, không nhãn quá hạn, không danh sách Quá hạn** — không tạo nơi cho rác tích tụ. Nhưng đếm `rolloverCount`, và ở lần thứ **7** hỏi đúng một câu, một lần: *"Việc này đã dời 7 lần. Làm hôm nay, hay bỏ?"* Đây là **thu hoạch sự thật**, không phải trừng phạt. Thêm: **trần hiển thị 5 task/ngày** — Zeigarnik có lợi với *một* việc dở, có hại với *hai mươi*.

**Q8 · Dừng Pomodoro giữa chừng.** **Ghi nhận đủ 18 phút.** Lý do không phải lòng tốt mà là chất lượng dữ liệu: nếu hủy trắng tay, người dùng sẽ để timer chạy sau khi đã rời bàn chỉ để không mất phiên. **Một hệ đo lường trừng phạt sự trung thực sẽ nhận lại dữ liệu bẩn.** Phiên < 5 phút không ghi (lọc nhiễu). Auto check-in: **tự động cho habit dạng thời lượng** (thời gian chính là định nghĩa hoàn thành), **chỉ đề nghị cho task** (hết 25 phút không có nghĩa là việc xong).

### Nhóm 4 · Kỹ thuật

**Q9 · Bẫy timer nền.** **Không bao giờ đếm bằng tick.** Lưu `startedAt` + các khoảng pause, tính thời gian từ `Date.now()` mỗi lần vẽ. `setInterval` chỉ để **vẽ lại UI**, không để đếm. **BÁC ĐỀ XUẤT Web Worker như giải pháp** — worker cũng bị throttle trên mobile khi tab ẩn. Timestamp mới là giải pháp; worker chỉ là trang trí.

**Q10 · Schema và hốc cắm V3.** Hốc cắm tốt nhất **không phải một trường dự phòng**, mà là nguyên tắc "log là sự thật" của v1: mọi tài nguyên V3 đều **tính lại được** từ `focusSessions` và `tasks`, nên không cần lưu trước gì cả. Chỉ thêm **đúng một bảng rỗng**: `ledger` (append-only). V3 không tới thì nó rỗng và vô hại.

**Q11 · Tách engine.** Bốn module thuần, **`streak` và `intensity` không được gọi nhau**. Đó chính là sự tách kênh ở Q3/Q5, phản chiếu xuống tầng code.

**Q12 · Scope.** Nguyên tắc phân tầng mới: **cái gì chạm vào engine hoặc schema thì làm sớm; cái gì chỉ là UI thì làm muộn.** Thêm một trường vào schema sau khi có 3 tháng dữ liệu là đau; thêm một nút đổi theme thì không. Chi tiết ở phần Scope.

## Luật Hai Nền Kinh Tế

Đây là quyết định triết lý trung tâm của v2. Mọi thứ khác trong tài liệu này đều suy ra từ nó.

### Vì sao crowding-out không áp dụng đều

Hiệu ứng crowding-out cần một điều kiện mà người ta hay quên: **phải có sẵn động lực nội tại để bị lấn át.**

Trả tiền cho trẻ vẽ tranh — chúng vốn thích vẽ — thì sau đó chúng vẽ ít đi. Nhưng trả tiền cho ai đó nhập liệu thì họ không "mất tình yêu với việc nhập liệu" — **vì vốn không có tình yêu nào ở đó để mất.**

Habits và Tasks nằm ở hai phía của ranh giới này:

|  | **Habits** | **Tasks + Focus** |
| --- | --- | --- |
| Bản chất | Ai t muốn trở thành | Việc t phải xong |
| Động lực nội tại | **Có** — đi gym vì muốn khỏe | **Gần như không** — soạn giáo án vì cần xong |
| Nếu thêm điểm | **Lấn át động lực thật** | Không có gì để lấn át |
| Sinh ra gì | Mạch · Tổng ngày · Thẻ kỷ niệm | Độ đỉnh · **Vật liệu (V3)** |
| Có coin không | **Không bao giờ** | Có, nhưng theo luật dưới |

### Ba luật giữ cho nền kinh tế thứ hai không trở thành cỗ máy cày

**Luật 1 · Không kết toán theo từng hành vi.** Không bao giờ hiện *"+5 gỗ"* sau mỗi task. Vật liệu được **kết toán theo tuần**, một lần, vào sáng thứ Hai.

Thưởng tức thì theo từng đơn vị hành vi chính là định nghĩa của operant conditioning — cày cuốc. Kết toán theo chu kỳ là cảm giác **thu hoạch**, khớp với triết lý "một thứ nhìn lại được" của thẻ kỷ niệm.

**Luật 2 · Ngôi nhà là hiện vật, không phải trò chơi.** Không quest, không daily login, không "xây nhanh hơn nếu làm thêm", không đếm ngược, không sự kiện giới hạn thời gian.

Ngôi nhà chỉ là nơi **thời gian tập trung của m hiện hình**. Gần với cây của Forest hơn là FarmVille — nhưng khác Forest ở chỗ **không giết cây khi m bỏ cuộc**. Mất mát không nằm trong từ vựng của Mạch.

**Luật 3 · Không có tỉ giá hiển thị liên tục.** Không có thanh "còn 40 điểm nữa để mua cái ghế". Nếu m luôn nhìn thấy khoảng cách tới món đồ tiếp theo, m sẽ tối ưu hóa cho nó — và đó chính là lúc tool năng suất biến thành game.

### Tiêu chí dừng cho toàn bộ nhánh V3

**Nếu có ngày m bắt gặp mình đang làm một task chỉ để lấy vật liệu, tính năng đó đã hỏng — tắt nó đi, đừng sửa.**

Đưa dòng này vào tài liệu như một điều khoản, không phải một lời nhắc. Một tính năng không có điều kiện tắt là một tính năng sẽ sống mãi dù nó đang phá sản phẩm.

&#91;embedded content: hai làn · ranh giới không ai băng qua\]

Hai làn chạy song song và không bao giờ đổ vào nhau. Chúng chỉ gặp nhau ở **một chỗ duy nhất** — trên lưới 35 ngày — và ở đó cũng qua **hai kênh thị giác tách biệt**, không trộn thành một con số.

## Độ đỉnh của ngày

### Công thức

Ba nguồn, mỗi nguồn có **trần riêng**. Trần là nơi chống gaming sống, không phải công thức.

| Nguồn | Cách tính | Trần | Trần nói gì |
| --- | --- | --- | --- |
| **Habit** | **Tỷ lệ** số habit hoàn thành trên số habit **ở diện chờ hôm nay**. done = 1, mini = 0,5 | 30 | Nền: ngày giữ được bản sắc đã có một phần ba đường |
| **Focus** | 1 điểm / 5 phút đã ghi nhận | **48** (= 240 phút) | 4 giờ deep work là một ngày xuất sắc. Hơn nữa **không được tính thêm** |
| **Task** | 2 điểm / task cha | **10** (= 5 task) | Task là **tín hiệu**, không phải thước đo |

```latex
\text{Điểm ngày} = 30 \cdot \frac{W}{E} + \min(F, 48) + \min(T, 10)
```

`E` = số habit ở diện chờ hôm nay · `W` = tổng trọng số đã làm (done = 1, mini = 0,5) · `F` = phút focus / 5 · `T` = số task cha × 2.

**Vì sao không hardcode 10 điểm/habit, trần 30** (đây là lỗi thật của bản v2 đầu tiên): với 2 habit thì kịch kim chỉ được 20 điểm; với 5 habit thì làm xong 3 cái đã đụng nóc, hai cái còn lại **không góp gì**. Tỷ lệ hoá làm công thức đúng với mọi số habit từ 1 đến 5.

**Ca tất cả habit đều nghỉ (`E = 0`):** `habitPoints = 0`, không có ngoại lệ nào. Độ đỉnh đo **sản lượng**, không đo đức hạnh — một ngày nghỉ trọn vẹn thật sự có sản lượng thấp, và **nói thế không phải là trừng phạt**, vì mạch vẫn đi xuyên qua nguyên vẹn ở kênh còn lại. Một ngày nghỉ có 4 giờ focus vẫn đạt bậc 3 bình thường.

Tổng tối đa **88**. Bốn bậc độ đậm:

| Bậc | Điểm | Tên | Màu nền ô (Y6) |
| --- | --- | --- | --- |
| 0 | 0 | Trống | `#E5DCCB` |
| 1 | 1–20 | Ngày có mặt | `#8DA9B5` |
| 2 | 21–45 | Ngày đủ | `#4D6D82` |
| 3 | 46+ | **Ngày Đỉnh** | `#22333F` |

**Những con số này là điểm khởi đầu, không phải chân lý.** Sau 21 ngày dogfood, nhìn phân bố thật của chính m và hiệu chỉnh. Nếu 80% số ngày rơi vào bậc 3 thì bậc 3 vô nghĩa; nếu không ngày nào đạt thì nó là một lời trêu ngươi.

### Vì sao không dùng chuẩn hóa theo percentile

Một lựa chọn hấp dẫn hơn: độ đậm = vị trí của ngày đó so với 30 ngày gần nhất. Tự thích nghi, không cần hằng số tùy tiện.

**Bác bỏ.** Vì nó làm **lịch sử bị viết lại**: một ô đã đậm tháng trước sẽ nhạt đi vì gần đây m làm nhiều hơn. Điều đó vi phạm trực tiếp nguyên tắc trung thực, và tệ hơn: nó **trừng phạt sự tiến bộ** — càng giỏi lên thì quá khứ càng trông tệ.

### Quy tắc đóng dấu — một ngoại lệ có chủ đích

Một ngày được **đóng dấu khi nó không còn thay đổi được nữa** — tức là **sau khi cửa sổ điền bù đóng lại**, không phải ngay lúc qua mốc 4:00.

```latex
\text{sealed}(d) \iff d < \text{today} - \text{BACKFILL\_DAYS}
```

**Đây là bản vá cho một mâu thuẫn thật trong bản v2 đầu tiên:** v1 cho điền bù 48 giờ, v2 lại đóng dấu ngay 4:00 sáng hôm sau. Chín giờ sáng nhớ ra tối qua quên tick đọc sách, điền bù xong thì ô hôm qua kẹt màu cũ — hoặc phải phá luật bất biến.

Cách vá quan trọng hơn con số: **mốc seal phải được suy ra từ hằng số `BACKFILL_DAYS`, không được viết thành một con số riêng.** Hai con số độc lập cho cùng một ràng buộc sẽ lệch nhau đúng vào lần m đổi một trong hai.

| Ngày | Trạng thái | `band` lấy ở đâu |
| --- | --- | --- |
| Hôm nay, `today-1`, `today-2` | **Mở** — còn điền bù được | Tính sống mỗi lần vẽ |
| `today-3` trở về trước | **Đã đóng dấu** | Đọc từ `dailySummary`, không tính lại |

Khi đóng dấu, lưu kèm `formulaVersion`.

Cần nói thẳng: đây là **ngoại lệ duy nhất** cho nguyên tắc "log là sự thật, mọi thứ là dẫn xuất" của v1. Đánh đổi:

- **Được:** đổi công thức sau 3 tháng không làm cả năm lưới đổi màu sau một đêm.
- **Mất:** hai ngày giống hệt nhau ở hai thời điểm có thể có bậc khác nhau.
- **Bù lại:** `formulaVersion` được lưu cùng, nên luôn truy ngược được, và có một nút *Tính lại toàn bộ lịch sử* trong Cài đặt nếu m thực sự muốn.

### Ba tình huống để kiểm tra công thức

| Ngày (5 habit, 4 ở diện chờ) | Điểm | Hiển thị |
| --- | --- | --- |
| 4/4 habit, 0 task, 0 focus | 30 | Bậc 2 · nét nối **liền** ở mọi habit |
| 4/4 habit, 5 task, 75 phút focus | 30 + 15 + 10 = 55 | Bậc 3 · nét nối **liền** — Ngày Đỉnh |
| 3/4 habit, 8 task, 4 giờ focus | 22,5 + 48 + 10 = 80,5 | Bậc 3 · ô đậm nhất lưới. Chọn 3 habit kia → nét **liền**; chọn habit bỏ → nét **đứt** |
| Toàn bộ là ngày nghỉ, 2 giờ focus, 3 task | 0 + 24 + 6 = 30 | Bậc 2 · nét nối **xuyên qua** — nghỉ mà vẫn có sản lượng |

Trường hợp thứ ba là lý do toàn bộ việc tách kênh đáng công. Một hệ trộn hai thứ vào một con số sẽ phải chọn: hoặc khen m, hoặc trách m. Hệ tách kênh **nói được cả hai cùng lúc**, và đó mới là sự thật.

## Hệ trực quan v2

### Bốn kênh, bốn việc

Quy tắc cứng: **mỗi kênh thị giác mã hoá đúng một biến. Không kênh nào gánh hai việc.**

| Kênh | Mã hoá | Giá trị |
| --- | --- | --- |
| **Nét nối giữa ô** | Tính liên tục của mạch | liền · đứt đoạn (vá) · xuyên qua (nghỉ) · **ngắt hẳn** (trượt) |
| **Độ đậm nền ô** | Độ đỉnh của ngày | 4 bậc, một tông duy nhất |
| **Ký hiệu trong ô** | Chất lượng habit | trống = bản đầy đủ · chấm nhỏ = bản tối giản |
| **Viền ô** | Trạng thái đặc biệt | viền accent = hôm nay · viền rỗng = ngày nghỉ · viền đứt = đang tạm nghỉ dài |

### Lưới hiển thị mạch của ai? — chốt dứt khoát

Bản v2 đầu tiên mơ hồ ở đây, và đây là mơ hồ nghiêm trọng: nó vừa nói *"2/3 habit → nét nối đứt"* (nghe như một lưới gộp chung), vừa nói *"con số ngày của habit tiêu điểm"* (nghe như theo từng habit).

Với 5 habit có lịch, ngày nghỉ và số phao khác hẳn nhau — gym 4 buổi/tuần so với đọc sách mỗi tối — **một đường nét nối gộp chung không thể đại diện trung thực cho cả năm cái.**

**Chốt:** một lưới duy nhất, nhưng hai kênh có **phạm vi khác nhau**:

| Kênh | Phạm vi | Đổi khi chuyển habit? |
| --- | --- | --- |
| **Nét nối** | **Một habit đang chọn** | **Có** — vẽ lại |
| **Độ đậm nền ô** | **Toàn ngày**, chung cho mọi habit | **Không** — đứng yên |

Điều này không phải thỏa hiệp mà là hệ quả tự nhiên của Q3: **mạch vốn thuộc về từng habit, độ đỉnh vốn thuộc về cả ngày.** Hai kênh có phạm vi khác nhau vì hai biến có phạm vi khác nhau.

Và nó cho một micro-interaction đẹp miễn phí: **chuyển habit thì chỉ sợi chỉ chạy lại, cánh đồng đứng yên.** \~240ms, nhìn một cái là hiểu ngay hai lớp thông tin là độc lập.

**Thanh chuyển habit:** một hàng pill nhỏ ngay trên lưới, tối đa 5 ô. Habit đang chọn cũng là habit của **con số hero**. Bỏ hẳn từ "habit tiêu điểm" — chỉ còn một khái niệm: **habit đang chọn**.

### Vì sao Y6 vẫn đủ, không cần thêm màu

v1 dùng độ đậm cho **độ dài mạch** — nhưng nét nối đã nói điều đó rồi. Một chuỗi dài **là** một đường liền dài, nhìn ra ngay không cần giải mã màu. Đó là một kênh bị dùng thừa.

v2 **lấy lại kênh đó** cho độ đỉnh. Tổng số kênh không tăng, nhưng lượng thông tin tăng. Đây không phải thỏa hiệp, đây là **sửa một lỗi thiết kế của v1**.

Hai ràng buộc kỹ thuật:

- **Không được thêm bậc thứ 5.** Bốn bậc độ đậm trong một tông là ngưỡng trên của khả năng phân biệt khi liếc mắt.
- **Chấm ký hiệu phải đổi màu theo nền.** Trên `#22333F` chấm phải là `#E5DCCB`, không phải mực.

### Thưởng hồi phục — mảnh còn thiếu của v1

v1 xác định đúng rằng **Khoảnh khắc Trở lại** là nơi 90% app mất người dùng — rồi không đưa ra cơ chế nào cho nó ngoài một màn hình tử tế. Đó là một lỗ hổng.

v2 vá bằng **Chặng Bắt Lại** (mượn từ mô hình *tiered streak + recovery bonus*):

- Ba ngày đầu sau khi đứt mạch được đánh dấu riêng trên lưới — một **nét mực mảnh chạy dưới ba ô**, không phải màu mới.
- Làm đủ **3/3** → nhận ngay **1 phao**.
- Không đủ thì không mất gì thêm. Chỉ là không được.

Vì sao đúng: ngay sau khi đứt mạch là lúc **goal-gradient yếu nhất** — đích tiếp theo (ngày 7) còn xa, và đó chính là lúc người ta bỏ. Một đích 3 ngày đặt ngay trước mũi lấp đúng khoảng trống đó.

### Phản hồi khi đạt Ngày Đỉnh

- Ô hôm nay **không nhảy** mà **mực lan ra** \~600ms, một quầng rất nhẹ tràn qua viền rồi rút lại. Một lần duy nhất, lúc vượt ngưỡng.
- Một dòng chữ nhỏ dưới lưới, **chỉ khi đúng sự thật**: *"Ngày đậm nhất trong 3 tuần."* Không đúng thì không hiện gì.
- Haptic kép rất nhẹ (mobile). Không âm thanh.
- **Không popup, không confetti, không huy hiệu.**

### Một mô hình trực quan hay nhiều?

Đề xuất cho mỗi habit một hiện vật riêng (tổ ong, mandala, thẻ bấm lỗ...) nghe hấp dẫn. **Bác bỏ ở màn hình chính**, vì hai lý do:

1. **Phá khả năng so sánh.** Không thể liếc một cái thấy cả tuần qua ra sao nếu mỗi habit một hình dạng.
2. **Phá sự gắn kết editorial** — thành đúng cái "gánh xiếc thị giác" m làm lo.

**Nhưng cho phép ở màn chi tiết habit.** Ở đó mỗi lần chỉ nhìn một habit → không có vấn đề so sánh, không có gánh xiếc. Và **Tổ ong không ngày tháng thật sự hợp hơn** cho habit kiểu *N lần/tuần* như gym, vì nó không tạo cảm giác thất bại ở những ô cách quãng.

Một mô hình chữ ký ở nhà, nhiều mô hình ở phòng trong. Đó là ranh giới đúng.

## Kiến trúc màn hình và luồng Tasks

### Bốn màn hình, chia theo ý định

| Màn | Câu hỏi nó trả lời | Tần suất |
| --- | --- | --- |
| **Hôm nay** | Giờ làm gì? | 95% |
| **Mạch** | T đã đi được tới đâu? | Vài lần/tuần |
| **Kho** | Việc nào còn nợ, sắp xếp lại thế nào? | Vài lần/tuần |
| **Cài đặt** | — | Hiếm |

Màn hình **Focus** không nằm trong danh sách này vì nó là một **trạng thái toàn màn**, không phải một nơi để đi tới.

### Laptop: hai cột, không tab

Đây là lợi thế lớn nhất của việc chốt laptop làm thiết bị chính. Ở ≥ 1024px, màn **Hôm nay** chia hai cột bất đối xứng — không 50/50, mà **58/42**, để cột trái giữ vai chính.

| Cột trái (58%) — *bản sắc* | Cột phải (42%) — *sản lượng* |
| --- | --- |
| Pill ngày | Task hôm nay (tối đa 5 dòng) |
| **Con số ngày** — hero, 96–140px | Ô nhập nhanh |
| Hàng check habit (≤ 5) | Nút **Bắt đầu tập trung** |
| Lưới-chuỗi 35 ngày | Phút focus hôm nay (nhỏ) |
| Ba con số: Mạch · Độ bền · Tổng |  |

Trên mobile, hai cột xếp thành một — **trái trước, phải sau**. Habit luôn nằm trên task. Không bao giờ ngược lại.

**Áp phép thử không-viền:** xóa hết viền đi, bố cục vẫn nói được rằng habit và task **là hai loại việc khác nhau** — vì chúng ở hai cột. Trên mobile, một đường kẻ mảnh thay cho khoảng cách ngang. Vị trí gánh ý nghĩa, không phải thẻ.

### Bác bỏ: chia khung giờ Sáng / Chiều / Tối

Habitify cần chia buổi vì họ cho phép 20 habit. **Mạch giới hạn 5 — năm dòng không gây ngộp, và ba tiêu đề nhóm trên năm dòng thì gây ngộp hơn chính năm dòng đó.**

Thay bằng thứ rẻ hơn và không thêm UI nào: **tự sắp xếp theo giờ thường làm.** Hệ học `checkedAtUtc` trung vị của mỗi habit; buổi sáng thì "Đọc Kindle" tự trôi xuống cuối. Không tiêu đề, không nhóm, không cấu hình.

Nếu sau 21 ngày dogfood vẫn thấy ngộp thì mới tính đến chia buổi.

### Luồng Task

**Tạo:** ô nhập một dòng, luôn hiện, Enter là xong. Không dialog, không trường bắt buộc. Ngày mặc định là hôm nay.

**Rollover qua mốc 4:00:**

| Quy tắc | Chi tiết |
| --- | --- |
| Tự chuyển sang hôm nay | Một bản ghi duy nhất, chỉ đổi `dueDate`. Không nhân bản |
| **Không màu đỏ, không nhãn "Quá hạn"** | Màu đỏ là nguồn lo âu số 1 của mọi task app |
| **Không có danh sách "Quá hạn"** | Không tạo nơi cho rác tích tụ. Chỉ có "Hôm nay" và "Kho" |
| **`daysPending` — tính ra, không lưu** | `daysBetween(originalDueDate, today)` trừ số ngày nằm trong một `pause` đang hiệu lực |
| Từ `daysPending ≥ 3` | Một **chấm mực mờ bên lề**. Trung thực, không la mắng |
| `daysPending ≥ 7` | Hỏi đúng một câu, một lần: *"Việc này đã nằm đó 7 ngày. Làm hôm nay, hay bỏ?"* Hai nút |
| Trần hiển thị **5 task/ngày** | Phần còn lại nằm trong Kho, sau một dòng *"còn N việc"* |

**Bỏ hẳn trường `rolloverCount`.** Câu hỏi "nhiều ngày không mở máy thì cộng +1 hay +3" là một câu hỏi hay, và câu trả lời đúng là **đừng đếm gì cả**.

Một bộ đếm lưu sẵn phụ thuộc vào việc app có được mở hay không — mà web thì không có server chạy ngầm lúc 4:00 sáng. Tính ra từ `originalDueDate` thì **đúng bất kể m mở app bao nhiêu lần**, và còn tự động tôn trọng Tạm nghỉ dài: đi du lịch 5 ngày thì task không già đi 5 ngày.

Lại là nguyên tắc cũ: **cái gì tính lại được thì đừng lưu.**

Trần 5 task quan trọng về mặt tâm lý: hiệu ứng Zeigarnik **có lợi** khi là một vòng mở, **có hại** khi là hai mươi vòng mở. Giới hạn số vòng mở là một quyết định thiết kế, không phải một hạn chế kỹ thuật.

**Liên kết task ↔ habit:** một task có thể gắn `linkedHabitId`. Hoàn thành task đó **không** tự tick habit — nhưng phiên focus chạy trên nó thì có (xem phần Pomodoro). Ranh giới này giữ cho Hai Nền Kinh Tế không rò rỉ vào nhau.

## Pomodoro

### Màn hình Focus

Toàn màn, nền `#F8F7F3` (hoặc giấy ngà nếu đang ở theme đó). Trên đó **chỉ có ba thứ**:

1. Tên việc — nhỏ, trên cùng, `#4D6D82`
2. **Con số thời gian** — rất lớn, tabular, `#22333F`
3. Một **vòng nét mực mỏng đầy dần lên** theo thời gian đã tập trung

Vòng **đầy dần**, không **rút cạn**. Khác biệt nhỏ nhưng đúng triết lý: Mạch là app về tích lũy, không phải về đếm ngược tới hết giờ. Progress bar hình chữ nhật bị loại — nó là nhựa, không phải mực.

Một nút duy nhất: **Dừng**. Tạm dừng là phím `Space`.

### Dừng giữa chừng ở phút 18

**Ghi nhận đủ 18 phút.** Đây không phải lòng tốt, đây là bảo vệ chất lượng dữ liệu.

Nếu hủy trắng tay, hành vi sẽ thích nghi theo cách tệ nhất: người dùng **để timer chạy sau khi đã rời bàn** chỉ để không mất phiên. Lúc đó chính cơ chế trừng phạt đã làm bẩn dữ liệu mà nó định bảo vệ. **Một hệ đo lường trừng phạt sự trung thực sẽ nhận lại dữ liệu bẩn.**

| Quy tắc | Giá trị |
| --- | --- |
| Ghi nhận phút thực | Luôn luôn |
| Ngưỡng tối thiểu | **5 phút** — dưới đó không ghi (lọc bấm nhầm) |
| Cờ `completed` | `true` nếu chạy hết `plannedMs`. Cả hai đều tính phút |
| Đếm riêng | "Số pomodoro trọn vẹn" là một con số khác, chỉ hiện ở Analytics |

### Auto check-in — phân biệt hai trường hợp

| Gắn vào | Hết giờ thì | Vì sao |
| --- | --- | --- |
| **Habit dạng thời lượng** (đọc 30 phút) | **Tự động tick** khi đạt ngưỡng đã khai | Thời gian **chính là** định nghĩa hoàn thành. Hỏi lại là thừa |
| **Task** | **Chỉ đề nghị**: *"Xong việc này?"* Có / Chưa | Hết 25 phút không có nghĩa là việc xong |
| **Không gắn gì** | Chỉ ghi phút vào `dailySummary` | Focus không cần lý do mới được tính |

### Bẫy timer chạy nền trên web

Đây là rủi ro kỹ thuật lớn nhất của v2, và nó có một giải pháp duy nhất đúng.

**Vấn đề:** Chrome throttle `setInterval` của tab ẩn xuống \~1 lần/phút, và siết chặt hơn sau 5 phút. Trên mobile tab có thể bị đóng băng hoàn toàn hoặc bị kết liễu.

**Giải pháp cốt lõi — không bao giờ đếm bằng tick:**

1. Lưu `startedAt` (epoch ms), `plannedMs`, và mảng `pauses: [{from, to}]`.
2. Thời gian hiển thị = **tính ra từ `Date.now()` mỗi lần vẽ**. `setInterval` chỉ là nhịp **vẽ lại UI**, không phải nguồn sự thật.
3. Interval bị throttle → con số vẫn đúng ngay khi tab hiện lại. Throttling trở thành vô hại.

**Các lớp bổ trợ:**

| Cơ chế | Dùng để | Lưu ý |
| --- | --- | --- |
| Ghi state vào IndexedDB khi bắt đầu | Khôi phục phiên sau khi đóng tab / sập trình duyệt | Mở lại → phát hiện đã hết giờ → *"Phiên kết thúc lúc 14:32, ghi 25 phút?"* |
| **Document PiP API** | Cửa sổ nổi góc màn hình | **Quan trọng hơn vẻ ngoài**: document trong PiP **không bị coi là hidden** → timer chạy bình thường. Chỉ Chrome/Edge desktop |
| Dynamic tab title | Liếc thấy giờ khi ở tab khác | Bị throttle nên cập nhật thưa. Chấp nhận được vì PiP đã gánh |
| Wake Lock API | Màn hình không tắt khi đang focus | Phải xin lại khi `visibilitychange` — quyền bị thu hồi khi tab ẩn |
| Notification API | Báo hết giờ | Cần quyền. Trên laptop Chrome thì ổn |

**Bác bỏ Web Worker như giải pháp.** Nhiều người tưởng worker tránh được throttling — không. Worker cũng bị siết khi tab background trên mobile. **Timestamp mới là giải pháp; worker chỉ làm tick đều hơn một chút trên desktop.** Không đáng độ phức tạp ở MVP.

### Âm thanh

Giữ luật "tắt tiếng mặc định" cho tick habit. **Nhưng Pomodoro được một ngoại lệ**: chuông hết giờ (chuông gỗ, chén trà) và white noise nền — **mặc định vẫn tắt**, bật trong Cài đặt.

Lưu ý kỹ thuật: Web Audio bị suspend khi tab ẩn trên một số trình duyệt. Đơn giản nhất là phát chuông khi app quay lại visible và phát hiện đã hết giờ, cộng Notification nếu có quyền.

## Data schema v2

### Bảng mới và bảng sửa

| Bảng | Trạng thái | Trường |
| --- | --- | --- |
| `habits` | **sửa** | thêm `kind`: 'binary' \| 'duration' \| 'counter', `targetValue?`, `targetUnit?`, `durationTargetMs?` |
| `logs` | **sửa** | thêm `value?` (cho counter/duration) |
| `tasks` | **mới** | id, title, notes?, `parentTaskId?`, `dueDate`, `originalDueDate`, `rolloverCount`, createdAt, completedAt?, `completedDate?`, sortOrder, `linkedHabitId?`, archivedAt? |
| `focusSessions` | **mới** | id, `date`, startedAtUtc, endedAtUtc, `focusedMs`, `plannedMs`, `completed`, targetType: 'task'\|'habit'\|'none', targetId?, `pauses[]` |
| `dailySummary` | **mới** | `date`, habitPoints, focusPoints, taskPoints, `totalScore`, `band`, **`formulaVersion`**, `sealedAt` |
| `pauses` | **mới** | id, `habitId?` (null = tất cả), fromDate, toDate, reason? |
| `ledger` | **mới, rỗng** | id, date, kind: 'earn'\|'spend', amount, reason, refType, refId |
| `settings` | **sửa** | thêm theme, paletteToken, density, fontScale, **`locale`**, firstDayOfWeek, pomodoroPresets, soundProfile, privacyBlur, `lastBackupAt` |

### Ba trường phải có trên MỌI bản ghi, ngay từ MVP

`id` (UUID v4 sinh ở client) · `updatedAt` (epoch ms) · `deletedAt?` (tombstone).

**Lý do không phải sync, mà là chi phí di trú.** Thêm ba trường này bây giờ tốn 10 phút. Thêm sau khi đã có 3 tháng dữ liệu thì mọi bản ghi cũ đều có `updatedAt` **bịa ra**, và sync đầu tiên sẽ merge sai.

Theo đúng nguyên tắc Q12: **cái gì chạm vào schema thì làm sớm.**

### Hồ sơ xung đột khi sync (chưa build, nhưng phải biết)

M đã hỏi đúng chỗ đau: `logs` có `[habitId+date]` nên gần như không xung đột, còn `tasks` thì tạo/sửa/xóa tự do.

| Bảng | Hồ sơ | Cách merge |
| --- | --- | --- |
| `logs` | 1 dòng / habit / ngày | Gần như không đụng. LWW theo `updatedAt` |
| `focusSessions` | **Append-only** — không bao giờ sửa sau khi kết thúc | **Xung đột bằng không.** Hợp nhất = nối hai tập |
| `tasks` | Tự do | UUID client → không đụng id. LWW theo `updatedAt`, tie-break bằng `deviceId`. **Không xóa cứng** — `deletedAt` |
| `dailySummary` | Dẫn xuất, có đóng dấu | **Không sync.** Mỗi thiết bị tự seal từ log đã sync |
| `ledger` | Append-only | Như `focusSessions` |

Mẫu chung: **bảng nào append-only thì bảng đó không có xung đột.** Thiết kế `focusSessions` và `ledger` theo kiểu đó không phải tình cờ.

### Hốc cắm cho V3 — câu trả lời ngắn

**Gần như không cần làm gì.**

Mọi tài nguyên V3 đều **tính lại được** từ `focusSessions` và `tasks` — đó là hệ quả trực tiếp của nguyên tắc "log là sự thật" đã có từ v1. **Không cần trường `materialYield` hay `effortPoints` dự phòng nào cả** — thêm chúng bây giờ là đoán trước một công thức chưa tồn tại, và gần như chắc chắn đoán sai.

Chỉ cần **đúng một bảng rỗng**, `ledger`, làm sổ cái append-only. V3 không tới → bảng rỗng, không tốn gì. V3 tới → mọi earn/spend cắm vào đó, và **phần earn có thể dựng lại toàn bộ lịch sử từ ngày đầu tiên** — m sẽ mở tính năng xây nhà với một kho vật liệu đã tích lũy sẵn từ nhiều tháng trước đó.

Đó là món quà thật của kiến trúc log-là-sự-thật, và nó đáng để giữ nguyên tắc đó nghiêm ngặt.

### Export / Import

v1 có export mà **quên import** — lỗ hổng thật, v2 vá:

- File: `{schemaVersion, exportedAt, habits, logs, tasks, focusSessions, pauses, ledger, settings}`. **Không xuất `dailySummary`** (dẫn xuất).
- Import có **hai chế độ**: *Thay toàn bộ* và *Hợp nhất* (theo `id`, LWW).
- Import luôn **xem trước**: số habit, số log, khoảng ngày — rồi mới xác nhận.

### Sao lưu không phiền — bỏ hẳn nhắc nhở

Phú nói rõ: **không muốn mỗi lần vào là bị đòi sao lưu.** Hợp lý — một app nhắc việc vặt mỗi sáng là một app bị bỏ. **Gạch bỏ "nhắc sao lưu sau 14 ngày" khỏi MVP.**

Nhưng rủi ro mất dữ liệu là thật. Thay nhắc nhở bằng **hai cơ chế im lặng**, cả hai đều chạy một lần rồi thôi:

| Cơ chế | Làm gì | M phải làm gì |
| --- | --- | --- |
| **`navigator.storage.persist()`** | Xin Chrome đánh dấu dữ liệu là bền vững, không thu hồi khi thiếu dung lượng | **Không gì** — gọi một lần lúc khởi động |
| **File System Access API** | M chọn **một lần duy nhất** một file trên máy (ví dụ `Mach/mach.json`). App giữ handle trong IndexedDB và **tự ghi đè âm thầm** sau mỗi thay đổi | **Chọn file một lần.** Từ đó không bao giờ phải bấm gì nữa |

Cơ chế thứ hai **đúng ý m muốn hơn cả export thủ công**: luôn có một file JSON thật nằm trên ổ cứng, luôn mới nhất, không cần internet, không cần tài khoản, và **không cần m nhớ gì**. Lỡ tay *Clear browsing data* thì mở app, Import file đó, xong.

File System Access API chỉ có trên **Chrome/Edge desktop** — đúng là môi trường của m. Trên trình duyệt không hỗ trợ thì lùi về nút *Tải bản sao* thủ công, không nhắc nhở.

**Nhắc sao lưu đẩy sang V1.5, và nếu làm thì chỉ là một chấm xám nhỏ ở Settings** — không modal, không banner, không chặn đường.

## Engine: bốn module thuần

| Module | Trách nhiệm | Biết gì | **Không biết gì** |
| --- | --- | --- | --- |
| `dates` | `dayKey()`, `expectedDates()`, mốc đổi ngày, pause | Lịch, ngày nghỉ, tạm nghỉ dài | Habit làm gì, task là gì |
| `streak` | `computeHabitStreak(habit, logs, pauses, today)` | Mạch, độ bền, phao, kỷ lục, Chặng Bắt Lại | **Không biết tasks, không biết focus** |
| `intensity` | `computeDailyIntensity(date, logs, tasks, sessions, formula)` | Điểm ngày, bậc đậm, các trần | **Không biết mạch, không biết độ bền** |
| `summary` | `sealDay(date, ...)` → `DailySummary` | Đóng dấu, `formulaVersion` | — |

**Luật cứng: `streak` và `intensity` không được import lẫn nhau.** Cả hai chỉ được import `dates`.

Đây không phải sạch sẽ hình thức. Đó chính là **sự tách kênh ở Q3 và Q5, phản chiếu xuống tầng code**. Ngày nào m thấy mình cần gọi `streak` từ trong `intensity`, đó là dấu hiệu thiết kế đang trượt về phía trộn hai thước đo — **dừng lại và đọc lại Q3**, đừng thêm import.

### Kiểm thử

Mỗi module một bảng tình huống riêng, viết **trước** khi viết code.

| Module | Ca bắt buộc |
| --- | --- |
| `dates` | 3:59 vs 4:01 · đổi múi giờ giữa chuyến bay · tạm nghỉ dài chồng lên ngày nghỉ định kỳ |
| `streak` | Trượt đúng ngày nghỉ · trượt 2 ngày với 1 phao · điền bù nối lại hai mạch · Chặng Bắt Lại đủ 3/3 · habit đã lưu trữ |
| `intensity` | Chạm trần focus (5 giờ → vẫn 48) · 10 subtask (→ 0 điểm) · ngày quên habit nhưng đủ focus · phiên 4 phút (→ không ghi) |
| `summary` | Seal hai lần cùng ngày → bất biến · đổi `formulaVersion` → ngày cũ không đổi |

Ba ca in đậm nhất: **chạm trần**, **10 subtask**, **đổi formulaVersion**. Đó là ba chỗ toàn bộ thiết kế v2 sẽ sống hoặc chết.

## Scope bốn tầng

### Nguyên tắc phân tầng

**Cái gì chạm vào engine hoặc schema thì làm sớm. Cái gì chỉ là UI thì làm muộn.**

Thêm một trường vào schema sau khi có 3 tháng dữ liệu là đau — phải viết migration, và dữ liệu cũ không có giá trị thật cho trường đó. Thêm một nút đổi theme thì không đau bao giờ.

Nguyên tắc này **thay cho** cách chia "must-have / nice-to-have", vì "nice-to-have" là một phán xét cảm tính còn "chạm vào schema" là một sự thật kiểm tra được.

### MVP — chạm engine hoặc không thể thiếu

Chín thứ của v1, cộng **7 thứ**:

| # | Tính năng | Vì sao ở MVP |
| --- | --- | --- |
| 10 | **Tasks tối giản** — tạo 1 dòng, tick, rollover. Không subtask, không list, không due date tương lai | Bảng mới → chạm schema |
| 11 | **Pomodoro timestamp-based** | Bảng mới → chạm schema |
| 12 | **Độ đỉnh + 4 bậc đậm** (công thức tỷ lệ) | Chạm engine và `dailySummary` |
| 13 | **Tạm nghỉ dài** (Pause) | Chạm `expectedDates()` |
| 14 | **Import JSON** (hai chế độ, có xem trước) | Lỗ hổng v1 |
| 15 | **Chuyển ngôn ngữ VI/EN** | i18n nhét sau = sờ vào từng dòng chữ |
| 16 | **Dynamic tab title khi chạy Pomodoro** | 5 dòng code |
| 17 | **Thanh chuyển habit trên lưới** | **Bắt buộc** — lưới giờ vẽ nét nối theo từng habit, không có nút chuyển thì 4 habit kia vô hình |
| 18 | **Service worker + cài PWA** | **Bắt buộc** — không có thì không phải bản offline |
| 19 | **Tự sao lưu âm thầm** (File System Access) + `storage.persist()` | **Bắt buộc** — thay cho nhắc sao lưu đã bị gạch. Là toàn bộ lưới an toàn dữ liệu |
| 20 | **BroadcastChannel + `ownerTabId`** | **Bắt buộc** — \~25 dòng, và lỗi hai tab rất khó lần ra về sau |
| 21 | **Chế độ Sáng / Tối** | **Kéo từ V1.5** — lý do bên dưới |
| 22 | **Habit dạng thời lượng + auto-tick từ Pomodoro** | **Kéo từ V1.5** — lý do bên dưới |

**Nửa chạm schema, UI để sau:** habit **định lượng** và **thời lượng** — đưa `kind`, `value`, `targetValue` vào schema **ngay**, nhưng MVP chỉ render kiểu binary. Thêm UI sau không cần migration.

**Thành thật về việc scope vừa phình:** MVP đi từ **16 lên 22**. Bốn cái (17–20) là hệ quả bắt buộc của chính các bản vá ở trên — không thêm thì tài liệu tự mâu thuẫn. Hai cái (21–22) là lựa chọn, và đây là lý do:

**Sáng/Tối — lý do không phải "nó rẻ".** Nó rẻ thật (mọi màu đã là CSS variable, thêm dark chỉ là một khối `[data-theme=dark]`), nhưng rẻ không phải lý do để đưa vào MVP. Lý do thật: **m đọc sách và check-in lúc 11 giớ đêm.** Một màn hình trắng chói lúc đó là ma sát thật, và **nó sẽ làm bẩn chính kết quả dogfood** — m bỏ tick vì chói mắt, rồi sổ ma sát ghi nhầm thành "app không đủ hấp dẫn". Chế độ **Giấy** (texture vân giấy) vẫn ở V1.5 — nó là thẩm mỹ, không phải ma sát.

**Habit thời lượng — lý do là phải thử giả thuyết, không phải tiện tay.** Ba trong năm habit của m (đọc sách, phiên dịch báo, IELTS) tự nhiên là dạng thời lượng. Quan trọng hơn: **auto-tick là điểm duy nhất trong cả sản phẩm mà Làn 2 chạm vào Làn 1.** Nếu Luật Hai Nền Kinh Tế có chỗ nứt, nó nứt ở đây — và phải phát hiện trong 21 ngày dogfood, không phải sau đó. Habit **định lượng** (HSK đếm từ) vẫn ở V1.5: nó cần UI +1 riêng và không thử giả thuyết nào cả.

### V1.5 — chọn từ sổ ma sát sau 21 ngày

Toàn bộ phần này là **UI thuần**, nên thêm lúc nào cũng được. **Không làm cái nào trước khi dogfood xong.**

Document PiP · phím tắt (`N` `Space` `Enter` `Cmd+K`) · chế độ **Giấy** + palette switcher · **habit định lượng** (HSK đếm từ) · subtask + due date tương lai · export PNG thẻ kỷ niệm · tìm kiếm · kéo thả + archive · privacy blur · âm thanh Pomodoro · compact/cozy + cỡ chữ · đầu tuần T2/CN · empty state + demo data · mô hình trực quan thay thế ở màn chi tiết habit · chấm nhắc sao lưu (nếu vẫn muốn)

### V2 — sau khi V1.5 ổn

Analytics 3 chỉ số (+ giờ focus theo thứ) · Mùa · habit stacking · sync nhiều thiết bị · poster tổng kết năm

### V3 — cozy builder

Đọc từ `ledger`. Chỉ bắt đầu khi **cả ba điều kiện** đều đúng:

1. Đã dùng Mạch liên tục **≥ 3 tháng**
2. Ba Luật Hai Nền Kinh Tế vẫn đứng vững trong thực tế
3. M thật sự **muốn** nó, chứ không phải thấy thú vị khi đọc tài liệu này

### Phản biện cuối về phạm vi — đọc kỹ

Ba file yêu cầu v2 cộng lại là khoảng **40 tính năng mới** chồng lên một MVP mà v1 chốt ở 9 thứ.

Rủi ro số 1 đã ghi trong v1 là *"xây tracker thay vì làm habit"*. **Ba file đó chính là hiện thân của rủi ro đó** — không phải vì ý tưởng tệ (phần lớn tốt, và hai cái vá đúng lỗ hổng thật của v1), mà vì **thời điểm**: chúng được nghĩ ra khi chưa có một dòng code nào và chưa có một ngày dữ liệu thật nào.

Một tính năng nghĩ ra trước khi dùng là một **giả thuyết**. Một tính năng nghĩ ra sau 21 ngày dùng là một **phát hiện**. Sổ ma sát tồn tại để biến loại thứ nhất thành loại thứ hai.

**MVP v2 là 16 thứ. Danh sách V1.5 có 14 thứ và chúng sẽ phải đợi.** Nếu chuỗi này bị phá, cái chết không phải là một app tệ — mà là **một app không bao giờ được dùng**.

## Hạ tầng web và roadmap v2

### Bẫy lớn nhất của "dùng dưới dạng HTML"

**Đừng mở bằng double-click vào file.** Mở qua `file://` thì Chrome coi origin là **opaque**, và IndexedDB bị chặn — app sẽ chạy nhưng **không lưu được gì**, hoặc lưu rồi mất.

Ba cách đúng, theo thứ tự ưu tiên:

| Cách | Chạy offline? | Dữ liệu ở đâu | Ma sát mỗi lần dùng |
| --- | --- | --- | --- |
| Mở file bằng double-click (`file://`) | — | **Không lưu được** | — |
| `npx serve` rồi mở localhost | Có | Trên máy | Phải mở terminal mỗi lần |
| **GitHub Pages + service worker, cài thành PWA** | **Có, sau lần đầu** | **Trên máy** | **Không** — một icon trên desktop |

### Làm rõ một hiểu lầm quan trọng

"Có URL trên mạng" **không có nghĩa là dữ liệu lên mạng**. GitHub Pages chỉ là nơi **tải về mấy file HTML/JS**. Toàn bộ habit, log, task, phiên focus nằm trong IndexedDB **trên ổ cứng máy m**, không có server nào nhận được gì — vì không có server nào cả.

Với service worker, sau lần tải đầu tiên app **mở được khi rớt mạng hoàn toàn** — ở quán cà phê wifi chập chờn, trên máy bay, bất cứ đâu. Cài thành PWA thì nó là một icon riêng, không còn thanh địa chỉ, nhìn như app thật.

M chỉ cần internet **đúng hai lúc**: lần đầu mở, và lúc m đẩy bản cập nhật mới lên.

**Thêm một lý do kỹ thuật bắt buộc:** Wake Lock, Notification, Document PiP và **File System Access** đều yêu cầu **secure context** (HTTPS hoặc localhost). Trên `file://` thì m mất sạch — **kể cả cơ chế tự sao lưu âm thầm ở trên.**

### Offline tuyệt đối: không một request ra ngoài

Vì m muốn chạy offline thật, luật là **không CDN, không một thứ gì tải từ bên ngoài**:

| Thứ | Thay vì | Làm |
| --- | --- | --- |
| Dexie | ESM CDN | Tải `dexie.mjs` bỏ vào `/vendor/` trong repo |
| **Lexend** | Google Fonts | Tải file `.woff2` bỏ vào `/vendor/fonts/` + `@font-face` |
| Icon | Thư viện icon | Vẽ thẳng bằng SVG inline |

Lexend qua Google Fonts là cái dễ bị bỏ sót nhất: rớt mạng thì app vẫn chạy nhưng **đổi sang font hệ thống**, và một app editorial mất font thì mất gần hết tính cách. Vendor nó.

`vendor/` cũng giải quyết một rủi ro dài hạn: **CDN có thể đổi version hoặc biến mất**, và một app cá nhân dùng nhiều năm thì không nên phụ thuộc vào một URL của người khác.

### Stack — đảo so với v1: không build step

v1 đề xuất Vite + React + Zustand + Tailwind. Với một web cá nhân, **đó là thừa**, và toolchain là thứ sẽ làm m kẹt vào một buổi tối nào đó.

| Lớp | v2 chọn |
| --- | --- |
| Cấu trúc | **Nhiều file ES modules**, không bundler. `index.html` + `app.js` + `engine/*.js` + `style.css` |
| UI | Vanilla JS + template literals, hoặc Preact qua ESM CDN nếu thấy cần |
| CSS | **CSS thuần + custom properties.** Đổi palette = đổi 6 biến. Không Tailwind |
| DB | **Dexie qua ESM CDN** |
| i18n | Một object `{vi: {...}, en: {...}}`, hàm `t(key)`. Không thư viện |

**Vì sao không một file HTML duy nhất:** với ngần này tính năng nó sẽ phình qua 5000 dòng, và **AI sửa một file 5000 dòng sẽ bắt đầu làm hỏng những chỗ nó không đụng tới**. Tách `engine/` ra riêng còn bắt buộc vì đó là phần duy nhất cần test.

### Hai tab cùng một app

Trên laptop rất dễ lỡ mở tab thứ hai của cùng một link. Nếu không xử lý, hai tab sẽ **ghi đè trạng thái phiên focus của nhau** — rủi ro thật, và lỗi loại này rất khó lần ra về sau.

Giải pháp, khoảng 25 dòng:

- **`BroadcastChannel('mach')`** — mọi thay đổi (tick habit, xong task, bắt đầu/dừng phiên) phát một message; tab kia nghe và vẽ lại. Hai tab luôn khớp nhau.
- **`ownerTabId` trên phiên focus đang chạy** — **chỉ tab chủ được ghi**. Tab kia vẫn **hiển thị đúng đồng hồ** (vì thời gian tính từ timestamp, ai cũng tính ra được) nhưng ở chế độ chỉ đọc, kèm một dòng *"đang chạy ở tab khác"*.

Đây là một món quà nữa của timer timestamp-based: **không cần bầu tab chủ, không cần đồng bộ từng giây.** Chỉ cần chốt ai được ghi.

### Roadmap v2 — tám chặng

| Chặng | Việc | Ước lượng | Điều kiện hoàn thành |
| --- | --- | --- | --- |
| **0 · Chốt** | Chốt 3 habit cho dogfood. Dựng repo + GitHub Pages + `vendor/` (Dexie, Lexend) | 1 buổi | Mở URL trên laptop thấy "Hello" **bằng font Lexend khi đã tắt wifi** |
| **1 · Prototype tĩnh** | Dữ liệu giả. Màn Hôm nay hai cột + lưới-chuỗi 4 bậc + thanh chuyển habit + 1 thẻ mốc. Cả Sáng và Tối | 4–5 buổi | Chuyển habit → **chỉ sợi chỉ chạy lại, nền ô đứng yên** |
| **2 · Engine không UI** | 4 module + 4 bảng test. Không dòng UI nào | 3–4 buổi | Toàn bộ ca biên pass, gồm ca `E = 0` và ca seal/backfill |
| **3 · Nối dây** | Dexie, habit, đánh dấu, undo, lưới thật, export + import | 4–5 buổi | Dùng được ngay tối hôm đó |
| **4 · Tasks + Pomodoro** | Tasks, rollover, timer timestamp-based, tab title, BroadcastChannel | 5–6 buổi | Chạy 1 phiên, mở tab 2, đóng tab 1 → **phút không mất, không ghi đè** |
| **5 · Offline + an toàn + i18n** | Service worker, cài PWA, `storage.persist()`, tự sao lưu FSA, VI/EN, Tạm nghỉ dài, habit thời lượng | 4–5 buổi | **Rút wifi, mở app, tick, tắt máy, mở lại → dữ liệu còn nguyên và file JSON trên ổ cứng đã tự cập nhật** |
| **6 · Dogfood 21 ngày** | Dùng thật với 3 habit. **Đóng băng tính năng** | 21 ngày | Có sổ ma sát + dữ liệu để hiệu chỉnh ngưỡng độ đỉnh |
| **7 · Mở rộng + V1.5** | Thêm 2 habit còn lại. Chọn từ sổ ma sát, mỗi lần một thứ | mở | — |

Tổng tới chặng 5: khoảng **21–26 buổi tối** — tăng từ ước lượng 17–21 của bản trước. Đó là cái giá thật của sáu tính năng vừa thêm, và nó xứng đáng được nói thẳng thay vì giấu trong một bảng.

### Rủi ro v2

| Rủi ro | Mức | Cách chặn |
| --- | --- | --- |
| **Mất dữ liệu do Clear browsing data** | **Cao** — cao hơn hẳn app native | Import + nhắc sao lưu ở MVP. Sau này: tự xuất vào Downloads mỗi tuần |
| Xây tracker thay vì làm habit | **Cao** — tăng so với v1 | 16 thứ MVP. Đóng băng ở chặng 6. Tiêu chí dừng bên dưới |
| Ngưỡng độ đỉnh đặt sai | Trung bình | `formulaVersion` + nút tính lại. Hiệu chỉnh sau chặng 6 |
| Tasks nuốt mất Habits | Trung bình | Hai cột, habit luôn trên. Trần 5 task |
| Timer sai phút | Thấp nếu làm đúng | Timestamp-based. Test chặng 4 là bắt buộc |

### Ba tiêu chí dừng

1. Hết chặng 6 mà dùng **dưới 15/21 ngày** → sản phẩm sai. **Thiết kế lại, không thêm tính năng.**
2. Bắt gặp mình làm task chỉ để lấy vật liệu → **tắt nhánh V3.**
3. Bắt gặp mình mở app để **ngắm lưới** thay vì để đánh dấu → lưới đã chiếm mất chỗ của hành vi. Thu nhỏ nó lại.

### Năm habit thật — đã chốt

| Habit | Loại | Lịch đề xuất | Vào dogfood? |
| --- | --- | --- | --- |
| **Đi tập** | binary | `timesPerWeek` 4 | **Có** |
| **Đọc sách** | thời lượng \~25 phút | `daily` | **Có** |
| **HSK** | binary ở MVP → định lượng ở V1.5 | `daily` | **Có** |
| **Phiên dịch báo** | thời lượng \~15 phút | `weekdays` | Chặng 7 |
| **IELTS writing & speaking** | thời lượng | `timesPerWeek` 3 | Chặng 7 |

**Khuyến nghị: dogfood với 3, không phải 5.** Hai lý do, và lý do thứ hai mới là lý do thật:

1. **Ba cái này phủ đủ ba nhánh lịch của engine** — `timesPerWeek`, `daily` + thời lượng, `daily` + binary. Thêm habit thứ tư không test thêm nhánh nào.
2. **Năm habit lấp kín trần ngay ngày đầu, không chừa chỗ nào.** Và nếu năm habit một lúc làm m trượt liên tục trong 21 ngày dogfood, sổ ma sát sẽ ghi nhầm thành *"app có vấn đề"* trong khi thực ra là **phạm vi theo dõi quá rộng**. Dogfood là để kiểm tra sản phẩm, không phải kiểm tra ý chí của m.

Hai điểm mở — **đã chốt ở v2.1**:

- **"Đọc sách"**: chỉ bị gõ lặp. **Một habit duy nhất.**
- **"IELTS Writing & Speaking"**: giữ gộp làm một habit (không vượt trần 5), định nghĩa chặt để không tự dễ dãi — **bản đầy đủ = cả 2 kỹ năng, mỗi kỹ năng ≥ 20 phút**; **bản tối giản = 1 trong 2 kỹ năng, ≥ 20 phút**.

## Bản vá v2.1 — tám sửa đổi

Tất cả đã được vá thẳng vào các phần trên, không phải ghi chú rời.

| # | Sửa | Thay cho |
| --- | --- | --- |
| 1 | **Seal khi `d < today − BACKFILL_DAYS`**, và mốc seal **suy ra từ** hằng số điền bù | Seal ngay 4:00 — mâu thuẫn với cửa sổ điền bù 48h |
| 2 | **Nét nối = habit đang chọn, nền ô = toàn ngày**, có thanh chuyển habit | Mơ hồ giữa lưới gộp và lưới theo habit |
| 3 | **Điểm habit tính theo tỷ lệ** `30 · W/E`; `E = 0` → 0 điểm, không ngoại lệ | Hardcode 10đ/habit trần 30 — sai với 2 habit và với 5 habit |
| 4 | **Vendor `dexie.mjs` và cả font Lexend** vào `/vendor/` | ESM CDN — hỏng khi rớt mạng |
| 5 | **`BroadcastChannel` + `ownerTabId`** cho phiên focus | Không có gì — hai tab ghi đè nhau |
| 6 | **Bỏ `rolloverCount`, tính `daysPending` từ `originalDueDate`** trừ ngày pause | Bộ đếm lưu sẵn — sai khi nhiều ngày không mở app |
| 7 | **Bỏ nhắc sao lưu. Thay bằng `storage.persist()` + tự ghi file qua File System Access** | Nhắc sau 14 ngày — phiền, và m đã nói không muốn |
| 8 | **Service worker + PWA**, kèm làm rõ URL ≠ dữ liệu trên mạng | Chỉ nói "GitHub Pages" mà không nói cách chạy offline |

Sáu trong tám cái này là **lỗi thật trong bản v2**, không phải tính năng thêm. Bản v2 đã quyết định đúng ở tầng triết lý nhưng **chưa kiểm tra chéo các hằng số với nhau** — đó là bài học đáng ghi lại: *mỗi khi hai chỗ trong tài liệu nói về cùng một ràng buộc, một trong hai phải suy ra từ cái kia.*

## Checklist Chặng 0

Một buổi tối. Không viết logic nào — chỉ dựng nền và chốt hằng số.

- [ ] Tạo repo `mach`, bật GitHub Pages trên nhánh `main`
- [ ] Tải `dexie.mjs` vào `/vendor/`
- [ ] Tải Lexend `.woff2` vào `/vendor/fonts/`, khai `@font-face` trỏ vào file đó
- [ ] `index.html` tối thiểu + `style.css` với 6 biến màu Y6 và một khối `[data-theme="dark"]`
- [ ] `constants.js`: `BACKFILL_DAYS = 2`, `HABIT_MAX = 30`, `FOCUS_CAP = 48`, `TASK_CAP = 10`, `BANDS = [0, 20, 45]`, `FORMULA_VERSION = 1`, `MAX_HABITS = 5`, `DAY_BOUNDARY_HOUR = 4`
- [ ] Tạo `engine/` với bốn file rỗng: `dates.js` `streak.js` `intensity.js` `summary.js`
- [ ] `i18n.js` với `{ vi: {}, en: {} }` và hàm `t(key)` — dùng ngay từ chữ đầu tiên viết ra màn hình
- [ ] Ghi vào `README.md`: 3 habit dogfood + lịch của từng cái + định nghĩa bản tối giản
- [ ] *(v2.1, kéo sớm từ Chặng 5)* `manifest.json` + `sw.js` tối giản để cài PWA và nghiệm thu offline ngay
- [ ] **Nghiệm thu:** tắt wifi → mở URL → thấy "Hello" **bằng font Lexend** → đổi được Sáng/Tối

Nếu bước nghiệm thu fail vì font về font hệ thống, `@font-face` chưa đúng — **sửa ngay ở Chặng 0**, đừng để sang chặng sau. Đó cũng là phép thử offline rẻ nhất m có.
