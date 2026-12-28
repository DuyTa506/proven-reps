# Proven Reps

App tập luyện, ăn uống và ngủ nghỉ miễn phí cho người Việt. Chạy trên web, Linux, Windows, có sẵn khung dự án iOS. Dữ liệu nằm trên máy người dùng.

*Free, offline-first fitness app for Vietnamese adults: an original 3D muscle and skeleton figure, workout planning and logging, Vietnamese food tracking, and on-device food photo recognition. UI in Vietnamese; muscle, joint and exercise names in both languages.*

![Hình 3D](docs/img/hinh-3d.png)

- **Hình 3D cơ, xương, dây chằng và sụn khớp** tự dựng, bấm được từng phần hoặc tìm theo tên, tách riêng một phần ra xem, tô cơ đang làm việc theo động tác. Tên tiếng Việt và tiếng Anh.
- **944 bài tập**, hình 3D dừng được ở từng bước và xem từ bốn góc, lịch tuần lập từ 10 câu hỏi, gợi ý mức tạ buổi sau.
- **Buổi tập từng hiệp**: ghi kg và số lần, đếm giờ nghỉ, tự sang bài tiếp, tổng kết.
- **Tiến bộ**: cơ đang hồi phục, kỷ lục, mức tạ tối đa ước tính, so tuần.
- **Dinh dưỡng**: 205 món, ghi cả bữa bằng một câu, chụp ảnh ước lượng kcal và đạm ngay trên máy (119 món), chọn cách nấu, chạm từng món trong mâm.

![Màn hình điện thoại](docs/img/dien-thoai.png)

Bản cài ở trang [Releases](https://github.com/DuyTa506/proven-reps/releases). File Windows chưa ký số nên Windows sẽ hỏi lại khi mở.

App để học và tham khảo, không thay lời khuyên của bác sĩ. Hình giải phẫu chưa được chuyên gia duyệt.

## Chạy từ mã nguồn

Cần Node 22.

```sh
npm install
npm run dev        # phát triển
npm run check      # kiểm tra kiểu
npm test           # kiểm tra logic
npm run build      # xuất web tĩnh ra build/
npm run build:figure   # dựng lại bộ xương 3D
```

Bản desktop: `cd desktop && npm install && npm run linux` hoặc `npm run windows`, sau khi đã build web.

## Giấy phép

- Mã nguồn và hình 3D: [MIT](LICENSE). Lớp da, tóc, mắt, đồ tập (`static/model/{body,skin,hair,face}-*`) nắn từ dữ liệu [MakeHuman](https://github.com/makehumancommunity/makehuman) CC0.
- `static/ai/food.onnx`, `static/ai/vectors.json`: **CC BY-NC-SA 4.0**, không dùng thương mại, xem [ml/README.md](ml/README.md). Bản cài có kèm model nên cũng chịu giới hạn này.
- Bài tập: free-exercise-db (Unlicense). Dinh dưỡng: USDA SR Legacy (phạm vi công cộng).

## Cách hoạt động

- `scripts/build-figure.ts`: dựng 143 khối xương từ `src/lib/body/own/skeleton.ts`, ghi `static/model/bones.bin` (khoảng 1 MB). Cơ khai trong `own/flesh.ts`, tính đường thớ theo tư thế ở `own/fibres.ts`, dựng bề mặt trên card đồ hoạ.
- `scripts/build-body.ts <thư mục MakeHuman>`: nắn thân nam, nữ của MakeHuman theo khung xương, ghi `body-m.bin`, `body-f.bin`. `scripts/body-textures.py` làm ảnh da, tóc, mắt. Sau đó chạy `scripts/fit-body.ts m --ghi` rồi `f --ghi` để ép cơ nằm trong da và ghi `own/fit.json`, rồi `scripts/bake-relief.ts m` và `f --ma` để in khối cơ lên da (`relief-m.webp`, `relief-f.webp`).
- `src/lib/body/drag.ts`: kéo thả cơ thể ở trang Khớp, giải góc khớp trong tầm vận động bình thường.
- `src/lib/body/rig.ts`: khung xương và góc khớp theo thuật ngữ lâm sàng. Tâm hông và vai lấy bằng khớp mặt cầu vào chỏm xương.
- `src/lib/body/motions.ts`: các mẫu chuyển động. Thêm mẫu mới bằng `rep('ten', 'Tên', tưThếĐầu, tưThếCuối, tuỳChọn)`.
- `src/lib/data/joints.ts`, `muscles.ts`: bảng khớp, cơ chính, cơ phụ, chỗ bám.
- `scripts/build-exercises.mjs`: ghép free-exercise-db với `data/exercises.vi.json`. Muốn đổi mẫu chuyển động của một bài, thêm vào `data/motion-fixes.json`.
- `data/mistakes.json`: lỗi hay gặp của 20 bài (nút Đúng, Sai). Sửa xong chạy `npm run build:mistakes`.

- `src/lib/data/profile.ts`: 10 câu hỏi lúc mở app và cách chọn ngày tập.
- `src/lib/data/program.ts`: xếp lịch tuần, dời buổi lỡ, bản 15 phút, gợi ý mức tạ. `staples.ts` là danh sách bài nền được ưu tiên.
- `src/lib/data/store.ts`: đọc, chuyển và kiểm tra dữ liệu đã lưu.

Hồ sơ, kế hoạch và nhật ký nằm trong localStorage (khoá `pr.db`), không có máy chủ. Sao lưu và nhập lại ở trang Hồ sơ.

## Giấy phép dữ liệu

- Xương và cơ do dự án tự dựng, không dùng mô hình của bên khác. Lớp da ngoài nắn từ dữ liệu MakeHuman (CC0).
- Bài tập: free-exercise-db, Unlicense. Bản tiếng Việt dịch bằng máy (DeepSeek qua opencode).

## Ăn, ngủ, hồi phục

- `data/dishes.json` (món và số gam), `data/ingredient-mix.json` (nguyên liệu quy về mã USDA), `data/usda.json` (trích USDA SR Legacy). Sửa xong chạy `npm run build:foods`.
- `src/lib/data/nutrition.ts`: mục tiêu calo và đạm, mức sàn, chỉnh theo cân nặng. `recovery.ts`: giấc ngủ, tập nặng hay nhẹ. `foods.ts`: tìm món, lọc chay và dị ứng, gợi ý bù đạm.
- Bài tập bổ sung nằm ở `data/extra-exercises.json`, sửa xong chạy `npm run build:exercises`.

## Đưa lên mạng, cài lên điện thoại, đăng nhập

Bản App Store: [docs/app-store.md](docs/app-store.md). Xem [docs/dua-len-mang.md](docs/dua-len-mang.md). Không đặt biến `VITE_SUPABASE_*` thì app chạy hoàn toàn trên máy người dùng.

## Nhận món từ ảnh

`static/ai/food.onnx` và `vectors.json` được huấn luyện, nén và chấm ở [ml/](ml/README.md).
