# Xưởng Phim Canvas — app thật (Giai đoạn 1)

Màn làm việc dạng canvas để giữ **đồng nhất nhân vật và voice** xuyên suốt dự án phim AI:
mỗi nhân vật là một chuỗi **Ảnh tham chiếu → Voice → Quy tắc ngoại hình**, hội tụ vào
**Node Prompt → Node Video**, nơi app tự gom thành một "gói tạo video" duy nhất.

Đây là bản app thật chạy trên máy Windows của bạn, làm tiếp từ prototype Muse đã duyệt
ngày 13/12/2026.

## Cách chạy (chỉ cần bấm đúp)

1. Cài **Node.js bản LTS** từ https://nodejs.org (nếu máy chưa có — bấm Next tới hết).
2. Bấm đúp file **`chay-app.bat`** trong thư mục này.
   - Lần đầu, app tự cài thư viện (mất vài phút, cứ để cửa sổ đen chạy, đừng tắt).
   - Các lần sau mở nhanh hơn nhiều.
3. Cửa sổ app hiện ra là dùng được. Đóng cửa sổ app để thoát.

> Cửa sổ đen (Terminal) chỉ là nơi app in thông báo. Bạn không cần gõ lệnh gì cả.
> Nếu có lỗi, chụp màn hình cửa sổ đen gửi lại để sửa.

## Dùng thế nào

1. Bấm **+ Thêm chuỗi nhân vật** cho mỗi nhân vật; đặt tên ở panel bên phải
   (đổi tên một chỗ, cả chuỗi tự đổi theo).
2. **Node Ảnh**: tải ảnh tham chiếu của nhân vật từ máy.
3. **Node Voice**: tải file audio giọng mẫu, viết quy tắc cách nói/xưng hô + đặc điểm giọng.
4. **Node Quy tắc**: viết ngoại hình cố định — phần không bao giờ được đổi.
5. Nối dây bằng cách kéo từ cổng tròn bên phải node này sang cổng bên trái node kia:
   Ảnh → Voice → Quy tắc → Prompt → Video.
6. **Node Prompt**: viết style block (phong cách + camera) và prompt của cảnh.
7. Bấm **Node Video**: app tự biên dịch gói (prompt cuối + ảnh tham chiếu + voice +
   checklist cảnh báo mảnh còn thiếu). Bấm **Copy prompt cuối**, dán vào công cụ tạo
   video của bạn kèm ảnh tham chiếu và file voice mẫu.
8. Mọi thay đổi **tự lưu**. Bấm **Chọn thư mục dự án** để lưu vào thư mục thật trên máy
   (`project.json` + thư mục `assets/` chứa ảnh/voice). **Sao lưu dự án (JSON)** /
   **Nhập JSON** để mang dự án đi nơi khác.
9. Nút **Môi trường** kiểm tra thật Python / FFmpeg / VieNeu-TTS có trên máy bạn chưa
   (chuẩn bị cho Giai đoạn 2).

Dữ liệu **Bíp & Mầm** là dữ liệu mẫu, sửa/xóa thoải mái. Mẫu cố ý thiếu file voice để
bạn thấy checklist cảnh báo hoạt động.

## Giới hạn Giai đoạn 1 (nói rõ, không giả lập)

- **Chưa tự tạo voice**: Node Voice quản lý file giọng mẫu + quy tắc giọng.
  Tạo/lồng tiếng thật bằng VieNeu-TTS là Giai đoạn 2.
- **Chưa tự tạo/ghép video**: Node Video biên dịch gói + copy prompt (bán tự động —
  bạn dán vào công cụ tạo video, duyệt, lưu clip). Ghép clip + lồng voice + phụ đề
  bằng FFmpeg là Giai đoạn 2.
- Chạy bản web (`npm run dev`) thì dự án lưu trong trình duyệt; chạy bằng
  `chay-app.bat` (Electron) mới lưu vào thư mục thật và kiểm tra được môi trường máy.

## Lộ trình Giai đoạn 2

1. **VieNeu-TTS thật**: nhập thoại → tạo file voice theo giọng mẫu đã khóa của nhân vật
   (adapter đã có sẵn interface trong `src/adapters/voice.ts`).
2. **FFmpeg thật**: ghép các clip + lồng voice + phụ đề thành phim
   (interface trong `src/adapters/video.ts`).
3. **Hàng đợi video bán tự động**: mở tab công cụ tạo video ngay trong app
   (partition riêng như app Hội Đồng), app chuẩn bị gói, bạn dán/duyệt/lưu từng cảnh.

## Kiến trúc (cho người sửa code)

- **Electron** (shell Windows) + **React + TypeScript + Vite** + **@xyflow/react**
  (React Flow, MIT) cho canvas.
- Repo ngoài đứng sau adapter, không trộn code: VieNeu-TTS (Apache-2.0) ở
  `src/adapters/voice.ts`, FFmpeg (LGPL) ở `src/adapters/video.ts`. GĐ1 hai adapter
  chỉ phát hiện môi trường qua IPC + định nghĩa interface cho GĐ2.
- **Prompt compiler** là module domain thuần ở `src/domain/compiler.ts` (có test):
  Node Video gom mọi node thượng nguồn thành gói — đây là nguồn sự thật cho tính
  đồng nhất, thay vì copy tay từng mảnh.
- Renderer không chạm đĩa trực tiếp; mọi đọc/ghi file đi qua preload bridge
  (`electron/preload.cjs` → `electron/main.cjs`).

## Lệnh cho người quen Terminal

```bash
npm install     # cài thư viện (lần đầu)
npm run dev     # chạy bản web để xem nhanh giao diện
npm test        # chạy test prompt compiler + chuỗi nhân vật
npm run build   # kiểm tra type + đóng gói giao diện vào dist/
npm run app     # build rồi mở app Electron
```
