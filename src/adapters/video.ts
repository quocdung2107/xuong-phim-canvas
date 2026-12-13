/**
 * Adapter ghép video — FFmpeg (LGPL) đứng sau interface này.
 * GĐ1: chỉ phát hiện môi trường (qua Electron IPC), CHƯA ghép video thật.
 * Node Video ở GĐ1 chỉ biên dịch gói + copy prompt (bán tự động).
 * GĐ2 sẽ nối assemble() vào FFmpeg: ghép clip + lồng voice + phụ đề.
 */
export interface VideoAssembleRequest {
  clipPaths: string[];
  voicePath?: string;
  subtitlePath?: string;
  outputPath: string;
}

export interface VideoAdapter {
  readonly name: string;
  assemble: (req: VideoAssembleRequest) => Promise<{ outputPath: string }>;
}

export const ffmpegAdapter: VideoAdapter = {
  name: 'FFmpeg',
  assemble: async () => {
    throw new Error(
      'Ghép video bằng FFmpeg thuộc Giai đoạn 2. GĐ1 Node Video chỉ biên dịch gói và copy prompt.',
    );
  },
};
