import type { CanvasEdge, CanvasNode, ProjectFile } from './types';

let counter = 0;
export function newId(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter}`;
}

/** Tạo chuỗi nhân vật Ảnh → Voice → Quy tắc đã nối dây sẵn. */
export function createCharacterChain(
  characterName: string,
  origin: { x: number; y: number },
): { nodes: CanvasNode[]; edges: CanvasEdge[] } {
  const characterId = newId('char');
  const image: CanvasNode = {
    id: newId('image'),
    kind: 'image',
    position: { x: origin.x, y: origin.y },
    data: { title: `Thư mục ảnh — ${characterName}`, characterId, characterName, images: [] },
  };
  const voice: CanvasNode = {
    id: newId('voice'),
    kind: 'voice',
    position: { x: origin.x + 320, y: origin.y },
    data: {
      title: `Voice — ${characterName}`,
      characterId,
      characterName,
      audio: null,
      speakingRules: '',
      voiceTraits: '',
    },
  };
  const rule: CanvasNode = {
    id: newId('rule'),
    kind: 'rule',
    position: { x: origin.x + 640, y: origin.y },
    data: { title: `Quy tắc — ${characterName}`, characterId, characterName, appearanceRules: '' },
  };
  return {
    nodes: [image, voice, rule],
    edges: [
      { id: newId('edge'), source: image.id, target: voice.id },
      { id: newId('edge'), source: voice.id, target: rule.id },
    ],
  };
}

/** Đổi tên nhân vật áp dụng cho cả chuỗi (mọi node cùng characterId). */
export function renameCharacter(
  nodes: CanvasNode[],
  characterId: string,
  characterName: string,
): CanvasNode[] {
  return nodes.map((n) =>
    n.data.characterId === characterId
      ? {
          ...n,
          data: {
            ...n.data,
            characterName,
            title: n.data.title.replace(/—.*$/, `— ${characterName}`),
          },
        }
      : n,
  );
}

export function serializeProject(name: string, nodes: CanvasNode[], edges: CanvasEdge[]): string {
  const file: ProjectFile = { version: 1, name, nodes, edges };
  return JSON.stringify(file, null, 2);
}

export function parseProject(json: string): ProjectFile {
  const raw = JSON.parse(json) as Partial<ProjectFile>;
  if (!Array.isArray(raw.nodes) || !Array.isArray(raw.edges)) {
    throw new Error('File dự án không đúng định dạng (thiếu nodes/edges).');
  }
  return { version: 1, name: raw.name ?? 'Dự án phim', nodes: raw.nodes, edges: raw.edges };
}
