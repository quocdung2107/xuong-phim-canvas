import type { CanvasEdge, CanvasNode, MediaAsset } from './types';

export interface CharacterPackage {
  characterId: string;
  characterName: string;
  images: MediaAsset[];
  audio: MediaAsset | null;
  speakingRules: string;
  voiceTraits: string;
  appearanceRules: string;
}

export interface VideoPackage {
  ready: boolean;
  finalPrompt: string;
  characters: CharacterPackage[];
  referenceImages: { characterName: string; asset: MediaAsset }[];
  warnings: string[];
}

/** Mọi node thượng nguồn (nối dây dẫn tới node đích, kể cả gián tiếp). */
export function upstreamNodes(
  nodes: CanvasNode[],
  edges: CanvasEdge[],
  targetId: string,
): CanvasNode[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const seen = new Set<string>();
  const queue = [targetId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const edge of edges) {
      if (edge.target === current && !seen.has(edge.source)) {
        seen.add(edge.source);
        queue.push(edge.source);
      }
    }
  }
  return [...seen].map((id) => byId.get(id)).filter((n): n is CanvasNode => Boolean(n));
}

/**
 * Prompt compiler: gom style block + prompt cảnh + quy tắc cố định + quy tắc
 * voice của mọi nhân vật thượng nguồn thành một gói tạo video duy nhất.
 * Đây là nguồn sự thật cho tính đồng nhất — người dùng không copy tay từng mảnh.
 */
export function compileVideoPackage(
  nodes: CanvasNode[],
  edges: CanvasEdge[],
  videoNodeId: string,
): VideoPackage {
  const upstream = upstreamNodes(nodes, edges, videoNodeId);
  const warnings: string[] = [];

  const promptNodes = upstream.filter((n) => n.kind === 'prompt');
  if (promptNodes.length === 0) warnings.push('Chưa có Node Prompt nối vào Node Video.');

  // Gom theo nhân vật (characterId; node lẻ không có id thì gom theo tên/title)
  const charMap = new Map<string, CharacterPackage>();
  const ensureChar = (node: CanvasNode): CharacterPackage => {
    const key = node.data.characterId ?? `solo-${node.id}`;
    if (!charMap.has(key)) {
      charMap.set(key, {
        characterId: key,
        characterName: node.data.characterName?.trim() || 'Nhân vật chưa đặt tên',
        images: [],
        audio: null,
        speakingRules: '',
        voiceTraits: '',
        appearanceRules: '',
      });
    }
    const pkg = charMap.get(key)!;
    if (node.data.characterName?.trim()) pkg.characterName = node.data.characterName.trim();
    return pkg;
  };

  for (const node of upstream) {
    if (node.kind === 'image') ensureChar(node).images.push(...(node.data.images ?? []));
    if (node.kind === 'voice') {
      const pkg = ensureChar(node);
      if (node.data.audio) pkg.audio = node.data.audio;
      if (node.data.speakingRules?.trim()) pkg.speakingRules = node.data.speakingRules.trim();
      if (node.data.voiceTraits?.trim()) pkg.voiceTraits = node.data.voiceTraits.trim();
    }
    if (node.kind === 'rule') {
      const pkg = ensureChar(node);
      if (node.data.appearanceRules?.trim()) pkg.appearanceRules = node.data.appearanceRules.trim();
    }
  }

  const characters = [...charMap.values()];
  if (characters.length === 0) warnings.push('Chưa có chuỗi nhân vật nào nối vào Node Video.');

  for (const c of characters) {
    if (c.images.length === 0) warnings.push(`${c.characterName}: chưa có ảnh tham chiếu.`);
    if (!c.audio) warnings.push(`${c.characterName}: chưa tải file voice mẫu.`);
    if (!c.appearanceRules) warnings.push(`${c.characterName}: chưa có quy tắc ngoại hình cố định.`);
    if (!c.speakingRules && !c.voiceTraits)
      warnings.push(`${c.characterName}: chưa có quy tắc cách nói / đặc điểm giọng.`);
  }

  const sections: string[] = [];
  for (const p of promptNodes) {
    if (p.data.styleBlock?.trim()) sections.push(`[STYLE & CAMERA]\n${p.data.styleBlock.trim()}`);
    if (p.data.scenePrompt?.trim()) sections.push(`[SCENE]\n${p.data.scenePrompt.trim()}`);
  }
  for (const c of characters) {
    const lines = [`[CHARACTER: ${c.characterName}]`];
    if (c.appearanceRules) lines.push(`Fixed appearance (never change): ${c.appearanceRules}`);
    if (c.images.length > 0)
      lines.push(`Reference images: ${c.images.map((i) => i.path ?? i.name).join(', ')}`);
    if (c.speakingRules) lines.push(`Speaking rules: ${c.speakingRules}`);
    if (c.voiceTraits) lines.push(`Voice traits: ${c.voiceTraits}`);
    if (c.audio) lines.push(`Voice sample: ${c.audio.path ?? c.audio.name}`);
    sections.push(lines.join('\n'));
  }
  sections.push(
    '[CONSISTENCY]\nKeep every character identical to their reference images and fixed appearance rules in all frames. Do not redesign faces, outfits, colors or proportions.',
  );

  return {
    ready: warnings.length === 0,
    finalPrompt: sections.join('\n\n'),
    characters,
    referenceImages: characters.flatMap((c) =>
      c.images.map((asset) => ({ characterName: c.characterName, asset })),
    ),
    warnings,
  };
}
