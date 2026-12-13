/**
 * Adapter voice — VieNeu-TTS (Apache-2.0) đứng sau interface này.
 * GĐ1: chỉ phát hiện môi trường (qua Electron IPC), CHƯA tạo voice thật.
 * GĐ2 sẽ nối synthesize() vào tiến trình Python chạy VieNeu trên máy người dùng.
 */
export interface VoiceSynthesizeRequest {
  text: string;
  /** File voice mẫu để clone (đường dẫn trong thư mục dự án) hoặc preset. */
  referenceAudioPath?: string;
  preset?: string;
}

export interface VoiceAdapter {
  readonly name: string;
  synthesize: (req: VoiceSynthesizeRequest) => Promise<{ audioPath: string }>;
}

export const vieneuAdapter: VoiceAdapter = {
  name: 'VieNeu-TTS',
  synthesize: async () => {
    throw new Error(
      'Tạo voice thật bằng VieNeu thuộc Giai đoạn 2. GĐ1 chỉ quản lý file voice mẫu và quy tắc giọng.',
    );
  },
};
