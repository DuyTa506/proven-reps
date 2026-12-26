# Model nhận món ăn

Ảnh vào MobileNetV4-medium, ra vector 256 chiều, so với kho vector của 119 món cùng 24 vector "không biết", rồi tra bảng dinh dưỡng. Bản đưa vào app nặng 9,1 MB: `static/ai/food.onnx` và `static/ai/vectors.json`.

119 món gồm 72 món Việt hay gặp từ VNFood và 47 món đơn, nguyên liệu theo cách nấu, trái cây, đồ uống (trứng luộc, thịt kho, rau xào, cơm trắng, chuối, cà phê sữa...). 30 món hiếm của VNFood bị bỏ khỏi danh sách và dùng làm ảnh "không biết".

| Trên 6.012 ảnh kiểm tra | Đúng ngay | Trong 3 món đầu | Trong 5 món đầu |
|---|---|---|---|
| Đang dùng (`mn-l2t`), mọi món | 87,0% | 95,2% | 97,1% |
| Riêng 72 món cũ (5.180 ảnh) | 87,6% | 95,4% | 97,2% |
| Riêng 47 món mới (832 ảnh) | 83,8% | 94,0% | 96,2% |
| Bản trước (`v2m`), mọi món | 86,8% | 95,4% | 97,1% |

| Trên 382 ảnh của 15 món khó, tìm thêm | Đúng ngay | Trong 3 món đầu | Trong 5 món đầu |
|---|---|---|---|
| Đang dùng | 81,4% | 94,0% | 95,8% |
| Bản trước | 45,5% | 68,3% | 75,7% |

Bảng đầu đo trên model trước khi nén (nén xong vector lệch không đáng kể, độ giống thấp nhất 0,9999 trên ảnh nhiễu), sau khi áp luật của app. Bảng hai đo trên đúng file đã nén. Ảnh dạy thêm và 382 ảnh này tìm cùng một cách nên bảng hai có thể đẹp hơn thực tế. Bỏ 5 ảnh gần trùng với ảnh dạy thêm thì kết quả vẫn vậy (81,2%).

Khi app nói chắc (khoảng 84% số ảnh) thì đúng khoảng 95%. Số kcal lệch trung bình 17–19 kcal so với món đúng trong bảng; đó là sai do nhận nhầm món, **không** gồm sai số do cỡ phần thật.

Giới hạn:
- Đồ vật và món lạ: từ chối được khoảng 73% và 49% (bản trước từ chối món lạ 61%); phần còn lại vẫn bị đoán thành món nào đó, tuy ít khi nói chắc.
- Yếu nhất: cá chiên, thịt kho, thịt xào (60%), bánh đa cua (64%). Mỗi món đơn chỉ có 10–20 ảnh kiểm tra nên con số dao động mạnh.
- Hay nhầm: bún riêu với bún bò Huế, bánh hỏi với bún thịt nướng, bánh tét với bánh chưng.
- Ảnh món mới do người làm app tự chọn bằng mắt, có thể dễ hơn ảnh chụp ngoài đời.

## Cách dạy
Thầy là PE-Core-L (Apache-2.0), dạy lại trên bộ ảnh món ăn, đúng 96,2% trên tập kiểm tra. Trò là MobileNetV4-medium học theo thầy, thêm 1.087 ảnh món khó có nhãn và khoảng 8.000 ảnh không nhãn. Đổi sang thầy giỏi hơn mà không thêm ảnh thì trò không khá hơn (86,6%); thêm ảnh món khó mới có ích.

## Dữ liệu tự gom
Khoảng 4.200 ảnh cho 47 món mới, tìm trên web rồi lọc bằng CLIP và duyệt bằng mắt. Phần dạy và phần kiểm tra chia theo trang nguồn. Ảnh thuộc về chủ của chúng nên không đăng lại ở đây.

## Chạy lại
Cần tài khoản [Modal](https://modal.com): `modal run --detach pe.py` (thầy rồi trò, xem đầu file), tải `mn-l2t/` từ volume `vnfood-embed`, rồi `python pack.py <nguồn> <đích>`, `python report.py mn-l2t 0.7`, `python dinhduong.py mn-l2t` và `python so.py mn-l2t`. `train.py`, `eval.py` là của bản trước. `build.py` gói ảnh tự gom; thiếu ảnh đó thì `train.py` và `pe.py` không chạy được nguyên trạng.

## Giấy phép
Model và vector huấn luyện từ [Vietnamese Food Combined 2026](https://huggingface.co/datasets/jeandeanny/vn-food-combined-2026), bản đã lọc ảnh trùng của [VNFood 30 + 3 + 100](https://www.kaggle.com/datasets/meowluvmatcha/vnfood-30-100) (Lê Anh Duy), gộp từ 30VNFoods, Vietnamese-foods-extended và 100 Vietnamese Food. Tất cả theo CC BY-NC-SA 4.0. Bộ gốc có 103 nhãn; ở đây gộp "bò nướng lá lốt" với "bò lá lốt" rồi giữ 72 món. Vì vậy hai file trong `static/ai/` cũng theo **CC BY-NC-SA 4.0**: ghi nguồn, không dùng để kiếm tiền, chia sẻ lại cùng giấy phép. Không theo MIT như phần mã nguồn. Muốn dùng thương mại thì phải huấn luyện lại bằng ảnh khác.
