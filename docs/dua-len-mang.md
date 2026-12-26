# Đưa Proven Reps lên mạng

App là web tĩnh: `npm run build` tạo thư mục `build/`, đặt ở chỗ nào có HTTPS cũng chạy. HTTPS là bắt buộc để cài lên iPhone và chạy khi mất mạng.

## 1. Đưa web lên Cloudflare
Web nằm trên Cloudflare, Supabase chỉ lo đăng nhập và sao lưu. Supabase không dùng để chứa trang web.

Cách nhanh, từ máy của bạn:
```sh
npm install
npm run build
npx wrangler login     # mở trình duyệt để đăng nhập Cloudflare
npx wrangler deploy    # đọc wrangler.jsonc, đưa thư mục build/ lên
```
Cách tự động: ở Cloudflare chọn Workers & Pages, tạo Worker từ repo GitHub này. Lệnh build là `npm run build`, lệnh deploy là `npx wrangler deploy`, biến `NODE_VERSION` là `22`. Từ đó mỗi lần đẩy lên `main` web tự cập nhật.

Xong thì mở địa chỉ vừa có bằng Safari trên iPhone, vào trang "Cài lên điện thoại" và làm theo.

## 2. Bật đăng nhập Google (không bắt buộc)
Bỏ qua phần này thì mục Tài khoản tự ẩn, app vẫn đủ chức năng.

1. Tạo project ở supabase.com, chọn vùng gần Việt Nam.
2. Mở SQL Editor, dán toàn bộ `supabase/schema.sql`, chạy.
3. Ở Google Cloud Console tạo OAuth Client loại "Web application". Mục Authorized redirect URI điền địa chỉ callback mà Supabase hiện trong Authentication, Providers, Google.
4. Dán Client ID và Client Secret của Google vào đúng trang đó của Supabase rồi bật.
5. Ở Supabase, Authentication, URL Configuration: Site URL là địa chỉ app, Redirect URLs thêm `https://<địa chỉ app>/ho-so`.
6. Đặt hai biến lúc build (ở Cloudflare là Build variables, ở máy bạn là file `.env`) `VITE_SUPABASE_URL` và `VITE_SUPABASE_KEY` (khoá publishable), rồi build lại. Tuyệt đối không dùng khoá secret hay service_role: mọi biến `VITE_` đều nằm công khai trong web.

## 3. Trước khi mời người khác dùng
- Thử trên iPhone thật: cài, chụp món, đăng nhập Google từ bản đã cài, tắt mạng.
- App lưu dữ liệu sức khoẻ, nên cần người hiểu luật bảo vệ dữ liệu cá nhân của Việt Nam xem lại trang Quyền riêng tư và lời xin đồng ý.
- Ảnh huấn luyện 30VNFoods có giấy phép phi thương mại. Muốn thu tiền thì phải huấn luyện lại bằng ảnh khác.
- Gói miễn phí của Supabase tạm dừng project sau một tuần không ai dùng.
