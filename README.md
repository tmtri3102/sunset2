# Sunset Today

- PWA dự đoán chất lượng hoàng hôn theo vị trí người dùng.
- Frontend: HTML/CSS/JS thuần, không build step (`index.html`, `service-worker.js`, `manifest.json`, icons).
- Backend: Flask + Upstash Redis REST, deploy Vercel serverless (`be/`), Web Push VAPID, cron 10 phút bằng GitHub Actions.
- Dữ liệu: Open-Meteo Forecast (mây thấp/giữa/cao, độ ẩm, tầm nhìn, mưa, nhiệt độ, điểm sương, địa hình), Open-Meteo Air Quality / CAMS (AOD 550nm), BigDataCloud reverse geocoding.

## Tính năng

- Tìm thành phố bất kỳ để xem điểm và bảng phân rã hệ số; tìm kiếm chỉ để xem, không đổi vị trí nhận thông báo.
- Nút Dùng vị trí hiện tại: GPS -> reverse geocode -> dự báo -> tự lưu Web Push subscription cho vị trí đó.
- PWA cài màn hình chính: mở từ icon tự xin quyền vị trí và tự đăng ký thông báo (im lặng); có nút Bật thông báo dự phòng nếu trình duyệt cần thao tác tay.
- Thông báo OS 30 phút trước hoàng hôn khi điểm >= 85, mỗi hoàng hôn một lần.
- UI tối giản kiểu Apple Weather: nền trời chuyển sắc theo mức điểm, số điểm lớn kiểu serif New York, dưới tiêu đề "Điều gì ảnh hưởng?" là phương trình điểm theo đúng thứ tự thẻ đang hiển thị (hệ số nhân dạng 0,86 × 0,98 × 1 ... ≈ 0,85 → 85/100), một dòng chú thích trục dùng chung; mỗi yếu tố là một thẻ lớn kèm biểu đồ SVG nền trong suốt, chỉ một viền bo ngoài bao cả trục phải (trục dọc là chỉ số thực, trục ngang là điểm yếu tố dạng hệ số 0,12-1, đường chấm là tương quan điểm, dải mờ bám theo đoạn tối ưu của đường cong, chấm kèm số điểm yếu tố của số liệu hiện tại, lưới và dải mờ chạy tới sát viền); thẻ yếu tố giải thích bằng ngôn ngữ đơn giản, tên "Tầm nhìn xa" và "Chỉ số AOD"; tự theo sáng/tối, tôn trọng giảm chuyển động.
- Hệ thống hiển thị tối giản: 2 font (New York serif, system sans), 2 weight (400/600), 3 cỡ chữ 14/16/28px cộng số điểm lớn, chữ biểu đồ tối thiểu ~12,5px khi render; bảng màu gồm 3 nền trung tính, 3 bậc mực và 3 màu nhấn (cam, xanh, nắng), các đường viền/lưới suy ra từ màu mực bằng color-mix; nhãn dùng chữ thường, không uppercase.

## Thuật toán

- Lấy thời điểm hoàng hôn thật từ Open-Meteo cho điểm người dùng, rồi tính lại phương vị mặt trời lặn bằng NOAA ngay tại thời điểm đó (`solar(lat, sunset)`), không dùng ước lượng theo ngày hiện tại.
- Lấy thời tiết bằng nội suy tuyến tính giữa hai giờ kề thời điểm hoàng hôn (không lấy giờ gần nhất): trước hết điểm người dùng + AOD, sau đó 3 điểm cách 60/150/250 km dọc theo phương vị vừa tính (spherical destination projection).
- Đầu vào: mây thấp/giữa/cao (%), humidity (%), visibility (km), xác suất mưa (%), mưa hiện tại (mm/giờ), nhiệt độ và điểm sương 2m (để ước đáy mây thấp LCL = 125 × (T − Td)), elevation của từng điểm, AOD 550nm.
- Mỗi yếu tố là hệ số chất lượng 0..1, nội suy tuyến tính từng đoạn; không làm tròn trung gian trước khi nhân, không có hệ số > 1 và không cộng thưởng. Phương trình hiển thị làm tròn để đọc nên dùng dấu ≈.
- canvas = max(mid, high) + 0.35 × min(mid, high) -> 0:0.34, 20:0.62, 40:1, 68:1, 85:0.62, 100:0.28
- low = mây thấp trên đầu -> 0:1, 15:1, 40:0.74, 65:0.45, 85:0.25, 100:0.12
- horizonLow = max(low60 × w60, low150 × w150, low250 × w250); horizon -> 0:1, 15:1, 30:0.86, 50:0.68, 70:0.46, 90:0.26, 100:0.20
- Trọng số tia: bán kính hiệu dụng Trái Đất 7/6 R = 7433 km, tia cong cao d²/(2×7433) ≈ 0.24/1.51/4.20 km ở 60/150/250 km; cộng chênh lệch địa hình (elev_base − elev_ray), giả định người quan sát ở mặt đất. Lớp mây thấp được coi là một lớp liền từ đáy LCL lên thêm 1.4 km, chuyển tiếp mềm 0.25 km dưới đáy và 0.45 km trên đỉnh; w là phần tia cắt lớp mây đó (0..1), nên mức chặn dùng mây thô × w (ví dụ HCMC 28/1/0% × 0/1/0 → 1%). Bỏ điều kiện phụ thuộc mây cao/mây giữa.
- rain = curve(rainProb -> 0:1, 20:1, 50:0.78, 75:0.52, 95:0.30, 100:0.25) × curve(rain mm/h -> 0:1, 0.2:0.94, 0.5:0.82, 1:0.68, 2:0.52, 5:0.30, 15:0.15, 50:0.08); liên tục, không còn ngưỡng nhảy bậc 0.3 mm hay thưởng mưa quá khứ.
- hum -> 0:1, 60:1, 75:0.93, 90:0.78, 100:0.60
- vis -> 0:0.20, 2:0.35, 6:0.58, 12:0.83, 20:1, 30:1
- aod -> 0:0.90, 0.06:0.97, 0.15:1, 0.28:1, 0.4:0.88, 0.55:0.65, 0.8:0.35, 1.2:0.12
- aod null: bỏ AOD khỏi phép nhân và kéo điểm 12% về mức trung bình 50 (`raw = 0.5 + (product - 0.5) × 0.88`; điểm thấp được nâng nhẹ, điểm cao bị hạ nhẹ), phản ánh độ chắc chắn thấp thay vì mặc định không phạt.
- score = round(100 × clamp(product hoặc raw, 0.03, 0.99)); thang điểm: >= 85 rực lửa, 70-84 rất đẹp, 48-69 khá đẹp, 35-47 tạm được, < 35 khá nhạt; trời quang thường 25-35.
- `be/predictor.py` là bản mirror của công thức frontend (cùng hằng số, nội suy, trọng số tia và xử lý thiếu AOD).

## Web Push

- Payload: title `Hoàng hôn {score}/100 lúc {HH:MM}` (giờ địa phương), body là mô tả mức điểm, url `/`, tag `sunset-{unix sunset}`.
- `/api/check` gửi khi `sunset - 30 phút <= now < sunset` và `score >= 85`; dedupe bằng `last_sunset`; xóa endpoint nhận 404/410.
- VAPID: public key trong `index.html` const VAPID, private key trong env backend `VAPID_PRIVATE_KEY`; sinh cặp khóa bằng `be/vapid_keys.py`.
- Service worker hiển thị notification và focus/mở app khi bấm vào.

## Cấu trúc

- `index.html`: UI, scoring, gọi API, geolocation, đăng ký push.
- `service-worker.js`: push + notificationclick.
- `manifest.json`, `icon-192.png`, `badge-72.png`: tài nguyên PWA.
- `be/`: `server.py` (Flask API), `predictor.py` (solar/scoring/cron CLI), `vercel.json`, workflow GitHub Actions.

## API backend

- `GET /api/health` -> `{ok, subscribers}`
- `POST /api/save-subscription` body `{subscription, city, lat, lon}` -> upsert theo endpoint
- `POST /api/unsubscribe` body `{endpoint}`
- `POST /api/check` header `Authorization: Bearer $CRON_SECRET` -> kiểm tra và gửi push

## Chạy local

```bash
cd be
python3 -m pip install -r requirements.txt
python3 server.py
```

- Backend mặc định `http://localhost:8787`, dùng SQLite (`be/subscriptions.db`); nếu có `UPSTASH_REDIS_REST_URL` và `UPSTASH_REDIS_REST_TOKEN` (hoặc `KV_REST_API_URL` / `KV_REST_API_TOKEN`) thì dùng Redis REST.
- Frontend: `python3 -m http.server 4173` ở thư mục gốc; `index.html` meta `api-base` đang trỏ backend production `https://sunset2-be.vercel.app` (đổi thành `http://localhost:8787` nếu chạy backend local).
- Test điểm: `python3 be/predictor.py --lat 10.7769 --lon 106.7009`.

## Deploy

- Backend: import repo `be/` vào Vercel; Vercel tự nhận Flask `app` trong `server.py`; kết nối Upstash Redis (Vercel Marketplace) để có KV_REST_API_URL/KV_REST_API_TOKEN.
- Env backend: `VAPID_PRIVATE_KEY` (nội dung PEM), `VAPID_SUBJECT`, `CRON_SECRET`, `NOTIFY_MIN_SCORE=85`, `NOTIFY_MINUTES_BEFORE=30`; không bật `SUNSET_DEV` trên production.
- Frontend: host tĩnh HTTPS; đổi `index.html` meta `api-base` thành URL backend, giữ const VAPID khớp private key backend.
- Cron: GitHub repo backend -> Secrets `BACKEND_URL`, `CRON_SECRET`; workflow `*/10 * * * *` gọi `/api/check` (repo private có thể đổi `*/15`).
- Chi tiết backend: `be/README.md`.
