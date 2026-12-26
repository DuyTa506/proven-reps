# Model nhận món ăn

Ảnh vào MobileNetV4-small, ra vector 256 chiều, so với kho vector của 30 món rồi tra bảng dinh dưỡng. Bản đưa vào app nặng 2,9 MB: `static/ai/food.onnx` và `static/ai/vectors.json`.

| Trên 5.040 ảnh kiểm tra | Đúng ngay | Trong 3 món đầu | Trong 5 món đầu |
|---|---|---|---|
| SigLIP 2 (model thầy) | 93,1% | 98,1% | 98,8% |
| Model nhỏ, so vector | 86,5% | 94,9% | 96,7% |

Yếu nhất: bánh canh, bánh đúc, bánh bột lọc. Model không từ chối được món lạ, nó sẽ chọn món gần giống. Số dinh dưỡng là của một phần thông thường, không đo từ ảnh.

## Chạy lại
Cần tài khoản [Modal](https://modal.com): `modal run --detach train.py`, tải `full/` từ volume `vnfood-embed`, rồi `python pack.py <nguồn> <đích>` và `modal run eval.py --tag full --held`.

## Giấy phép
Model và vector huấn luyện từ [30VNFoods](https://huggingface.co/datasets/vuongnhathien/30VNFoods), CC BY-NC-SA 4.0. Vì vậy hai file trong `static/ai/` cũng theo **CC BY-NC-SA 4.0**: ghi nguồn, không dùng để kiếm tiền, chia sẻ lại cùng giấy phép. Không theo MIT như phần mã nguồn. Muốn dùng thương mại thì phải huấn luyện lại bằng ảnh khác.
