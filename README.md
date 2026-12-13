# Xưởng Phim Canvas — app thật (Giai đoạn 2)

Màn làm việc dạng canvas để giữ **đồng nhất nhân vật và voice** xuyên suốt dự án phim AI:
mỗi nhân vật là một chuỗi **Ảnh tham chiếu → Voice → Quy tắc ngoại hình**, hội tụ vào
**Node Prompt → Node Video**, nơi app tự gom thành một "gói tạo video" duy nhất —
và từ GĐ2, đi tiếp tới **clip thật và phim hoàn chỉnh** ngay trong app.

## Cách chạy (chỉ cần bấm đúp)

1. Cài **Node.js bản LTS** từ https://nodejs.org (nếu máy chưa có).
2. Bấm đúp **`chay-app.bat`**. Lần đầu app tự cài thư viện; nếu Electron chưa tải
   được file chạy, file bat tự tải lại qua 3 cách. `chay-ban-web.bat` là bản web dự phòng.
3. Để tạo/ghép clip cần thêm **FFmpeg** trên máy: mở PowerShell gõ
   `winget install Gyan.FFmpeg`, xong mở lại app, bấm nút **Môi trường** kiểm tra.

## Video đầu tiên — từng bước (không cần AI video)

1. Bấm **Chọn thư mục dự án**, chọn/tạo một thư mục trống cho dự án phim.
2. Thêm chuỗi nhân vật, tải ảnh tham chiếu (PNG/JPG), file voice mẫu, viết quy tắc.
   Hoặc **Nhập JSON** bộ file mẫu test để có sẵn Bíp & Mầm đủ file.
3. Nối dây Ảnh → Voice → Quy tắc → Prompt → Video; viết style block + prompt cảnh.
4. Bấm **Node Video** → chọn ảnh keyframe (bấm vào ảnh tham chiếu, hoặc tải ảnh riêng)
   → bấm **Tạo clip từ ảnh keyframe bằng FFmpeg**.
   App tạo clip **10 giây** zoom/dolly chậm 1280×720, gắn voice mẫu của các nhân vật
   nối tuần tự làm tiếng, lưu vào `assets/output/`, tự gắn clip vào node và chuyển
   trạng thái **Đã có clip**. Xem preview ngay trong panel.
5. Thêm cảnh: thêm Node Video nữa (kéo vị trí trái → phải theo thứ tự phim),
   lặp lại bước 4 cho từng cảnh.
6. Bấm **Hàng đợi** xem mọi cảnh + trạng thái + mảnh còn thiếu, bấm tên cảnh để nhảy tới.
7. Bấm **Ghép phim bằng FFmpeg**: app nối mọi clip đã gắn theo thứ tự trái → phải
   thành `output/phim-hoan-chinh.mp4` trong thư mục dự án.

## Đường AI video ngoài (bán tự động)

1. Bấm Node Video → **Xuất gói tạo video**: app ghi vào
   `goi-tao-video/<tên cảnh>/` gồm `prompt.txt`, `huong-dan.txt`,
   thư mục `anh-tham-chieu/` và `voice/`.
2. Mang gói sang công cụ tạo video của bạn (Meta AI / Kling / Flow...):
   đính kèm ảnh tham chiếu, dán prompt, tạo clip, tải về.
3. Quay lại app, Node Video → **gắn clip kết quả** (mp4/webm): xem preview,
   trạng thái tự thành Đã có clip, rồi ghép phim như bước 7 ở trên.

## Trạng thái sản xuất

Mỗi Node Video có trạng thái **Chưa tạo / Đang chờ tạo / Đã có clip / Lỗi**
(hiện badge trên node, sửa được trong panel). Xuất gói xong tự chuyển Đang chờ tạo;
gắn/tạo clip xong tự thành Đã có clip; FFmpeg lỗi thì trạng thái Lỗi kèm lý do.

## Lưu ý thật (không giả lập)

- Tạo clip keyframe + ghép phim là **FFmpeg thật** chạy trên máy bạn; thiếu FFmpeg
  app báo rõ và hướng dẫn cài, không chạy giả. Bản web không có FFmpeg/thư mục dự án:
  chỉ biên dịch gói, copy/tải prompt.txt và gắn clip xem preview (clip lớn >20MB
  lưu trong trình duyệt dễ đầy — nên dùng app Electron).
- Clip keyframe là ảnh tĩnh chuyển động zoom + voice — không phải AI video chuyển
  động nhân vật. Muốn nhân vật cử động thật thì dùng đường AI video ngoài ở trên.
- Tạo voice mới bằng VieNeu-TTS vẫn là giai đoạn sau; hiện app dùng file voice mẫu
  bạn tải lên.
- Mọi thay đổi tự lưu vào `project.json` + `assets/` trong thư mục dự án.

## Kiến trúc (cho người sửa code)

- **Electron** + **React + TypeScript + Vite** + **@xyflow/react** (React Flow, MIT).
- **Prompt compiler** domain thuần `src/domain/compiler.ts`; trạng thái/hàng đợi/thứ tự
  clip ở `src/domain/production.ts` (đều có test).
- **FFmpeg** (LGPL) chạy trong main process `electron/ffmpeg.cjs` qua preload bridge:
  `createKeyframeClip` (zoompan + concat voice), `assembleFilm` (chuẩn hóa 1280×720
  25fps, re-encode, clip không tiếng được đệm im lặng), `exportPackage`.
- Renderer không chạm đĩa trực tiếp; mọi đọc/ghi qua `electron/preload.cjs`.

## Lệnh cho người quen Terminal

```bash
npm install     # cài thư viện (lần đầu)
npm run dev     # chạy bản web để xem nhanh giao diện
npm test        # test compiler + chuỗi nhân vật + sản xuất GĐ2
npm run build   # kiểm tra type + đóng gói giao diện vào dist/
npm run app     # build rồi mở app Electron
```
