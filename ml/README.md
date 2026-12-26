# Model nhận món ăn

Ảnh vào MobileNetV4-medium, ra vector 256 chiều, so với kho vector của 119 món cùng 24 vector "không biết", rồi tra bảng dinh dưỡng. Bản đưa vào app nặng 9,1 MB: `static/ai/food.onnx` và `static/ai/vectors.json`.

119 món gồm 72 món Việt hay gặp từ VNFood và 47 món đơn, nguyên liệu theo cách nấu, trái cây, đồ uống (trứng luộc, thịt kho, rau xào, cơm trắng, chuối, cà phê sữa...). 30 món hiếm của VNFood bị bỏ khỏi danh sách và dùng làm ảnh "không biết".

| Trên 6.012 ảnh kiểm tra | Đúng ngay | Trong 3 món đầu | Trong 5 món đầu |
|---|---|---|---|
| Medium, 9,1 MB (đang dùng), mọi món | 86,8% | 95,4% | 97,1% |
| Medium, riêng 72 món cũ (5.180 ảnh) | 87,6% | 95,9% | 97,4% |
| Medium, riêng 47 món mới (832 ảnh) | 81,9% | 92,5% | 95,3% |
| Small, 2,9 MB, mọi món | 85,1% | 93,7% | 95,8% |

Đo trên đúng file đã nén, sau khi áp luật của app. Khi app nói chắc (khoảng 85% số ảnh) thì đúng khoảng 95%. Số kcal lệch trung bình 17–18 kcal so với món đúng trong bảng; đó là sai do nhận nhầm món, **không** gồm sai số do cỡ phần thật.

Giới hạn:
- Đồ vật và món lạ: từ chối được khoảng 71% và 60%; phần còn lại vẫn bị đoán thành món nào đó.
- Yếu nhất: ức gà (30%), mì gói (46%), thịt xào (47%), sữa chua (55%). Mỗi món này chỉ có 10–15 ảnh kiểm tra nên con số dao động mạnh.
- Hay nhầm: bún riêu với bún bò Huế, bánh hỏi với bún thịt nướng, bánh tét với bánh chưng.
- Ảnh món mới do người làm app tự chọn bằng mắt, có thể dễ hơn ảnh chụp ngoài đời.

## Dữ liệu tự gom
Khoảng 4.200 ảnh cho 47 món mới, tìm trên web rồi lọc bằng CLIP và duyệt bằng mắt. Phần dạy và phần kiểm tra chia theo trang nguồn. Ảnh thuộc về chủ của chúng nên không đăng lại ở đây.

## Chạy lại
Cần tài khoản [Modal](https://modal.com): `modal run --detach train.py`, tải `v2m/` từ volume `vnfood-embed`, rồi `python pack.py <nguồn> <đích>`, `modal run eval.py --tag v2m` và `python report.py v2m`. `build.py` gói ảnh tự gom; thiếu ảnh đó thì `train.py` không chạy được nguyên trạng.

## Giấy phép
Model và vector huấn luyện từ [Vietnamese Food Combined 2026](https://huggingface.co/datasets/jeandeanny/vn-food-combined-2026), bản đã lọc ảnh trùng của [VNFood 30 + 3 + 100](https://www.kaggle.com/datasets/meowluvmatcha/vnfood-30-100) (Lê Anh Duy), gộp từ 30VNFoods, Vietnamese-foods-extended và 100 Vietnamese Food. Tất cả theo CC BY-NC-SA 4.0. Bộ gốc có 103 nhãn; ở đây gộp "bò nướng lá lốt" với "bò lá lốt" rồi giữ 72 món. Vì vậy hai file trong `static/ai/` cũng theo **CC BY-NC-SA 4.0**: ghi nguồn, không dùng để kiếm tiền, chia sẻ lại cùng giấy phép. Không theo MIT như phần mã nguồn. Muốn dùng thương mại thì phải huấn luyện lại bằng ảnh khác.
