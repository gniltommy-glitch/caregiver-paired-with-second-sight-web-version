# SecondSight Caregiver — Web Demo cho Nhóm

Bản **Web Demo tương tác** của ứng dụng đồng hành người thân **SecondSight Caregiver**, thiết kế riêng để cả nhóm mở trực tiếp trên trình duyệt (máy tính hoặc điện thoại) xem giao diện và kiểm thử đầy đủ luồng hoạt động mà **không cần cài APK hay dựng phần cứng Raspberry Pi 5**.

- Ứng dụng di động chính thức (Flutter + APK): [caregiver-paired-with-second-sight](https://github.com/gniltommy-glitch/caregiver-paired-with-second-sight)
- Ứng dụng người khiếm thị: [the_second_sight_mobile_app](https://github.com/gniltommy-glitch/the_second_sight_mobile_app)
- Hệ thống trên kính Pi 5 + STM32: [smart_glass_v2](https://github.com/gniltommy-glitch/smart_glass_v2)

---

## Cách mở xem nhanh

### Cách 1 — Bật GitHub Pages (khuyên dùng để gửi link cho cả nhóm)
1. Vào **Settings → Pages** của repository này trên GitHub.
2. Tại mục **Build and deployment → Source**, chọn **GitHub Actions**.
3. Sau ~30 giây, mở trực tiếp đường dẫn:
   `https://gniltommy-glitch.github.io/caregiver-paired-with-second-sight-web-version/`

### Cách 2 — Mở cục bộ trên máy tính
```bash
python3 -m http.server 8080
# Sau đó mở http://127.0.0.1:8080 trên trình duyệt
```

---

## Điểm nổi bật trong bản Web Demo

- **Giao diện đồng bộ 100% với bản APK mới nhất (UI/UX Pro Max):** Nền sáng dịu `#F4F6F8`, bản đồ OpenStreetMap tràn viền, lưới thông số 2×2 kiểu Apple Health, thẻ mã QR ghép đôi chuẩn `secondsight_pairing` v1.
- **Bảng Mô Phỏng phía Kính bên cạnh (Desktop) / Dialog Thử nghiệm (Mobile):**
  - Bấm di chuyển người đeo kính dọc Nguyễn Chí Thanh → Nguyễn Văn Cừ trên bản đồ thật.
  - Bật/tắt **Màn chắn riêng tư** (`navigating` ↔ `idle`) để xem tọa độ GPS tự ẩn.
  - Giả lập **3 kịch bản ảnh chụp tĩnh từ kính** (*Biển xe buýt*, *Ngã tư đông xe*, *Rào chắn công trình*) và nghe **giọng tiếng Việt phát ra từ loa trình duyệt** khi người thân bấm trả lời.
  - Giả lập **SOS khẩn cấp**, **Pi 5 quá nhiệt (79.4°C)**, **Nghi rơi kính (STM32 IMU)** và **Lệch tuyến kéo dài**.
- **Chuyển đổi nhanh giữa Khung điện thoại (`420px`) và Toàn màn hình Web.**
