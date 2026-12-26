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

## 2. Bật đăng nhập (không bắt buộc)
Bỏ qua phần này thì mục Tài khoản tự ẩn, app vẫn đủ chức năng. Người dùng nhập email, nhận mã 6 số, gõ mã là vào.

1. Tạo project ở supabase.com, chọn vùng gần Việt Nam.
2. Mở SQL Editor, dán toàn bộ `supabase/schema.sql`, chạy.
3. Authentication, Email Templates: sửa **cả hai** mẫu "Magic link or OTP" và "Confirm sign up", thay nội dung bằng `<p>Mã đăng nhập Proven Reps: <b>{{ .Token }}</b></p>`. Bỏ đường link đi, chỉ để mã.
4. Authentication, SMTP: nối một dịch vụ gửi email (Resend, Brevo...). Email có sẵn của Supabase chỉ để thử, giới hạn rất thấp.
5. Authentication, URL Configuration: Site URL là địa chỉ app.
6. Đặt hai biến lúc build (ở Cloudflare là Build variables, ở máy bạn là file `.env`) `VITE_SUPABASE_URL` và `VITE_SUPABASE_KEY` (khoá publishable), thêm `VITE_SUPABASE_EMAIL=1`, rồi build lại. Tuyệt đối không dùng khoá secret hay service_role: mọi biến `VITE_` đều nằm công khai trong web.

Muốn thêm nút Google:
1. Ở Google Cloud Console tạo OAuth Client loại "Web application". Mục Authorized redirect URI điền địa chỉ callback mà Supabase hiện trong Authentication, Providers, Google.
2. Dán Client ID và Client Secret vào đúng trang đó của Supabase rồi bật.
3. URL Configuration, Redirect URLs thêm `https://<địa chỉ app>/ho-so`.
4. Đặt thêm `VITE_SUPABASE_GOOGLE=1` rồi build lại. Bản iOS sẽ hiện cả nút Apple, nên phải bật Apple ở Supabase.

## 3. Trước khi mời người khác dùng
- Thử trên iPhone thật: cài, chụp món, đăng nhập từ bản đã cài, tắt mạng.
- App lưu dữ liệu sức khoẻ, nên cần người hiểu luật bảo vệ dữ liệu cá nhân của Việt Nam xem lại trang Quyền riêng tư và lời xin đồng ý.
- Ảnh huấn luyện 30VNFoods có giấy phép phi thương mại. Muốn thu tiền thì phải huấn luyện lại bằng ảnh khác.
- Gói miễn phí của Supabase tạm dừng project sau một tuần không ai dùng.
