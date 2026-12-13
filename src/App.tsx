import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  applyEdgeChanges,
  applyNodeChanges,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
  type NodeProps,
} from '@xyflow/react';
import { compileVideoPackage } from './domain/compiler';
import { createCharacterChain, newId, parseProject, renameCharacter, serializeProject } from './domain/project';
import { sampleProject } from './domain/sample';
import { NODE_META, type CanvasEdge, type CanvasNode, type MediaAsset, type NodeKind, type ProductionStatus } from './domain/types';
import { PRODUCTION_META, orderedClips, productionStatus, videoQueue } from './domain/production';
import { getBridge, type EnvironmentReport } from './adapters/bridge';

const LS_KEY = 'xuong-phim-canvas-project-v1';

type FlowData = CanvasNode['data'] & { kind: NodeKind };
type FlowNode = Node<FlowData>;

function summary(node: CanvasNode): string {
  const d = node.data;
  switch (node.kind) {
    case 'image':
      return d.images?.length ? `${d.images.length} ảnh tham chiếu` : 'Chưa có ảnh — bấm để tải lên';
    case 'voice':
      return [d.audio ? `Voice mẫu: ${d.audio.name}` : 'Chưa tải file voice mẫu', d.voiceTraits]
        .filter(Boolean)
        .join('\n');
    case 'rule':
      return d.appearanceRules || 'Chưa viết quy tắc ngoại hình cố định';
    case 'prompt':
      return d.scenePrompt || 'Chưa viết prompt cảnh';
    case 'video':
      return d.clip
        ? `Clip: ${d.clip.path ?? d.clip.name}`
        : 'Bấm để xem gói, tạo clip từ keyframe hoặc gắn clip kết quả';
  }
}

function CanvasNodeCard({ data, selected }: NodeProps<FlowNode>) {
  const meta = NODE_META[data.kind];
  return (
    <div className={`node-card${selected ? ' selected' : ''}`} style={{ borderColor: meta.color }}>
      <Handle type="target" position={Position.Left} style={{ background: meta.color }} />
      <div className="node-kind" style={{ color: meta.color }}>{meta.label}</div>
      <div className="node-title">{data.title}</div>
      {data.kind === 'video' && (
        <span
          className="status-badge"
          style={{ color: PRODUCTION_META[productionStatus({ id: '', kind: 'video', position: { x: 0, y: 0 }, data })].color,
                   borderColor: PRODUCTION_META[productionStatus({ id: '', kind: 'video', position: { x: 0, y: 0 }, data })].color }}
        >
          {PRODUCTION_META[productionStatus({ id: '', kind: 'video', position: { x: 0, y: 0 }, data })].label}
        </span>
      )}
      {data.kind === 'image' && data.images && data.images.length > 0 && (
        <div className="thumbs">
          {data.images.slice(0, 4).map((img, i) =>
            img.dataUrl ? <img key={i} src={img.dataUrl} alt={img.name} /> : null,
          )}
        </div>
      )}
      <div className="node-summary">
        {summary({ id: '', kind: data.kind, position: { x: 0, y: 0 }, data })}
      </div>
      <Handle type="source" position={Position.Right} style={{ background: meta.color }} />
    </div>
  );
}

const nodeTypes = { canvas: CanvasNodeCard };

function loadInitial(): { name: string; nodes: CanvasNode[]; edges: CanvasEdge[] } {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const p = parseProject(raw);
      return { name: p.name, nodes: p.nodes, edges: p.edges };
    }
  } catch {
    /* dữ liệu hỏng -> dùng mẫu */
  }
  const s = sampleProject();
  return { name: s.name, nodes: s.nodes, edges: s.edges };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const initial = useMemo(loadInitial, []);
  const [projectName, setProjectName] = useState(initial.name);
  const [nodes, setNodes] = useState<CanvasNode[]>(initial.nodes);
  const [edges, setEdges] = useState<CanvasEdge[]>(initial.edges);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string>('');
  const [projectDir, setProjectDir] = useState<string | null>(null);
  const [showEnv, setShowEnv] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const [busy, setBusy] = useState('');
  const [ffmpegLine, setFfmpegLine] = useState('');
  const [clipPreviews, setClipPreviews] = useState<Record<string, string>>({});
  const [env, setEnv] = useState<EnvironmentReport | null>(null);
  const [envBusy, setEnvBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [measured, setMeasured] = useState<Record<string, { width: number; height: number }>>({});
  const [fitKey, setFitKey] = useState(0);
  const importRef = useRef<HTMLInputElement>(null);
  const bridge = getBridge();
  const firstSave = useRef(true);

  const selected = nodes.find((n) => n.id === selectedId) ?? null;

  // Tự lưu: localStorage luôn luôn; Electron + đã chọn thư mục thì ghi project.json
  useEffect(() => {
    const json = serializeProject(projectName, nodes, edges);
    const t = setTimeout(async () => {
      try {
        localStorage.setItem(LS_KEY, json);
        if (bridge && projectDir) await bridge.saveProject(projectDir, json);
        setSavedAt(new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }));
      } catch (e) {
        setNotice(`Lưu thất bại: ${e instanceof Error ? e.message : String(e)}`);
      }
      firstSave.current = false;
    }, 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectName, nodes, edges, projectDir]);

  const flowNodes: FlowNode[] = useMemo(
    () =>
      nodes.map((n) => ({
        id: n.id,
        type: 'canvas',
        position: n.position,
        selected: n.id === selectedId,
        measured: measured[n.id],
        data: { ...n.data, kind: n.kind },
      })),
    [nodes, selectedId, measured],
  );

  const flowEdges: Edge[] = useMemo(
    () =>
      edges.map((e) => {
        const source = nodes.find((n) => n.id === e.source);
        const color = source ? NODE_META[source.kind].color : '#64748b';
        return {
          id: e.id,
          source: e.source,
          target: e.target,
          animated: true,
          style: { stroke: color, strokeWidth: 2, strokeDasharray: '6 4' },
        };
      }),
    [edges, nodes],
  );

  const onNodesChange = useCallback((changes: NodeChange<FlowNode>[]) => {
    setNodes((prev) => {
      const flow = prev.map((n) => ({
        id: n.id, type: 'canvas', position: n.position, data: { ...n.data, kind: n.kind },
      })) as FlowNode[];
      const next = applyNodeChanges(changes, flow);
      const posById = new Map(next.map((n) => [n.id, n.position]));
      return prev
        .filter((n) => posById.has(n.id))
        .map((n) => ({ ...n, position: posById.get(n.id)! }));
    });
    for (const c of changes) {
      if (c.type === 'dimensions' && c.dimensions) {
        const { width, height } = c.dimensions;
        setMeasured((prev) =>
          prev[c.id]?.width === width && prev[c.id]?.height === height
            ? prev
            : { ...prev, [c.id]: { width, height } },
        );
      }
      if (c.type === 'remove') {
        setEdges((prev) => prev.filter((e) => e.source !== c.id && e.target !== c.id));
        setSelectedId((cur) => (cur === c.id ? null : cur));
      }
    }
  }, []);

  const onEdgesChange = useCallback((changes: EdgeChange[]) => {
    setEdges((prev) => {
      const next = applyEdgeChanges(changes, prev as Edge[]);
      return next.map((e) => ({ id: e.id, source: e.source, target: e.target }));
    });
  }, []);

  const onConnect = useCallback((conn: Connection) => {
    if (!conn.source || !conn.target || conn.source === conn.target) return;
    setEdges((prev) =>
      prev.some((e) => e.source === conn.source && e.target === conn.target)
        ? prev
        : [...prev, { id: newId('edge'), source: conn.source!, target: conn.target! }],
    );
  }, []);

  const patchNode = useCallback((id: string, patch: Partial<CanvasNode['data']>) => {
    setNodes((prev) => prev.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)));
  }, []);

  const addNode = (kind: NodeKind) => {
    const id = newId(kind);
    const offset = (nodes.length % 6) * 40;
    const titles: Record<NodeKind, string> = {
      image: 'Thư mục ảnh', voice: 'Voice nhân vật', rule: 'Quy tắc nhân vật',
      prompt: 'Thư mục prompt', video: 'Tạo video tuỳ chỉnh',
    };
    setNodes((prev) => [
      ...prev,
      {
        id, kind, position: { x: 240 + offset, y: 200 + offset },
        data: {
          title: titles[kind], images: [], audio: null, speakingRules: '', voiceTraits: '',
          appearanceRules: '', styleBlock: '', scenePrompt: '', productionStatus: 'not-started', clip: null, keyframe: null,
        },
      },
    ]);
    setSelectedId(id);
    setTimeout(() => setFitKey((k) => k + 1), 60);
  };

  const addChain = () => {
    const count = new Set(nodes.map((n) => n.data.characterId).filter(Boolean)).size;
    const { nodes: chainNodes, edges: chainEdges } = createCharacterChain(
      `Nhân vật ${count + 1}`,
      { x: 0, y: count * 340 },
    );
    setNodes((prev) => [...prev, ...chainNodes]);
    setEdges((prev) => [...prev, ...chainEdges]);
    setSelectedId(chainNodes[2].id);
    setNotice('Đã thêm chuỗi nhân vật — đổi tên ở panel bên phải, cả chuỗi tự đổi theo.');
    setTimeout(() => setFitKey((k) => k + 1), 60);
  };

  const deleteSelected = () => {
    if (!selected) return;
    setNodes((prev) => prev.filter((n) => n.id !== selected.id));
    setEdges((prev) => prev.filter((e) => e.source !== selected.id && e.target !== selected.id));
    setSelectedId(null);
  };

  const handleAsset = async (file: File): Promise<MediaAsset> => {
    const dataUrl = await readFileAsDataUrl(file);
    const asset: MediaAsset = { name: file.name, dataUrl };
    if (bridge && projectDir) {
      asset.path = await bridge.saveAsset(projectDir, file.name, dataUrl);
    }
    return asset;
  };

  const exportJson = () => {
    const blob = new Blob([serializeProject(projectName, nodes, edges)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'xuong-phim-project.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJson = async (file: File) => {
    try {
      const p = parseProject(await file.text());
      setProjectName(p.name);
      setNodes(p.nodes);
      setEdges(p.edges);
      setSelectedId(null);
      setNotice('Đã nhập dự án từ file JSON.');
    } catch (e) {
      setNotice(`Nhập thất bại: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const openProjectDir = async () => {
    if (!bridge) return;
    const dir = await bridge.openProjectDir();
    if (!dir) return;
    const existing = await bridge.loadProject(dir);
    if (existing) {
      try {
        const p = parseProject(existing);
        setProjectName(p.name);
        setNodes(p.nodes);
        setEdges(p.edges);
        setNotice(`Đã mở dự án trong thư mục: ${dir}`);
      } catch {
        setNotice('Thư mục có project.json nhưng không đọc được — giữ nguyên dự án hiện tại.');
      }
    } else {
      setNotice(`Thư mục dự án: ${dir} — từ giờ tự lưu vào project.json + assets/ tại đây.`);
    }
    setProjectDir(dir);
  };

  const checkEnv = async () => {
    setShowEnv(true);
    if (!bridge) return;
    setEnvBusy(true);
    try {
      setEnv(await bridge.checkEnvironment());
    } finally {
      setEnvBusy(false);
    }
  };

  const videoPackage = useMemo(
    () => (selected?.kind === 'video' ? compileVideoPackage(nodes, edges, selected.id) : null),
    [nodes, edges, selected],
  );

  const copyPrompt = async () => {
    if (!videoPackage) return;
    try {
      await navigator.clipboard.writeText(videoPackage.finalPrompt);
      setNotice('Đã copy prompt cuối — dán vào công cụ tạo video của bạn kèm ảnh tham chiếu.');
    } catch {
      setNotice('Không copy tự động được — hãy bôi đen đoạn prompt và copy tay.');
    }
  };

  const requireProjectDir = (): string | null => {
    if (!bridge) {
      setNotice('Tính năng này cần app Electron (chay-app.bat) — bản web không chạy FFmpeg/ghi thư mục được.');
      return null;
    }
    if (!projectDir) {
      setNotice('Hãy bấm "Chọn thư mục dự án" trước để app biết ghi file vào đâu.');
      return null;
    }
    return projectDir;
  };

  const runFfmpeg = async (label: string, fn: () => Promise<void>) => {
    if (!bridge) return;
    setBusy(label);
    setFfmpegLine('');
    const off = bridge.onFfmpegProgress((line) => setFfmpegLine(line));
    try {
      await fn();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setNotice(`${label} thất bại: ${msg}`);
      if (selected?.kind === 'video') {
        patchNode(selected.id, { productionStatus: 'error', productionNote: msg.slice(0, 300) });
      }
    } finally {
      off();
      setBusy('');
    }
  };

  const attachClip = async (file: File) => {
    if (!selected) return;
    if (file.size > 20 * 1024 * 1024 && !bridge) {
      setNotice('Clip lớn hơn 20MB: bản web lưu trong trình duyệt dễ đầy. Nên dùng app Electron + thư mục dự án.');
    }
    const dataUrl = await readFileAsDataUrl(file);
    let clip: MediaAsset = { name: file.name, dataUrl };
    if (bridge && projectDir) {
      const path = await bridge.saveAsset(projectDir, file.name, dataUrl);
      clip = { name: file.name, path };
    }
    setClipPreviews((prev) => ({ ...prev, [selected.id]: dataUrl }));
    patchNode(selected.id, { clip, productionStatus: 'has-clip', productionNote: '' });
    setNotice(`Đã gắn clip "${file.name}" — trạng thái: Đã có clip.`);
  };

  const exportPackage = async () => {
    if (!selected || !videoPackage) return;
    const guide = [
      'HƯỚNG DẪN TẠO VIDEO TỪ GÓI NÀY',
      '1. Mở công cụ tạo video của bạn (Meta AI / Kling / Flow...).',
      '2. Đính kèm các ảnh trong thư mục anh-tham-chieu/ làm ảnh tham chiếu nhân vật.',
      '3. Dán toàn bộ nội dung prompt.txt vào ô prompt.',
      '4. Nếu công cụ hỗ trợ voice mẫu/lồng tiếng, dùng file trong thư mục voice/.',
      '5. Tạo clip, tải về, rồi quay lại Xưởng Phim Canvas: bấm Node Video -> Gắn clip kết quả.',
      'Cách không cần AI video: trong Node Video bấm "Tạo clip từ ảnh keyframe bằng FFmpeg".',
    ].join('\n');
    if (!bridge || !projectDir) {
      const blob = new Blob([videoPackage.finalPrompt], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'prompt.txt';
      a.click();
      URL.revokeObjectURL(url);
      setNotice('Bản web/chưa chọn thư mục dự án: đã tải prompt.txt. Chạy app Electron + chọn thư mục dự án để xuất trọn gói kèm ảnh/voice.');
      return;
    }
    try {
      const voices = videoPackage.characters.map((c) => c.audio).filter((a): a is MediaAsset => Boolean(a));
      const res = await bridge.exportPackage(projectDir, {
        packageName: `${selected.data.title}-${selected.id}`,
        prompt: videoPackage.finalPrompt,
        guide,
        images: videoPackage.referenceImages.map((r) => r.asset),
        voices,
      });
      patchNode(selected.id, { productionStatus: selected.data.clip ? 'has-clip' : 'waiting' });
      setNotice(`Đã xuất gói tạo video tại: ${res.dir} (${res.files.join(', ')})`);
    } catch (e) {
      setNotice(`Xuất gói thất bại: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const createKeyframeClip = async () => {
    if (!selected || !videoPackage) return;
    const dir = requireProjectDir();
    if (!dir || !bridge) return;
    const image = selected.data.keyframe ?? videoPackage.referenceImages[0]?.asset;
    if (!image) {
      setNotice('Chưa có ảnh keyframe: tải ảnh tham chiếu vào Node Ảnh hoặc tải keyframe riêng trong panel này.');
      return;
    }
    const voices = videoPackage.characters.map((c) => c.audio).filter((a): a is MediaAsset => Boolean(a));
    await runFfmpeg('Tạo clip từ keyframe', async () => {
      const res = await bridge.createKeyframeClip(dir, {
        image,
        voices,
        outputName: `clip-${selected.id}.mp4`,
        durationSec: 10,
      });
      if (res.dataUrl) setClipPreviews((prev) => ({ ...prev, [selected.id]: res.dataUrl! }));
      patchNode(selected.id, {
        clip: { name: `clip-${selected.id}.mp4`, path: res.path },
        productionStatus: 'has-clip',
        productionNote: '',
      });
      setNotice(`Đã tạo clip 10 giây từ keyframe: ${res.absolutePath}`);
    });
  };

  const assembleFilm = async () => {
    const dir = requireProjectDir();
    if (!dir || !bridge) return;
    const clips = orderedClips(nodes);
    if (clips.length === 0) {
      setNotice('Chưa có Node Video nào đã gắn clip. Tạo/gắn clip cho ít nhất 1 cảnh trước khi ghép phim.');
      return;
    }
    await runFfmpeg('Ghép phim bằng FFmpeg', async () => {
      const res = await bridge.assembleFilm(dir, clips.map((n) => n.data.clip!));
      setNotice(`Đã ghép ${clips.length} clip thành phim: ${res.absolutePath}`);
    });
  };

  const jumpToNode = (id: string) => {
    setSelectedId(id);
    setShowQueue(false);
    setTimeout(() => setFitKey((k) => k + 1), 60);
  };

  // Preview clip đã lưu theo path (mở lại dự án trong Electron)
  useEffect(() => {
    if (!bridge || !projectDir || selected?.kind !== 'video') return;
    const clip = selected.data.clip;
    if (clip?.path && !clip.dataUrl && !clipPreviews[selected.id]) {
      bridge.readAsset(projectDir, clip.path).then((url) => {
        if (url) setClipPreviews((prev) => ({ ...prev, [selected.id]: url }));
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, projectDir]);

  const queue = useMemo(() => videoQueue(nodes, edges), [nodes, edges]);

  return (
    <div className="app">
      <header className="toolbar">
        <span className="brand">Xưởng Phim Canvas</span>
        {(Object.keys(NODE_META) as NodeKind[]).map((kind) => (
          <button key={kind} className="btn" style={{ color: NODE_META[kind].color }} onClick={() => addNode(kind)}>
            + {NODE_META[kind].label}
          </button>
        ))}
        <button className="btn primary" onClick={addChain}>+ Thêm chuỗi nhân vật</button>
        <button className="btn" onClick={() => setFitKey((k) => k + 1)}>Căn giữa</button>
        <span className="spacer" />
        {savedAt && <span className="saved">✓ Đã lưu lúc {savedAt}</span>}
        {bridge && (
          <button className="btn" onClick={openProjectDir}>
            {projectDir ? 'Thư mục dự án ✓' : 'Chọn thư mục dự án'}
          </button>
        )}
        <button className="btn" onClick={exportJson}>Sao lưu dự án (JSON)</button>
        <button className="btn" onClick={() => importRef.current?.click()}>Nhập JSON</button>
        <input
          ref={importRef} type="file" accept="application/json" hidden
          onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])}
        />
        <button className="btn" onClick={() => setShowQueue(true)}>Hàng đợi</button>
        <button className="btn" onClick={assembleFilm} disabled={Boolean(busy)}>Ghép phim bằng FFmpeg</button>
        <button className="btn" onClick={checkEnv}>Môi trường</button>
        <button className="btn" onClick={() => setShowGuide(true)}>Hướng dẫn</button>
      </header>

      {busy && (
        <div style={{ padding: '8px 14px', background: '#3a2a08', fontSize: 14 }}>
          Đang {busy}… {ffmpegLine && <span style={{ color: '#fde68a' }}>{ffmpegLine}</span>}
        </div>
      )}
      {notice && (
        <div style={{ padding: '8px 14px', background: '#172554', fontSize: 14 }}>
          {notice}{' '}
          <button className="btn" style={{ padding: '2px 8px' }} onClick={() => setNotice('')}>Đóng</button>
        </div>
      )}

      <div className="main">
        <div className="canvas-wrap">
          <ReactFlow
            key={fitKey}
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_, node) => setSelectedId(node.id)}
            onPaneClick={() => setSelectedId(null)}
            deleteKeyCode={['Backspace', 'Delete']}
            fitView
            colorMode="dark"
          >
            <Background variant={BackgroundVariant.Dots} gap={22} size={1.4} color="#2c3448" />
            <Controls />
            <MiniMap pannable zoomable style={{ background: '#11151f' }} />
          </ReactFlow>
        </div>

        <aside className="panel">
          {!selected && (
            <>
              <h2>{projectName}</h2>
              <p className="hint">
                Bấm vào một node để sửa nội dung. Kéo từ cổng tròn bên phải node này sang cổng bên
                trái node kia để nối dây. Phím Delete xóa node/dây đang chọn. Dữ liệu Bíp &amp; Mầm
                là dữ liệu mẫu — sửa/xóa thoải mái.
              </p>
              <div className="field">
                <label>Tên dự án</label>
                <input type="text" value={projectName} onChange={(e) => setProjectName(e.target.value)} />
              </div>
              {projectDir && <p className="hint">Thư mục dự án: {projectDir}</p>}
              {!bridge && (
                <p className="hint">
                  Đang chạy bản web: dự án lưu trong trình duyệt + xuất/nhập JSON. Chạy bằng{' '}
                  <b>chay-app.bat</b> để lưu vào thư mục thật trên máy.
                </p>
              )}
            </>
          )}

          {selected && (
            <>
              <h2 style={{ color: NODE_META[selected.kind].color }}>
                {NODE_META[selected.kind].label}
              </h2>
              <p className="hint">{selected.data.title}</p>

              {selected.data.characterId && (
                <div className="field">
                  <label>Tên nhân vật (áp dụng cả chuỗi)</label>
                  <input
                    type="text"
                    value={selected.data.characterName ?? ''}
                    onChange={(e) =>
                      setNodes((prev) =>
                        renameCharacter(prev, selected.data.characterId!, e.target.value),
                      )
                    }
                  />
                </div>
              )}

              {selected.kind === 'image' && (
                <>
                  <div className="field">
                    <label>Ảnh tham chiếu của nhân vật</label>
                    <div className="thumbs">
                      {(selected.data.images ?? []).map((img, i) => (
                        <figure key={i}>
                          {img.dataUrl && <img src={img.dataUrl} alt={img.name} />}
                          <figcaption>{img.path ?? img.name}</figcaption>
                          <button
                            className="btn danger" style={{ padding: '2px 8px', fontSize: 12 }}
                            onClick={() =>
                              patchNode(selected.id, {
                                images: (selected.data.images ?? []).filter((_, j) => j !== i),
                              })
                            }
                          >
                            Xóa
                          </button>
                        </figure>
                      ))}
                    </div>
                  </div>
                  <div className="field">
                    <label>Tải ảnh từ máy</label>
                    <input
                      type="file" accept="image/*" multiple
                      onChange={async (e) => {
                        const files = [...(e.target.files ?? [])];
                        const assets = await Promise.all(files.map(handleAsset));
                        patchNode(selected.id, {
                          images: [...(selected.data.images ?? []), ...assets],
                        });
                      }}
                    />
                  </div>
                </>
              )}

              {selected.kind === 'voice' && (
                <>
                  <div className="field">
                    <label>File audio voice mẫu</label>
                    {selected.data.audio?.dataUrl ? (
                      <>
                        <audio controls src={selected.data.audio.dataUrl} style={{ width: '100%' }} />
                        <p className="hint">{selected.data.audio.path ?? selected.data.audio.name}</p>
                      </>
                    ) : (
                      <p className="hint">Chưa có file voice mẫu — đây là mảnh giữ giọng đồng nhất.</p>
                    )}
                    <input
                      type="file" accept="audio/*"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) patchNode(selected.id, { audio: await handleAsset(file) });
                      }}
                    />
                  </div>
                  <div className="field">
                    <label>Quy tắc cách nói / xưng hô</label>
                    <textarea
                      value={selected.data.speakingRules ?? ''}
                      placeholder='Ví dụ: Xưng "tớ", gọi đối diện là "cậu", câu ngắn…'
                      onChange={(e) => patchNode(selected.id, { speakingRules: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Đặc điểm giọng</label>
                    <textarea
                      value={selected.data.voiceTraits ?? ''}
                      placeholder="Ví dụ: Giọng nam trầm ấm, nghe khoảng 40 tuổi, nói chậm rãi…"
                      onChange={(e) => patchNode(selected.id, { voiceTraits: e.target.value })}
                    />
                  </div>
                </>
              )}

              {selected.kind === 'rule' && (
                <div className="field">
                  <label>Quy tắc ngoại hình cố định (không bao giờ đổi)</label>
                  <textarea
                    style={{ minHeight: 160 }}
                    value={selected.data.appearanceRules ?? ''}
                    placeholder="Ví dụ: Luôn giữ nguyên khuôn mặt, kiểu tóc và trang phục như ảnh tham chiếu. Cấm tuyệt đối đổi màu tóc…"
                    onChange={(e) => patchNode(selected.id, { appearanceRules: e.target.value })}
                  />
                </div>
              )}

              {selected.kind === 'prompt' && (
                <>
                  <div className="field">
                    <label>Style block (phong cách + camera, dùng cho mọi cảnh)</label>
                    <textarea
                      value={selected.data.styleBlock ?? ''}
                      onChange={(e) => patchNode(selected.id, { styleBlock: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Prompt cảnh này</label>
                    <textarea
                      style={{ minHeight: 130 }}
                      value={selected.data.scenePrompt ?? ''}
                      placeholder="Chuyện gì xảy ra trong cảnh, nhân vật làm gì, camera chuyển động ra sao…"
                      onChange={(e) => patchNode(selected.id, { scenePrompt: e.target.value })}
                    />
                  </div>
                </>
              )}

              {selected.kind === 'video' && videoPackage && (
                <>
                  {videoPackage.ready ? (
                    <div className="ok">Gói đã sẵn sàng — đủ ảnh, voice, quy tắc và prompt.</div>
                  ) : (
                    <div className="warn">
                      <b>Gói chưa sẵn sàng:</b>
                      <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                        {videoPackage.warnings.map((w, i) => <li key={i}>{w}</li>)}
                      </ul>
                    </div>
                  )}
                  <div className="field">
                    <label>Ảnh tham chiếu đầu vào ({videoPackage.referenceImages.length})</label>
                    <div className="thumbs">
                      {videoPackage.referenceImages.map(({ characterName, asset }, i) => (
                        <figure key={i}>
                          {asset.dataUrl && <img src={asset.dataUrl} alt={asset.name} />}
                          <figcaption>{characterName}: {asset.path ?? asset.name}</figcaption>
                        </figure>
                      ))}
                    </div>
                  </div>
                  <div className="field">
                    <label>Prompt cuối đã biên dịch</label>
                    <pre className="prompt">{videoPackage.finalPrompt}</pre>
                  </div>
                  <div className="row">
                    <button className="btn primary" onClick={copyPrompt}>Copy prompt cuối</button>
                    <button className="btn" onClick={exportPackage}>Xuất gói tạo video</button>
                  </div>

                  <div className="field" style={{ marginTop: 16 }}>
                    <label>Trạng thái sản xuất</label>
                    <select
                      value={productionStatus(selected)}
                      onChange={(e) =>
                        patchNode(selected.id, {
                          productionStatus: e.target.value as ProductionStatus,
                        })
                      }
                      style={{ width: '100%', background: '#0b0e14', color: '#e5e7eb', border: '1px solid #2c3448', borderRadius: 8, padding: '8px 10px' }}
                    >
                      {(Object.keys(PRODUCTION_META) as ProductionStatus[]).map((st) => (
                        <option key={st} value={st}>{PRODUCTION_META[st].label}</option>
                      ))}
                    </select>
                    {selected.data.productionNote && (
                      <p className="hint" style={{ color: '#fca5a5' }}>{selected.data.productionNote}</p>
                    )}
                  </div>

                  <div className="field">
                    <label>Tạo clip local từ ảnh keyframe (không cần AI video)</label>
                    <p className="hint">
                      FFmpeg tạo clip 10 giây zoom/dolly chậm từ ảnh keyframe + voice mẫu thượng
                      nguồn nối tuần tự. Chọn keyframe từ ảnh tham chiếu hoặc tải ảnh riêng.
                      Cần app Electron + thư mục dự án + FFmpeg trên máy.
                    </p>
                    <div className="thumbs">
                      {videoPackage.referenceImages.map(({ characterName, asset }, i) => (
                        <figure key={i}>
                          {asset.dataUrl && (
                            <img
                              src={asset.dataUrl}
                              alt={asset.name}
                              style={{
                                outline:
                                  selected.data.keyframe?.name === asset.name
                                    ? '2px solid #22c55e'
                                    : 'none',
                                cursor: 'pointer',
                              }}
                              onClick={() => patchNode(selected.id, { keyframe: asset })}
                            />
                          )}
                          <figcaption>{characterName}: {asset.name}</figcaption>
                        </figure>
                      ))}
                    </div>
                    <input
                      type="file" accept="image/png,image/jpeg,image/webp"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) patchNode(selected.id, { keyframe: await handleAsset(file) });
                      }}
                    />
                    {selected.data.keyframe && (
                      <p className="hint">Keyframe đã chọn: {selected.data.keyframe.path ?? selected.data.keyframe.name}</p>
                    )}
                    <div className="row">
                      <button className="btn primary" onClick={createKeyframeClip} disabled={Boolean(busy)}>
                        Tạo clip từ ảnh keyframe bằng FFmpeg
                      </button>
                    </div>
                  </div>

                  <div className="field">
                    <label>Clip kết quả của cảnh này</label>
                    {selected.data.clip ? (
                      <>
                        {(clipPreviews[selected.id] ?? selected.data.clip.dataUrl) ? (
                          <video
                            controls
                            src={clipPreviews[selected.id] ?? selected.data.clip.dataUrl}
                            style={{ width: '100%', borderRadius: 8, background: '#000' }}
                          />
                        ) : (
                          <p className="hint">Clip: {selected.data.clip.path ?? selected.data.clip.name} (chọn thư mục dự án để xem preview)</p>
                        )}
                        <p className="hint">{selected.data.clip.path ?? selected.data.clip.name}</p>
                        <button
                          className="btn danger"
                          onClick={() =>
                            patchNode(selected.id, { clip: null, productionStatus: 'not-started' })
                          }
                        >
                          Xóa clip
                        </button>
                      </>
                    ) : (
                      <p className="hint">Chưa có clip. Tạo bằng FFmpeg ở trên, hoặc gắn clip tải từ công cụ tạo video:</p>
                    )}
                    <input
                      type="file" accept="video/mp4,video/webm"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) attachClip(file);
                      }}
                    />
                  </div>
                </>
              )}

              <div className="row">
                <button className="btn danger" onClick={deleteSelected}>Xóa node này</button>
              </div>
            </>
          )}
        </aside>
      </div>

      {showEnv && (
        <div className="modal-backdrop" onClick={() => setShowEnv(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Môi trường trên máy</h2>
            {!bridge && (
              <p>
                Đang chạy bản web nên không kiểm tra được máy của bạn. Chạy app bằng{' '}
                <b>chay-app.bat</b> (Electron) rồi mở lại mục này để xem Python / FFmpeg / VieNeu
                có thật trên máy hay không.
              </p>
            )}
            {bridge && envBusy && <p>Đang kiểm tra…</p>}
            {bridge && env && !envBusy && (
              <>
                {(
                  [
                    ['Python', env.python],
                    ['FFmpeg', env.ffmpeg],
                    ['VieNeu-TTS (gói vieneu-tts)', env.vieneu],
                  ] as const
                ).map(([label, r]) => (
                  <div className="env-row" key={label}>
                    <div>
                      <div>{label}</div>
                      <div className="detail">{'version' in r && r.version ? `${r.version} · ` : ''}{r.detail}</div>
                    </div>
                    <span className={r.found ? 'badge-ok' : 'badge-miss'}>
                      {r.found ? 'Có trên máy' : 'Chưa có'}
                    </span>
                  </div>
                ))}
                <p className="hint" style={{ marginTop: 14 }}>
                  FFmpeg cần cho tạo clip từ keyframe + ghép phim (GĐ2). Thiếu FFmpeg: cài bằng
                  PowerShell "winget install Gyan.FFmpeg" rồi mở lại app. VieNeu là cho tạo voice
                  thật ở giai đoạn sau.
                </p>
              </>
            )}
            <div className="row">
              <button className="btn" onClick={() => setShowEnv(false)}>Đóng</button>
            </div>
          </div>
        </div>
      )}

      {showQueue && (
        <div className="modal-backdrop" onClick={() => setShowQueue(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Hàng đợi cảnh</h2>
            {queue.length === 0 && <p>Chưa có Node Video nào. Bấm + Node Video để thêm cảnh.</p>}
            {queue.map((entry, i) => (
              <div className="env-row" key={entry.node.id}>
                <div>
                  <button className="btn" onClick={() => jumpToNode(entry.node.id)}>
                    Cảnh {i + 1}: {entry.node.data.title}
                  </button>
                  <div className="detail">
                    {entry.clipName ? `Clip: ${entry.clipName}` : 'Chưa có clip'}
                    {entry.warnings.length > 0 && ` · Thiếu: ${entry.warnings.join(' ')}`}
                  </div>
                </div>
                <span style={{ color: PRODUCTION_META[entry.status].color, fontWeight: 700 }}>
                  {PRODUCTION_META[entry.status].label}
                </span>
              </div>
            ))}
            <p className="hint" style={{ marginTop: 12 }}>
              Thứ tự ghép phim: trái → phải trên canvas. Kéo Node Video để đổi thứ tự cảnh.
            </p>
            <div className="row">
              <button className="btn primary" onClick={assembleFilm} disabled={Boolean(busy)}>
                Ghép phim bằng FFmpeg
              </button>
              <button className="btn" onClick={() => setShowQueue(false)}>Đóng</button>
            </div>
          </div>
        </div>
      )}

      {showGuide && (
        <div className="modal-backdrop" onClick={() => setShowGuide(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Hướng dẫn nhanh</h2>
            <ol style={{ lineHeight: 1.7, paddingLeft: 20 }}>
              <li>Bấm <b>+ Thêm chuỗi nhân vật</b> cho mỗi nhân vật, đặt tên ở panel bên phải.</li>
              <li>Node Ảnh: tải ảnh tham chiếu. Node Voice: tải file giọng mẫu + viết quy tắc nói. Node Quy tắc: viết ngoại hình cố định.</li>
              <li>Nối dây: Ảnh → Voice → Quy tắc → Prompt → Video (kéo từ cổng phải sang cổng trái).</li>
              <li>Node Prompt: viết style block + prompt cảnh. Node Video tự gom thành gói, cảnh báo mảnh còn thiếu.</li>
              <li><b>Video đầu tiên (không cần AI video):</b> chọn thư mục dự án, bấm Node Video, chọn ảnh keyframe, bấm <b>Tạo clip từ ảnh keyframe bằng FFmpeg</b> — app tạo clip 10 giây zoom chậm + voice mẫu, tự gắn vào node.</li>
              <li>Hoặc bấm <b>Xuất gói tạo video</b>, mang prompt.txt + ảnh + voice sang công cụ tạo video ngoài, tải clip về rồi <b>gắn clip kết quả</b> vào Node Video.</li>
              <li>Bấm <b>Hàng đợi</b> xem mọi cảnh + trạng thái; đủ clip rồi bấm <b>Ghép phim bằng FFmpeg</b> để ra output/phim-hoan-chinh.mp4.</li>
              <li>Mọi thay đổi tự lưu. Cần FFmpeg trên máy cho tạo/ghép clip — kiểm tra ở nút Môi trường.</li>
            </ol>
            <div className="row">
              <button className="btn" onClick={() => setShowGuide(false)}>Đóng</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
