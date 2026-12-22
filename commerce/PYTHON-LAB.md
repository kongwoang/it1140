# Thực hành Python: nội dung và hỗ trợ người mới

## Bộ bài

Ngày **20/10/2026**, theo yêu cầu chủ dự án, bộ công khai trong `data/python-exercises.json` được đồng bộ lên **200 bài**. Bộ này gồm 70 bài theo `IT1140_Tai_lieu_Giang_vien.pdf` mà chủ dự án cung cấp và 130 bài bổ sung. Đây là tài liệu thực hành, **không phải bằng chứng các bài đã được dùng trong kỳ thi HUST**.

Bộ thương mại tại `commerce/vm/deploy/content/python-exercises.json` gồm 200 bài: 70 bài trên và 130 bài bổ sung tự biên soạn. Có 20 bài biểu thức/rẽ nhánh, 25 bài vòng lặp/số học, 25 bài chuỗi, 30 bài dãy/ma trận/từ điển, 15 bài tệp/CSV/JSON và 15 bài thư viện/biểu đồ. Một số bài cơ bản có chủ đích; không coi mọi bài là đề thi có cùng độ khó. Đã thay các bài bổ sung trùng nhiệm vụ với baseline thay vì chỉ đổi số liệu.

Clone Git hiện lấy được cả 200 đề, gợi ý và ca kiểm tra, nhưng **không có lời giải tham chiếu**. Thư mục runtime và các nguồn soạn/lời giải trong `content/authoring/` vẫn được gitignore/dockerignore. Khi deploy bản thương mại, mount `COURSE_DATA_DIR` read-only. Không copy lời giải tham chiếu vào public assets, không force-add thư mục runtime vào Git công khai. Phải có bản sao lưu riêng cho nội dung; backup PostgreSQL không chứa ngân hàng câu hỏi hoặc bài Python.

Mỗi bài bổ sung có đầu vào, đầu ra, giới hạn, quy tắc hòa/trường hợp rỗng khi phù hợp, ví dụ định dạng monospace và ít nhất 4 ca kiểm tra. 520 kết quả kỳ vọng được chỉ định riêng rồi chạy đối chiếu lời giải tham chiếu bằng Python cục bộ. Bài biểu đồ chấm dữ liệu và nhãn trên Figure, không đòi tên biến cụ thể. Đây là kiểm tra chất lượng bài, không phải bảo đảm mọi lời giải sai đều bị phát hiện; test được đưa xuống trình duyệt, không phải hidden judge chống gian lận.

Học thử của bản thương mại là allowlist cố định `content/preview-access.json`: 210/2096 câu và 20/200 bài; bản trong Git giữ nguyên 20 bài học thử trên tổng số 208 bài sau khi thêm 8 bài Ôn thi Thực hành vào bộ công khai. Không tự bốc 10% mới mỗi lần truy cập. Cần chuyển manifest cùng bộ dữ liệu. GitHub Pages vẫn là bản tĩnh công khai toàn bộ nội dung, không có cơ chế khóa 90% nội dung.

## Tham khảo và xuất xứ

Trang [lab.soict.ai](https://lab.soict.ai/) có nội dung yêu cầu đăng nhập. Không lấy nội dung riêng tư, không xác nhận được các bài thi sau đăng nhập. Mỗi bài mới được ghi rõ là bài luyện tự biên soạn, không gắn nhãn đề thi HUST.

Các dạng công khai được tham khảo để viết lại bài tiếng Việt và tự đặt dữ liệu/giới hạn: [Missing Number](https://cses.fi/problemset/task/1083), [Repetitions](https://cses.fi/problemset/task/1069), [Increasing Array](https://cses.fi/problemset/task/1094), [Trailing Zeros](https://cses.fi/problemset/task/1618), [Distinct Numbers](https://cses.fi/problemset/task/1621). Không sao chép nguyên bộ đề hoặc lời giải từ các trang này.

Đối chiếu hành vi thư viện với tài liệu chính thức: [Python control flow](https://docs.python.org/3.14/tutorial/controlflow.html), [cấu trúc dữ liệu](https://docs.python.org/3.14/tutorial/datastructures.html), [CSV](https://docs.python.org/3.14/library/csv.html), [Decimal](https://docs.python.org/3.14/library/decimal.html), [NumPy clip](https://numpy.org/doc/stable/reference/generated/numpy.clip.html), [pandas groupby](https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.groupby.html), [Matplotlib plot](https://matplotlib.org/stable/api/_as_gen/matplotlib.pyplot.plot.html).

Trước khi bán, chủ website vẫn cần xác nhận quyền khai thác thương mại tài liệu/nội dung. Việc các bài cũ từng công khai không biến chúng thành nội dung chưa từng bị sao chép.

## IDE và lỗi

- Tab thêm dấu cách tới cột thụt lề kế tiếp (bước 4). Chọn nhiều dòng rồi Tab/Shift+Tab để tăng/giảm lề, không làm mất phần chọn.
- Enter tự giữ thụt lề, tăng lề sau dấu mở khối; ghép ngoặc/nháy; Backspace xử lý cặp dấu và nhóm dấu cách. Ctrl/⌘+/ bật/tắt chú thích; Ctrl/⌘+Z và redo khôi phục thay đổi trong bài hiện tại. Bộ nhớ lịch sử có giới hạn.
- Cảnh báo nhanh cho ngoặc/nháy chưa đóng và Tab thật; đây là kiểm tra từ vựng nhẹ, không thay thế trình biên dịch Python, nhất là cú pháp mới/f-string phức tạp.
- Khi chạy, compile với tên `main.py`; lỗi có loại, dòng/cột, giải thích tiếng Việt, nút tới dòng và traceback mở rộng. Không nhảy tới dòng cũ nếu mã đã được sửa trong lúc chạy.
- Sai kết quả: chỉ ra dòng đầu tiên khác, cần in/đã in, stdin của ca. Phân biệt chưa tạo tệp, tệp không đọc được UTF-8 và sai nội dung tệp.
- Chọn ca dữ liệu mẫu để nạp cả stdin lẫn tệp tương ứng; nút “Dùng dữ liệu ca này” giúp chạy lại ca bị sai. Mỗi lượt chạy dọn các tệp đã khai báo của toàn bài, tránh tệp từ ca trước làm sai ca thiếu tệp. Không xóa tệp thật trên máy người học.
- stdout được bỏ qua dấu cách cuối dòng/dòng trống cuối như trước; nội dung tệp được so sánh giữ nguyên dấu cách và dấu xuống dòng (chỉ chuẩn hóa CRLF/CR về LF). Bài gộp tệp có thêm kiểm tra không tạo đầu ra khi thiếu nguồn.
- `input()` và `sys.stdin` đọc cùng luồng. `sys.exit(0)` kết thúc bình thường. Thu đầu ra tối đa 200000 ký tự. Môi trường/thư viện có tối đa 120 giây để tải; sau tín hiệu bắt đầu thực thi, mã có tối đa 60 giây. Lỗi tải môi trường không bị báo nhầm là vòng lặp vô hạn và không ghi thành lượt giải sai. Đây không phải sandbox tài nguyên tuyệt đối.
- Lời nhắc truyền vào `input("...")` được ghi vào stdout như Python thường, không âm thầm bị bỏ đi. Nếu đề chỉ yêu cầu in kết quả thì lời nhắc sẽ khiến ca sai. Dữ liệu stdin hỗ trợ xuống dòng Windows; metadata chương trình là `main.py`, thư mục làm việc được khôi phục giữa các ca. Escape rời trình soạn thảo, tránh giữ người dùng chỉ dùng bàn phím trong ô Tab-thụt-lề.
- Chuyển bài hủy lượt chạy cũ để không đánh dấu hoàn thành nhầm bài. Nếu sửa mã trong lúc kiểm tra, kết quả đúng của bản cũ không tự đánh dấu hoàn thành bản mới.
- Lỗi cú pháp/runtime vẫn ghi nhận lượt nộp, với mẫu số là toàn bộ ca của bài. Ca chưa thực thi được ghi “Chưa chạy”, không giả là đã chạy sai. Lỗi khởi động/CDN không tạo lượt giải sai; lỗi từ worker đã hủy không được dừng một lượt mới.

## Luyện để vào phòng thi

- **Luyện tập**: có gợi ý, cảnh báo cú pháp, giải thích lỗi và xem output của ca mẫu. Output mẫu tự ẩn khi sửa stdin để không bị hiểu nhầm là đáp án cho input tự nhập. Lịch sử ghi rõ lượt đã mở gợi ý; không kết luận người học tự giải chỉ vì chưa bấm nút này.
- **Luyện có giờ cho từng bài**: tự chọn 15/30/45/60/90 phút, bắt đầu với mã trống trong bộ đệm riêng. Bản nháp luyện tập cũ không bị ghi đè. Không có gợi ý, cảnh báo hay giải thích lỗi bằng tiếng Việt trong lúc làm; vẫn giữ thao tác IDE, chạy stdin tự nhập và thông báo lỗi gốc của Python. Chỉ ca mẫu đầu tiên được chọn trong lượt có giờ; nộp bài mới chạy toàn bộ ca kiểm tra.
- Đồng hồ dùng thời điểm kết thúc tuyệt đối, không đặt lại khi đổi tab hoặc tải trang. Hết giờ tự nộp, hủy lần chạy input đang diễn ra; các kết quả worker cũ bị bỏ qua. Trình duyệt đang đóng/treo không thể chạy tác vụ: lượt hết hạn sẽ nộp khi mở lại và tải được đề. Không phải giám sát thi hay chống gian lận.
- Khi nộp, khóa mã và stdin. Mất kết nối, tải lại hoặc dừng chấm có thể **chấm lại mã đã nộp**, không sửa lén mã của lượt đó. Sau khi có kết quả, **Sửa bài đã nộp** chuyển mã về luyện tập (hỏi trước nếu thay bản nháp khác); **Về luyện tập** khôi phục bản nháp cũ.
- Giữ 10 lượt kiểm tra gần nhất mỗi bài: thời điểm, số ca đạt, chế độ, thời gian của lượt có giờ. Không lưu mã nguồn của từng lượt trong lịch sử. Chạy một input không tính là nộp bài. Lọc **Chưa làm / Đang viết / Cần ôn lại / Đã đạt**; kết quả kiểm tra gần nhất quyết định cần ôn lại, kể cả bài từng đạt trước đó.
- **Dừng chạy** hủy worker và giữ mã. Không lưu được localStorage sẽ báo để người học tải `.py`. Mọi tiến độ và lượt có giờ vẫn ở trên thiết bị, tách theo tài khoản/học thử; không thêm ghi cơ sở dữ liệu hay gọi API theo nhịp đồng hồ.

Đây là tự luyện theo bộ bài hiện có, không khẳng định thời lượng/cấu trúc đề thi HUST, không chứng nhận điểm hoặc đảm bảo đạt mọi input ngoài các ca đã kiểm tra. Sandbox cách ly và danh sách nội dung học thử không thay đổi.

Giao diện chỉ hiện kết quả sau khi chạy, lịch sử sau lần kiểm tra đầu tiên. Chạy riêng stdin không tạo một bảng kiểm tra trống. Đã bỏ nhãn Python/bộ đếm ký tự trùng với trình soạn thảo, mô tả đầu ra lặp và thông báo “Sẵn sàng”; vẫn giữ trạng thái đang chạy, lỗi, cảnh báo lưu mã, gợi ý và dữ liệu mẫu.

## Kiểm chứng

```sh
npm run build --prefix commerce
HTTP_SMOKE=true npm test --prefix commerce
npm run test:prototype --prefix commerce
node scripts/validate-data.mjs
node scripts/test-quiz.mjs
```

Với bộ riêng tư trên máy chủ dự án (chạy từ thư mục gốc):

```sh
node scripts/validate-data.mjs --python-file commerce/vm/deploy/content/python-exercises.json
COURSE_DATA_DIR=/absolute/path/to/content HTTP_SMOKE=true npm test --prefix commerce
COURSE_DATA_DIR=/absolute/path/to/content npm run preview --prefix commerce
```

`content/authoring/build.mjs` kiểm lại các kết quả rồi tạo JSON/manifest riêng tư; cần Python có NumPy, pandas, Matplotlib. Dùng `TEST_PYTHON` để chỉ định Python ở môi trường kiểm thử riêng. Script không chạy trong web server và không dùng để chạy mã của người học trên máy chủ. CI công khai kiểm code/baseline; 520 ca của bộ riêng tư được kiểm cục bộ, không công bố trong log CI.

Chưa dùng các kết quả trên để tuyên bố đã thử tải 1000 người đồng thời, đã gửi mail thật, nhận tiền thật hay triển khai production.
