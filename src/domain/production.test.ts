import { describe, expect, it } from 'vitest';
import { orderedClips, productionStatus, videoQueue } from './production';
import { sampleProject } from './sample';
import type { CanvasNode } from './types';

const video = (id: string, x: number, y: number, extra: object = {}): CanvasNode => ({
  id, kind: 'video', position: { x, y }, data: { title: id, ...extra },
});

describe('sản xuất video GĐ2', () => {
  it('trạng thái mặc định chưa tạo; có clip thì luôn đã có clip', () => {
    expect(productionStatus(video('a', 0, 0))).toBe('not-started');
    expect(productionStatus(video('b', 0, 0, { productionStatus: 'waiting' }))).toBe('waiting');
    expect(
      productionStatus(video('c', 0, 0, { productionStatus: 'error', clip: { name: 'c.mp4' } })),
    ).toBe('has-clip');
  });

  it('hàng đợi và thứ tự ghép clip theo trái -> phải', () => {
    const nodes = [
      video('v2', 500, 0, { clip: { name: '2.mp4' } }),
      video('v1', 100, 300, { clip: { name: '1.mp4' } }),
      video('v3', 100, 0),
    ];
    expect(videoQueue(nodes, []).map((e) => e.node.id)).toEqual(['v3', 'v1', 'v2']);
    expect(orderedClips(nodes).map((n) => n.data.clip?.name)).toEqual(['1.mp4', '2.mp4']);
  });

  it('hàng đợi mang theo cảnh báo thiếu của gói', () => {
    const p = sampleProject();
    const q = videoQueue(p.nodes, p.edges);
    expect(q).toHaveLength(1);
    expect(q[0].ready).toBe(false);
    expect(q[0].warnings).toContain('Bíp: chưa tải file voice mẫu.');
  });
});
