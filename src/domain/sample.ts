import type { ProjectFile } from './types';

function placeholder(label: string, bg: string): string {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='320' height='220'><rect width='100%' height='100%' fill='${bg}'/><text x='50%' y='52%' font-size='28' fill='#fff' text-anchor='middle' font-family='sans-serif'>${label}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/** Dữ liệu mẫu — sửa/xóa thoải mái. Cố ý thiếu file voice để thấy checklist cảnh báo. */
export function sampleProject(): ProjectFile {
  return {
    version: 1,
    name: 'Dự án mẫu — Bíp & Mầm',
    nodes: [
      {
        id: 'img-bip', kind: 'image', position: { x: 0, y: 0 },
        data: {
          title: 'Thư mục ảnh — Bíp', characterId: 'char-bip', characterName: 'Bíp',
          images: [
            { name: 'bip-mat-truoc.svg', dataUrl: placeholder('Bíp — mặt trước', '#14532d') },
            { name: 'bip-toan-than.svg', dataUrl: placeholder('Bíp — toàn thân', '#166534') },
          ],
        },
      },
      {
        id: 'voice-bip', kind: 'voice', position: { x: 330, y: 0 },
        data: {
          title: 'Voice — Bíp', characterId: 'char-bip', characterName: 'Bíp', audio: null,
          speakingRules: 'Xưng "tớ", gọi đối diện là "cậu". Câu ngắn, hay đệm "bíp!" cuối câu khi vui.',
          voiceTraits: 'Giọng trẻ con, cao vừa, hơi rè kim loại nhẹ, nói nhanh khi phấn khích.',
        },
      },
      {
        id: 'rule-bip', kind: 'rule', position: { x: 660, y: 0 },
        data: {
          title: 'Quy tắc — Bíp', characterId: 'char-bip', characterName: 'Bíp',
          appearanceRules: 'Robot nhỏ cao ngang thắt lưng người, thân kim loại xám xanh, một mắt LED tròn màu vàng, ăng-ten cong trên đầu, không mặc quần áo.',
        },
      },
      {
        id: 'img-mam', kind: 'image', position: { x: 0, y: 340 },
        data: {
          title: 'Thư mục ảnh — Mầm', characterId: 'char-mam', characterName: 'Mầm',
          images: [
            { name: 'mam-mat-truoc.svg', dataUrl: placeholder('Mầm — mặt trước', '#831843') },
            { name: 'mam-toan-than.svg', dataUrl: placeholder('Mầm — toàn thân', '#9d174d') },
          ],
        },
      },
      {
        id: 'voice-mam', kind: 'voice', position: { x: 330, y: 340 },
        data: {
          title: 'Voice — Mầm', characterId: 'char-mam', characterName: 'Mầm', audio: null,
          speakingRules: 'Xưng "em", gọi Bíp là "anh Bíp". Nói chậm, hay hỏi lại khi chưa hiểu.',
          voiceTraits: 'Giọng bé gái trong, nhẹ, khoảng 8 tuổi, cười khúc khích khi vui.',
        },
      },
      {
        id: 'rule-mam', kind: 'rule', position: { x: 660, y: 340 },
        data: {
          title: 'Quy tắc — Mầm', characterId: 'char-mam', characterName: 'Mầm',
          appearanceRules: 'Cô bé tóc đen búi cao, một mầm lá xanh trên búi tóc, áo hồng pastel, quần ống rộng xanh sage, luôn đeo túi vải nhỏ bên hông.',
        },
      },
      {
        id: 'prompt-1', kind: 'prompt', position: { x: 1020, y: 170 },
        data: {
          title: 'Thư mục prompt',
          styleBlock: 'Feature-film 3D stylized animation, painterly hand-painted texture, 2.39:1, warm cinematic light, 10 seconds.',
          scenePrompt: 'Bíp và Mầm đứng trước cổng làng lúc hoàng hôn, Mầm chỉ tay về phía bầu trời, Bíp ngước nhìn theo, camera dolly-in chậm.',
        },
      },
      {
        id: 'video-1', kind: 'video', position: { x: 1380, y: 170 },
        data: { title: 'Tạo video tuỳ chỉnh', productionStatus: 'not-started', clip: null, keyframe: null },
      },
    ],
    edges: [
      { id: 'e1', source: 'img-bip', target: 'voice-bip' },
      { id: 'e2', source: 'voice-bip', target: 'rule-bip' },
      { id: 'e3', source: 'rule-bip', target: 'prompt-1' },
      { id: 'e4', source: 'img-mam', target: 'voice-mam' },
      { id: 'e5', source: 'voice-mam', target: 'rule-mam' },
      { id: 'e6', source: 'rule-mam', target: 'prompt-1' },
      { id: 'e7', source: 'prompt-1', target: 'video-1' },
    ],
  };
}
