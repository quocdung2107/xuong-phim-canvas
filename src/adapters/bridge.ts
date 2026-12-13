import type { MediaAsset } from '../domain/types';

/** Cầu nối Electron (preload). Renderer không chạm đĩa trực tiếp. */
export interface EnvironmentReport {
  python: { found: boolean; version?: string; detail: string };
  ffmpeg: { found: boolean; version?: string; detail: string };
  vieneu: { found: boolean; detail: string };
}

export interface ExportPackageRequest {
  /** Tên thư mục gói, ví dụ ten-canh-video-1 */
  packageName: string;
  prompt: string;
  guide: string;
  images: MediaAsset[];
  voices: MediaAsset[];
}

export interface FfmpegResult {
  /** Đường dẫn tương đối trong thư mục dự án. */
  path: string;
  /** Đường dẫn tuyệt đối trên máy. */
  absolutePath: string;
  /** data URL để xem preview ngay (clip keyframe 10 giây). */
  dataUrl?: string;
  logTail: string;
}

export interface XuongPhimBridge {
  isElectron: true;
  /** Mở hộp thoại chọn thư mục dự án; trả đường dẫn hoặc null nếu hủy. */
  openProjectDir: () => Promise<string | null>;
  /** Ghi project.json vào thư mục dự án. */
  saveProject: (dir: string, json: string) => Promise<void>;
  /** Đọc project.json trong thư mục; null nếu chưa có. */
  loadProject: (dir: string) => Promise<string | null>;
  /** Copy asset (data URL) vào assets/ của dự án; trả đường dẫn tương đối. */
  saveAsset: (dir: string, fileName: string, dataUrl: string) => Promise<string>;
  /** Đọc asset trong dự án thành data URL để preview (clip đã lưu theo path). */
  readAsset: (dir: string, relativePath: string) => Promise<string | null>;
  /** Kiểm tra môi trường thật trên máy (python/ffmpeg/VieNeu). */
  checkEnvironment: () => Promise<EnvironmentReport>;
  /** Xuất gói tạo video vào <dự án>/goi-tao-video/<packageName>/. */
  exportPackage: (
    dir: string,
    req: ExportPackageRequest,
  ) => Promise<{ dir: string; files: string[] }>;
  /**
   * Tạo clip local từ ảnh keyframe bằng FFmpeg (zoompan dolly chậm 10 giây
   * + voice mẫu nối tuần tự). Ghi vào assets/output/, trả path + preview.
   */
  createKeyframeClip: (
    dir: string,
    req: { image: MediaAsset; voices: MediaAsset[]; outputName: string; durationSec?: number },
  ) => Promise<FfmpegResult>;
  /** Ghép các clip thành output/phim-hoan-chinh.mp4 bằng FFmpeg thật. */
  assembleFilm: (dir: string, clips: MediaAsset[]) => Promise<FfmpegResult>;
  /** Nhận tiến trình FFmpeg (dòng log) trong lúc chạy; trả hàm hủy đăng ký. */
  onFfmpegProgress: (cb: (line: string) => void) => () => void;
}

declare global {
  interface Window {
    xuongPhim?: XuongPhimBridge;
  }
}

export function getBridge(): XuongPhimBridge | null {
  return typeof window !== 'undefined' && window.xuongPhim ? window.xuongPhim : null;
}
