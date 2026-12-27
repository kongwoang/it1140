# Tin học đại cương – IT1140

Website ôn tập miễn phí cho môn Tin học đại cương (IT1140): [it1140.hoangpc.io.vn](https://it1140.hoangpc.io.vn). Trang tĩnh, không có máy chủ ứng dụng, không cần đăng nhập, dùng được khi mất mạng sau lần mở đầu tiên.

| Khu vực | Người học làm gì |
| --- | --- |
| Trang chủ | Chọn cách học, xem tiến độ 12 chương, học tiếp câu đang dở |
| Trắc nghiệm | 2.096 câu, xem giải thích ngay; lọc theo chương, độ khó, trạng thái; ôn lại câu sai |
| Thi thử | Đề trộn theo tỷ lệ các chương, có đồng hồ, chấm điểm và xem lại từng câu |
| Python | 153 bài, viết và chấm mã ngay trên trình duyệt |
| Slide | Mở hoặc tải PDF bài giảng của 12 chương |

## Cấu trúc

```text
index.html                     Toàn bộ giao diện, các khu vực trong một trang
assets/css/app.css             Kiểu dáng, nền sáng và nền tối
assets/js/
├── quiz-core.js               Chấm điểm, tiến độ, lọc câu, tạo đề (không đụng tới giao diện)
├── question-content.js        Hiển thị chữ và mã trong đề
├── question-view.js           Hiển thị một câu hỏi, dùng chung cho Luyện và Thi thử
├── app.js                     Tải dữ liệu, chuyển khu vực, lưu tiến độ, sao lưu, bản mới
├── home.js, quiz-app.js, exam-app.js
└── python-*.js                Khu vực Python, chỉ tải khi người học mở
data/                          Câu hỏi, bài Python và quy ước dữ liệu
slides/                        PDF bài giảng, chuong-1.pdf đến chuong-12.pdf
sw.js                          Lưu trang để dùng khi mất mạng
scripts/                       Dựng website và kiểm thử
commerce/                      Bản thương mại đã dừng, giữ để tham khảo
```

## Chạy thử trên máy

```sh
node scripts/build-static-site.mjs      # dựng website vào _site/
python3 -m http.server 8000 -d _site    # mở http://localhost:8000
```

Khi sửa giao diện có thể phục vụ thẳng thư mục gốc (`python3 -m http.server 8000`), không cần dựng lại. Bản chưa dựng không bật chế độ dùng khi mất mạng nên không bị giữ bản cũ.

**Không cần sửa số phiên bản bằng tay.** Bước dựng gắn mã băm nội dung vào địa chỉ của từng tệp và danh sách trong `sw.js`. Tệp nào đổi thì trình duyệt chỉ tải lại tệp đó. Người đang mở trang sẽ thấy thông báo "Trang có bản mới" và tự chọn lúc tải lại.

## Kiểm thử

```sh
node scripts/validate-data.mjs
node scripts/test-quiz.mjs
node --test scripts/test-python-ide.mjs scripts/test-python-practice.mjs
python -m pip install numpy==2.2.6
python scripts/test-python-quiz.py
python scripts/test-question-calculations.py
node scripts/test-python-lab.mjs
node scripts/build-static-site.mjs
npm install --no-save playwright-core@1.63.0 && node scripts/test-site.mjs
```

Các lệnh này cũng chạy trước mỗi lần phát hành. Lệnh cuối mở website đã dựng bằng Chrome và làm như một người học: luyện một chương, ôn câu sai, thi thử, tắt mạng, chọn bài Python, mở trang slide.

Python 3.10+ cần cho các ví dụ `match/case` (GitHub dùng 3.12). **776 đoạn mã** trong `scripts/fixtures/python-quiz-cases.json` chạy đúng mã hiển thị trong câu hỏi và so với đáp án; **171 phép tính** kiểm chứng riêng nằm trong `scripts/fixtures/question-bank-calculations.json`. Khi sửa câu đọc mã, sửa cả tệp tương ứng. Không đưa mã từ nguồn không tin cậy vào bộ kiểm thử.

## Câu hỏi và bài Python

Ngân hàng có **2.096 câu**, trong đó **96 câu chọn nhiều đáp án**. Số câu của 12 chương lần lượt là **208, 208, 248, 218, 118, 158, 158, 158, 158, 208, 128, 128**. Độ khó gồm ba mức Dễ, Vừa, Khó (`difficulty` 1, 2, 3).

- Mỗi bộ câu hỏi có `chapters`, `sources`, `topics` và `questions`. Nguồn và nhóm kiến thức chỉ dùng để biên tập, không hiện trên trang.
- [PROMPT_TAO_CAU_HOI.md](./PROMPT_TAO_CAU_HOI.md) là mẫu yêu cầu để một mô hình ngôn ngữ tạo câu hỏi đúng định dạng JSON.
- [QUESTION_BANK_REVIEW.md](./data/QUESTION_BANK_REVIEW.md) ghi ma trận và đợt rà soát hiện tại. Các tệp `data/CHUONG_*_REVIEW.md` giữ lịch sử đối chiếu của bộ 1.140 câu trước khi mở rộng.
- Đừng chạy lại `scripts/question-bank-authoring/revise-existing.mjs`: tệp này gán lại nhãn độ khó cũ.

Phần Python có **153 bài**: 45 bài theo tài liệu giảng viên, 100 bài luyện bổ sung và 8 bài **Ôn thi Thực hành** từ bài kiểm tra ngày 15/12/2026. Ngày 23/12/2026 đã bỏ 55 bài về mô-đun, thư viện, tệp và vẽ đồ họa vì không thi; muốn lấy lại thì xem lịch sử của `data/python-exercises.json`. Ba mức là Cơ bản, Vận dụng, Nâng cao. Mã chạy trong Web Worker bằng Pyodide nên vòng lặp vô hạn không làm treo trang. Lần đầu cần mạng để tải khoảng 10 MB, sau đó dùng được khi mất mạng.

Đổi số câu hoặc số bài thì sửa cả con số ghi sẵn trong `index.html`; bước dựng sẽ báo lỗi nếu hai bên lệch nhau. Giữ nguyên `id` của câu và bài cũ, vì tiến độ của người học gắn với `id`.

## Slide bài giảng

Trang Slide mở hoặc tải từng PDF trong `slides/`. Thứ tự theo tên tệp và đề cương IT1140. Bìa gốc của chương 4 (Thuật toán) và chương 12 (Các xu hướng công nghệ mới) lần lượt ghi chương 5 và 4. Thay tệp thì sửa cả số trang và dung lượng trong `index.html`. Slide không được lưu để đọc khi mất mạng, vì cả bộ nặng khoảng 54 MB.

## Dữ liệu của người học

Tiến độ, câu đã ghim, đề đang làm và mã Python chỉ nằm trong `localStorage` của trình duyệt, không gửi đi đâu. Người học có thể tải tệp sao lưu ở cuối trang chủ và nạp lại trên máy khác.

Bản dựng không kèm lời giải tham chiếu Python, tệp biên tập nội bộ, bản sao lưu hay khóa bí mật.

## Phát hành

Đẩy lên nhánh `main` thì GitHub Actions kiểm thử, dựng và đưa website lên GitHub Pages. Tên miền nằm trong tệp `CNAME`. Lần đầu cần chọn **Settings → Pages → Build and deployment → GitHub Actions**.
