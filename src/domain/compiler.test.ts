import { describe, expect, it } from 'vitest';
import { compileVideoPackage, upstreamNodes } from './compiler';
import { createCharacterChain, parseProject, renameCharacter, serializeProject } from './project';
import { sampleProject } from './sample';

describe('prompt compiler', () => {
  it('gom thượng nguồn gián tiếp và cảnh báo thiếu voice của dữ liệu mẫu', () => {
    const p = sampleProject();
    expect(upstreamNodes(p.nodes, p.edges, 'video-1')).toHaveLength(7);
    const pkg = compileVideoPackage(p.nodes, p.edges, 'video-1');
    expect(pkg.ready).toBe(false);
    expect(pkg.warnings).toContain('Bíp: chưa tải file voice mẫu.');
    expect(pkg.warnings).toContain('Mầm: chưa tải file voice mẫu.');
    expect(pkg.characters.map((c) => c.characterName).sort()).toEqual(['Bíp', 'Mầm']);
    expect(pkg.referenceImages).toHaveLength(4);
    expect(pkg.finalPrompt).toContain('[STYLE & CAMERA]');
    expect(pkg.finalPrompt).toContain('[CHARACTER: Bíp]');
    expect(pkg.finalPrompt).toContain('một mắt LED tròn màu vàng');
    expect(pkg.finalPrompt).toContain('[CONSISTENCY]');
  });

  it('sẵn sàng khi đủ ảnh + voice + quy tắc + prompt', () => {
    const p = sampleProject();
    const nodes = p.nodes.map((n) =>
      n.kind === 'voice'
        ? { ...n, data: { ...n.data, audio: { name: 'voice.wav', path: 'assets/voice.wav' } } }
        : n,
    );
    const pkg = compileVideoPackage(nodes, p.edges, 'video-1');
    expect(pkg.warnings).toEqual([]);
    expect(pkg.ready).toBe(true);
    expect(pkg.finalPrompt).toContain('Voice sample: assets/voice.wav');
  });

  it('cảnh báo khi chưa nối prompt/nhân vật', () => {
    const pkg = compileVideoPackage(
      [{ id: 'v', kind: 'video', position: { x: 0, y: 0 }, data: { title: 'Video' } }],
      [],
      'v',
    );
    expect(pkg.ready).toBe(false);
    expect(pkg.warnings.length).toBeGreaterThanOrEqual(2);
  });
});

describe('chuỗi nhân vật', () => {
  it('tạo 3 node đã nối dây và đổi tên áp dụng cả chuỗi', () => {
    const { nodes, edges } = createCharacterChain('Tý', { x: 0, y: 0 });
    expect(nodes.map((n) => n.kind)).toEqual(['image', 'voice', 'rule']);
    expect(edges).toHaveLength(2);
    const renamed = renameCharacter(nodes, nodes[0].data.characterId!, 'Tèo');
    expect(renamed.every((n) => n.data.characterName === 'Tèo')).toBe(true);
    expect(renamed[0].data.title).toContain('Tèo');
  });

  it('serialize/parse project round-trip', () => {
    const p = sampleProject();
    const parsed = parseProject(serializeProject(p.name, p.nodes, p.edges));
    expect(parsed.nodes).toHaveLength(p.nodes.length);
    expect(() => parseProject('{"x":1}')).toThrow();
  });
});
