/**
 * Adapter ghép video — FFmpeg (LGPL) đứng sau interface này.
 * GĐ2: FFmpeg chạy thật trong Electron main process (electron/ffmpeg.cjs)
 * qua bridge: tạo clip từ ảnh keyframe (zoompan + voice) và ghép phim.
 * Bản web không có FFmpeg — UI báo rõ cần app Electron, không giả lập.
 */
export interface VideoAssembleRequest {
  clipPaths: string[];
  outputPath: string;
}

export interface VideoAdapter {
  readonly name: string;
}

export const ffmpegAdapter: VideoAdapter = { name: 'FFmpeg' };
