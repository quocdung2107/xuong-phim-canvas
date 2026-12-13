export type NodeKind = 'image' | 'voice' | 'rule' | 'prompt' | 'video';

export interface MediaAsset {
  name: string;
  /** data URL để xem ngay trong UI (web + Electron). */
  dataUrl?: string;
  /** Đường dẫn tương đối trong thư mục dự án Electron, ví dụ assets/bip-01.png */
  path?: string;
}

export type ProductionStatus = 'not-started' | 'waiting' | 'has-clip' | 'error';

export interface CanvasNodeData {
  title: string;
  /** Id chuỗi nhân vật; 3 node Ảnh/Voice/Quy tắc của cùng nhân vật dùng chung id này. */
  characterId?: string;
  characterName?: string;
  images?: MediaAsset[];
  audio?: MediaAsset | null;
  speakingRules?: string;
  voiceTraits?: string;
  appearanceRules?: string;
  styleBlock?: string;
  scenePrompt?: string;
  /** Node Video: trạng thái sản xuất (GĐ2). */
  productionStatus?: ProductionStatus;
  productionNote?: string;
  /** Node Video: clip kết quả đã gắn (tải từ máy hoặc FFmpeg tạo từ keyframe). */
  clip?: MediaAsset | null;
  /** Node Video: ảnh keyframe đã chọn/tải lên để tạo clip local bằng FFmpeg. */
  keyframe?: MediaAsset | null;
  [key: string]: unknown;
}

export interface CanvasNode {
  id: string;
  kind: NodeKind;
  position: { x: number; y: number };
  data: CanvasNodeData;
}

export interface CanvasEdge {
  id: string;
  source: string;
  target: string;
}

export interface ProjectFile {
  version: 1;
  name: string;
  nodes: CanvasNode[];
  edges: CanvasEdge[];
}

export const NODE_META: Record<NodeKind, { label: string; color: string }> = {
  image: { label: 'Node Ảnh', color: '#22c55e' },
  prompt: { label: 'Node Prompt', color: '#a855f7' },
  rule: { label: 'Node Quy tắc', color: '#eab308' },
  voice: { label: 'Node Voice', color: '#38bdf8' },
  video: { label: 'Node Video', color: '#ef4444' },
};
