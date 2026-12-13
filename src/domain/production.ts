import { compileVideoPackage } from './compiler';
import type { CanvasEdge, CanvasNode, ProductionStatus } from './types';

export const PRODUCTION_META: Record<ProductionStatus, { label: string; color: string }> = {
  'not-started': { label: 'Chưa tạo', color: '#94a3b8' },
  waiting: { label: 'Đang chờ tạo', color: '#facc15' },
  'has-clip': { label: 'Đã có clip', color: '#22c55e' },
  error: { label: 'Lỗi', color: '#ef4444' },
};

export function productionStatus(node: CanvasNode): ProductionStatus {
  if (node.data.clip) return 'has-clip';
  return node.data.productionStatus ?? 'not-started';
}

export interface QueueEntry {
  node: CanvasNode;
  status: ProductionStatus;
  ready: boolean;
  warnings: string[];
  clipName: string | null;
}

/** Hàng đợi cảnh: mọi Node Video, thứ tự trái -> phải rồi trên -> dưới. */
export function videoQueue(nodes: CanvasNode[], edges: CanvasEdge[]): QueueEntry[] {
  return nodes
    .filter((n) => n.kind === 'video')
    .sort((a, b) => a.position.x - b.position.x || a.position.y - b.position.y)
    .map((node) => {
      const pkg = compileVideoPackage(nodes, edges, node.id);
      return {
        node,
        status: productionStatus(node),
        ready: pkg.ready,
        warnings: pkg.warnings,
        clipName: node.data.clip?.path ?? node.data.clip?.name ?? null,
      };
    });
}

/** Clip để ghép phim, theo thứ tự trái -> phải (position.x, rồi y). */
export function orderedClips(nodes: CanvasNode[]): CanvasNode[] {
  return nodes
    .filter((n) => n.kind === 'video' && n.data.clip)
    .sort((a, b) => a.position.x - b.position.x || a.position.y - b.position.y);
}
