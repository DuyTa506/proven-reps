# Model nhận món ăn

Ảnh vào MobileNetV4-small, ra vector 256 chiều, so với kho vector của 102 món rồi tra bảng dinh dưỡng. Bản đưa vào app nặng 2,9 MB: `static/ai/food.onnx` và `static/ai/vectors.json`.

| Trên 6.064 ảnh kiểm tra | Đúng ngay | Trong 3 món đầu | Trong 5 món đầu |
|---|---|---|---|
| SigLIP 2 (model thầy) | 93,2% | 97,6% | 98,4% |
| MobileNetV4-small, 2,9 MB (đang dùng) | 86,1% | 94,7% | 96,6% |
| MobileNetV4-medium, 9,1 MB | 88,4% | 95,3% | 97,2% |

Đo trên đúng file đã nén. Khi model báo chắc (84% số ảnh) thì đúng 93,9%; số kcal lệch trung bình 21 kcal so với món đúng trong bảng. Chọn bản nhỏ vì tải nhanh và chạy nhẹ trên điện thoại.

Yếu nhất: bánh lá, lươn om chuối đậu, lạp xưởng. Hay nhầm: bún riêu với bún bò Huế, bánh tét với bánh chưng. Model không từ chối được món lạ, nó sẽ chọn món gần giống. Số dinh dưỡng là của một phần thông thường, không đo từ ảnh.

## Chạy lại
Cần tài khoản [Modal](https://modal.com): `modal run --detach train.py`, tải `vn103/` từ volume `vnfood-embed`, rồi `python pack.py <nguồn> <đích>` và `modal run eval.py --tag vn103`.

## Giấy phép
Model và vector huấn luyện từ [Vietnamese Food Combined 2026](https://huggingface.co/datasets/jeandeanny/vn-food-combined-2026), bản đã lọc ảnh trùng của [VNFood 30 + 3 + 100](https://www.kaggle.com/datasets/meowluvmatcha/vnfood-30-100) (Lê Anh Duy), gộp từ 30VNFoods, Vietnamese-foods-extended và 100 Vietnamese Food. Tất cả theo CC BY-NC-SA 4.0. Bộ gốc có 103 nhãn; ở đây gộp "bò nướng lá lốt" với "bò lá lốt" thành 102. Vì vậy hai file trong `static/ai/` cũng theo **CC BY-NC-SA 4.0**: ghi nguồn, không dùng để kiếm tiền, chia sẻ lại cùng giấy phép. Không theo MIT như phần mã nguồn. Muốn dùng thương mại thì phải huấn luyện lại bằng ảnh khác.
