/** Cầu nối Electron (preload). Renderer không chạm đĩa trực tiếp. */
export interface EnvironmentReport {
  python: { found: boolean; version?: string; detail: string };
  ffmpeg: { found: boolean; version?: string; detail: string };
  vieneu: { found: boolean; detail: string };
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
  /** Kiểm tra môi trường thật trên máy (python/ffmpeg/VieNeu). */
  checkEnvironment: () => Promise<EnvironmentReport>;
}

declare global {
  interface Window {
    xuongPhim?: XuongPhimBridge;
  }
}

export function getBridge(): XuongPhimBridge | null {
  return typeof window !== 'undefined' && window.xuongPhim ? window.xuongPhim : null;
}
