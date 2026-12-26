# Đưa Proven Reps lên App Store

Project iOS nằm ở `ios/`, bọc bản web bằng Capacitor 8. Sửa web xong chạy `npm run ios` để cập nhật.

## Cần có
- Tài khoản Apple Developer, 99 USD mỗi năm. Đăng ký cá nhân thì tên thật của bạn hiện ở mục người bán.
- Máy Mac có Xcode, hoặc máy Mac thuê theo phút. File `.github/workflows/ios.yml` dựng thử bản máy ảo trên Mac của GitHub, chưa cần tài khoản Apple.
- Một iPhone thật để thử camera, tai thỏ, đăng nhập và lúc mất mạng.

## Các bước
1. Chốt mã app trong `capacitor.config.json`, `src/lib/native.ts`, `Info.plist` và project Xcode. Hiện là `app.provenreps.ios`. Đã phát hành thì không đổi được.
2. Mở `ios/App/App.xcodeproj` bằng Xcode, chọn Team, chạy trên iPhone.
3. Tạo app trong App Store Connect, Archive rồi Upload, thử qua TestFlight.
4. Điền mô tả, ảnh chụp màn hình, link quyền riêng tư (trang `/rieng-tu` trên web) và bảng khai dữ liệu thu thập.
5. Gửi duyệt.

## Apple sẽ soi chỗ nào
| Quy định | Tình trạng |
|---|---|
| 4.2: không chỉ là trang web gói lại | Có 3D, nhận món trên máy, chạy không cần mạng. Vẫn có thể bị hỏi. |
| 4.8: có Google thì phải có lựa chọn riêng tư tương đương | Đã có nút "Đăng nhập bằng Apple" trong bản iOS, cần bật nhà cung cấp Apple ở Supabase. |
| 5.1.1(v): dùng được khi không đăng nhập, xoá được tài khoản trong app | Đã có. |
| 5.1.3: dữ liệu sức khoẻ không dùng cho quảng cáo | Đúng như vậy, đã ghi ở trang Quyền riêng tư. |
| 1.4.1: nói rõ cách tính, nhắc hỏi bác sĩ | Có ở trang Nguồn dữ liệu. |

Khi bật đăng nhập trong app iOS: thêm `app.provenreps.ios://ho-so` vào Redirect URLs của Supabase.

## Phải gỡ trước khi phát hành
- **Hình 3D: đã xong.** Hình do dự án tự dựng nên không còn vướng CC BY-SA. Nên nhờ người có chuyên môn giải phẫu xem lại trước khi phát hành.
- **Ảnh huấn luyện 30VNFoods là CC BY-NC-SA 4.0**, phi thương mại. App phải miễn phí và không quảng cáo; muốn thu tiền thì huấn luyện lại bằng ảnh khác.

## Chưa kiểm tra
Phần iOS mới dựng trên Linux nên chưa biên dịch bằng Xcode và chưa chạy trên iPhone lần nào.
