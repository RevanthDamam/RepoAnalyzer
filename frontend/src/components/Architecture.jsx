import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { 
  Server, Layout, Settings, 
  Layers, Cpu, FolderKanban, 
  Boxes, Code2, Paintbrush, FileJson, 
  Terminal, Info, ZoomIn, ZoomOut, Maximize2,
  X, Folder, FolderOpen, FileCode, FileText, File, RefreshCw, Code
} from 'lucide-react';
import { getBriefExplanation } from '../utils/fileExplanation';
import { apiFetch } from '../utils/api';
import mermaid from 'mermaid';

mermaid.initialize({
  startOnLoad: false,
  theme: 'base',
  securityLevel: 'loose',
  flowchart: { curve: 'basis', padding: 36, nodeSpacing: 80, rankSpacing: 95, htmlLabels: true },
  themeVariables: {
    darkMode: false,
    background: 'transparent',
    fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif",
    fontSize: '13px',
    primaryColor: '#FFFFFF',
    primaryTextColor: '#111111',
    primaryBorderColor: '#111111',
    secondaryColor: '#FFD600',
    secondaryTextColor: '#111111',
    secondaryBorderColor: '#111111',
    tertiaryColor: '#FEF3C7',
    tertiaryTextColor: '#6D28D9',
    tertiaryBorderColor: '#111111',
    lineColor: '#111111',
    edgeLabelBackground: 'transparent',
    clusterBkg: 'rgba(255, 255, 255, 0.75)',
    clusterBorder: '#111111',
    titleColor: '#6D28D9',
  },
  themeCSS: `
    .node { cursor: pointer; }
    .nodeLabel { padding: 6px 12px; display: inline-block; font-weight: 600; color: #111111 !important; }
    .node rect, .node polygon, .node circle {
      stroke: #111111 !important;
      stroke-width: 2px !important;
      fill: #FFFFFF !important;
      rx: 8px;
      ry: 8px;
      filter: drop-shadow(3px 3px 0px #111111);
    }
    .cluster rect {
      stroke: #111111 !important;
      stroke-width: 2px !important;
      fill: rgba(254, 243, 199, 0.55) !important;
      rx: 12px;
      ry: 12px;
      filter: drop-shadow(4px 4px 0px #111111);
    }
    .cluster-label .nodeLabel {
      color: #6D28D9 !important;
      font-weight: 800 !important;
    }
    .flowchart-link, .edgePath .path {
      stroke: #111111 !important;
      stroke-width: 2px !important;
    }
    .marker {
      fill: #111111 !important;
      stroke: #111111 !important;
    }
    .edgeLabel rect, .labelBkg {
      background-color: transparent !important;
      fill: transparent !important;
    }
    .edgeLabel {
      font-weight: 600 !important;
      color: #111111 !important;
    }
    .node:hover rect, .node:hover polygon, .node:hover circle {
      fill: #FFD600 !important;
      filter: drop-shadow(4px 4px 0px #6D28D9);
    }
  `,
});

// ----- Semantic Folder Icons Helper -----
const getFolderIcon = (path) => {
  const p = path.toLowerCase();
  if (p.includes('backend') || p.includes('app') || p.includes('server') || p.includes('api')) {
    return <Server size={18} style={{ color: '#facc15' }} />;
  }
  if (p.includes('frontend') || p.includes('src') || p.includes('web') || p.includes('client') || p.includes('components')) {
    return <Layout size={18} style={{ color: '#facc15' }} />;
  }
  if (p.includes('service') || p.includes('util') || p.includes('helper') || p.includes('lib') || p.includes('comput')) {
    return <Cpu size={18} style={{ color: '#facc15' }} />;
  }
  if (p.includes('config') || p.includes('set') || p.includes('deploy') || p.includes('build') || p.includes('docker')) {
    return <Settings size={18} style={{ color: '#facc15' }} />;
  }
  return <Folder size={18} style={{ color: '#facc15' }} />;
};

// ----- File Extension Icons Helper -----
const getFileIcon = (ext) => {
  const e = ext ? ext.toLowerCase() : '';
  if (['.json', '.lock', '.toml'].includes(e)) return <FileJson size={14} style={{ color: 'rgba(250, 204, 21, 0.7)' }} />;
  if (['.md', '.txt', '.rst', '.yml', '.yaml'].includes(e)) return <FileText size={14} style={{ color: 'rgba(255,255,255,0.5)' }} />;
  if (['.js', '.jsx', '.ts', '.tsx', '.py', '.go', '.html', '.css', '.sh', '.ps1'].includes(e)) {
    return <FileCode size={14} style={{ color: '#facc15' }} />;
  }
  return <File size={14} style={{ color: 'rgba(255,255,255,0.4)' }} />;
};

const getFolderExplanation = (folderPath, filesCount, totalLoc) => {
  const p = folderPath.toLowerCase();
  let baseDesc = '';
  if (p === 'configs' || p === 'configs') {
    baseDesc = 'Contains project configurations, environment rules, and dependency manifests.';
  } else if (p.includes('components')) {
    baseDesc = 'Houses reusable UI components, action dialogs, and layout elements.';
  } else if (p.includes('routes') || p.includes('api')) {
    baseDesc = 'Defines API endpoints, controllers, and routing registries.';
  } else if (p.includes('services') || p.includes('utils')) {
    baseDesc = 'Houses helper services, heavy compute algorithms, and backend workers.';
  } else if (p.includes('src')) {
    baseDesc = 'Primary frontend folder containing all asset styles and source components.';
  } else if (p.includes('public')) {
    baseDesc = 'Hosts static assets, public templates, and favicon packages.';
  } else {
    baseDesc = `Workspace subdirectory grouping ${filesCount} code modules.`;
  }
  return `${baseDesc} Total lines of code in this folder: ${totalLoc}.`;
};


// ----- Subsystem Container Classifier (GitDiagram-style) -----
const SUBSYSTEMS = [
  { key: 'frontend_ui', label: 'FRONTEND WORKSPACE UI', color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.08)', border: 'rgba(59, 130, 246, 0.35)' },
  { key: 'api_entry', label: 'API ENTRY & ROUTES', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.08)', border: 'rgba(245, 158, 11, 0.35)' },
  { key: 'core_analysis', label: 'CORE & STATIC ANALYSIS', color: '#10b981', bg: 'rgba(16, 185, 129, 0.08)', border: 'rgba(16, 185, 129, 0.35)' },
  { key: 'ai_rag', label: 'AI, EMBEDDINGS & RAG', color: '#ec4899', bg: 'rgba(236, 72, 153, 0.08)', border: 'rgba(236, 72, 153, 0.35)' },
  { key: 'data_security', label: 'PERSISTENCE & SECURITY', color: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.08)', border: 'rgba(139, 92, 246, 0.35)' },
];

const classifySubsystem = (file, routePaths) => {
  const p = (file.path || '').toLowerCase();
  const name = (file.filename || '').toLowerCase();
  const ext = (file.extension || '').toLowerCase();

  if (
    p.includes('frontend/') ||
    p.includes('/components/') ||
    p.includes('/pages/') ||
    ['.jsx', '.tsx', '.html', '.css'].includes(ext)
  ) {
    return 'frontend_ui';
  }
  if (
    routePaths.has(file.path) ||
    name === 'main.py' ||
    name === 'app.py' ||
    name === 'server.js' ||
    p.includes('/routes') ||
    p.includes('/api/') ||
    p.includes('controller')
  ) {
    return 'api_entry';
  }
  if (
    p.includes('embedding') ||
    p.includes('rag') ||
    p.includes('agent') ||
    p.includes('llm') ||
    p.includes('summar') ||
    p.includes('prompt')
  ) {
    return 'ai_rag';
  }
  if (
    p.includes('/database/') ||
    p.includes('/models/') ||
    p.includes('security') ||
    p.includes('auth') ||
    name.includes('model') ||
    name.includes('schema') ||
    name === 'connection.py'
  ) {
    return 'data_security';
  }
  return 'core_analysis';
};

// ----- Dynamic GitDiagram-style System Flow Layout -----
const computeTreeLayout = (files, repoName, archData) => {
  if (!files || files.length === 0) {
    return { nodes: [], links: [], containers: [], svgW: 1100, svgH: 700 };
  }

  const routePaths = new Set((archData?.routes || []).map(r => r.path));
  const buckets = {};
  SUBSYSTEMS.forEach(s => { buckets[s.key] = []; });

  // Filter to code/meaningful files so the diagram stays clean
  const codeFiles = files.filter(f => {
    const ext = (f.extension || '').toLowerCase();
    return !['.lock', '.png', '.jpg', '.svg', '.ico'].includes(ext);
  });

  codeFiles.forEach(file => {
    buckets[classifySubsystem(file, routePaths)].push(file);
  });

  const containers = [];
  const nodes = [];
  const fileNodeMap = {};

  const CARD_W = 170;
  const CARD_H = 54;
  const GAP_X = 24;
  const GAP_Y = 24;
  const PAD_X = 28;
  const PAD_TOP = 44;
  const PAD_BOTTOM = 24;
  const MAX_COLS = 4;

  let currentY = 60;
  let maxW = 1000;

  SUBSYSTEMS.forEach(sub => {
    const subFiles = buckets[sub.key].slice(0, 12); // cap per container for readability
    if (subFiles.length === 0) return;

    const cols = Math.min(MAX_COLS, subFiles.length);
    const rows = Math.ceil(subFiles.length / cols);
    const boxW = PAD_X * 2 + cols * CARD_W + (cols - 1) * GAP_X;
    const boxH = PAD_TOP + rows * CARD_H + (rows - 1) * GAP_Y + PAD_BOTTOM;
    const boxX = 60;
    const boxY = currentY;

    maxW = Math.max(maxW, boxX + boxW + 80);

    containers.push({
      id: `container_${sub.key}`,
      label: sub.label,
      x: boxX,
      y: boxY,
      w: boxW,
      h: boxH,
      color: sub.color,
      bg: sub.bg,
      border: sub.border,
    });

    subFiles.forEach((file, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const nx = boxX + PAD_X + col * (CARD_W + GAP_X) + CARD_W / 2;
      const ny = boxY + PAD_TOP + row * (CARD_H + GAP_Y) + CARD_H / 2;
      const nodeId = `file_${file.id || file.path}`;

      const node = {
        id: nodeId,
        label: file.filename.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '),
        sublabel: file.filename,
        path: file.path,
        type: 'module',
        file,
        x: nx,
        y: ny,
        w: CARD_W,
        h: CARD_H,
        color: sub.color,
        desc: getBriefExplanation(file.path, file.filename),
      };
      nodes.push(node);
      fileNodeMap[file.path] = node;
    });

    currentY += boxH + 56;
  });

  // Build directed dependency links between module cards
  const links = [];
  const seenEdges = new Set();
  (archData?.dependencies || []).forEach(dep => {
    const src = fileNodeMap[dep.source];
    const tgt = fileNodeMap[dep.target];
    if (src && tgt && src.id !== tgt.id) {
      const key = `${src.id}->${tgt.id}`;
      if (!seenEdges.has(key)) {
        seenEdges.add(key);
        links.push({ from: src.id, to: tgt.id, sourcePath: dep.source, targetPath: dep.target });
      }
    }
  });

  return { nodes, links, containers, svgW: maxW, svgH: Math.max(650, currentY + 40) };
};

export const Architecture = ({ 
  repoId, 
  selectedFileId, 
  fileDetails, 
  loadingFile, 
  onSelectFile, 
  files,
  setActiveNavTab 
}) => {
  const [hoveredNode, setHoveredNode] = useState(null);
  const [selectedNode, setSelectedNode] = useState(null);
  const [transform, setTransform] = useState({ x: 50, y: 40, scale: 0.85 });
  const [archData, setArchData] = useState(null);
  const [mermaidSvg, setMermaidSvg] = useState('');
  const [flowError, setFlowError] = useState('');
  const [regeneratingFlow, setRegeneratingFlow] = useState(false);
  const [loadingFlow, setLoadingFlow] = useState(true);

  const handleRegenerateFlow = async () => {
    if (!repoId || regeneratingFlow) return;
    setRegeneratingFlow(true);
    setFlowError('');
    try {
      const resp = await apiFetch(`/api/repositories/${repoId}/architecture/regenerate`, { method: 'POST' });
      const res = await resp.json();
      setArchData(prev => ({ ...(prev || {}), architecture_flow: res.architecture_flow || '' }));
      if (!res.architecture_flow) {
        setFlowError(res.error || 'Backend returned empty flow (check GEMINI_API_KEY / GROQ_API_KEY on Render).');
      }
    } catch (err) {
      setFlowError(err?.message || 'Failed to generate flow.');
    } finally {
      setRegeneratingFlow(false);
    }
  };

  useEffect(() => {
    if (!repoId) return;
    let cancelled = false;
    setLoadingFlow(true);
    apiFetch(`/api/repositories/${repoId}/architecture`)
      .then(r => r.json())
      .then(data => {
        if (!cancelled) {
          setArchData(data);
          if (!data?.architecture_flow) setLoadingFlow(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadingFlow(false);
      });
    return () => { cancelled = true; };
  }, [repoId]);

  useEffect(() => {
    const flow = archData?.architecture_flow;
    if (!flow) {
      setMermaidSvg('');
      return;
    }
    let cancelled = false;
    setFlowError('');
    setLoadingFlow(true);
    // Sanitize unquoted cylinder labels like DB[(Text & More)] -> DB[("Text & More")]
    const sanitizedFlow = flow.replace(/\[\(([^"\]]+)\)\]/g, '[("$1")]');
    const id = `arch_flow_${Date.now()}`;
    mermaid.render(id, sanitizedFlow)
      .then(({ svg }) => {
        if (!cancelled) setMermaidSvg(svg);
      })
      .catch((err) => {
        console.error('[Architecture] Mermaid render error:', err);
        if (!cancelled) {
          setMermaidSvg('');
          setFlowError(`Mermaid render error: ${err?.message || 'invalid syntax'}`);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingFlow(false);
      });
    return () => { cancelled = true; };
  }, [archData?.architecture_flow]);

  const isPanning = useRef(false);
  const lastMouse = useRef({ x: 0, y: 0 });
  const didPan = useRef(false);
  const canvasRef = useRef(null);
  const mermaidRef = useRef(null);
  const prevSelectedRef = useRef(null);

  useEffect(() => {
    const container = mermaidRef.current;
    if (!container || !mermaidSvg) return;
    const svg = container.querySelector('svg');
    if (!svg) return;
    const edgePaths = svg.querySelector('.edgePaths');
    if (!edgePaths) return;

    const svgNS = 'http://www.w3.org/2000/svg';
    const oldMask = svg.querySelector('#edge-label-cutout');
    if (oldMask) oldMask.remove();

    const defs = svg.querySelector('defs') || svg.insertBefore(document.createElementNS(svgNS, 'defs'), svg.firstChild);
    const mask = document.createElementNS(svgNS, 'mask');
    mask.setAttribute('id', 'edge-label-cutout');
    mask.setAttribute('maskUnits', 'userSpaceOnUse');

    const bg = document.createElementNS(svgNS, 'rect');
    bg.setAttribute('x', '-5000');
    bg.setAttribute('y', '-5000');
    bg.setAttribute('width', '20000');
    bg.setAttribute('height', '20000');
    bg.setAttribute('fill', 'white');
    mask.appendChild(bg);

    const svgRect = svg.getBoundingClientRect();
    const scaleX = svg.viewBox?.baseVal?.width ? svg.viewBox.baseVal.width / svgRect.width : 1;
    const scaleY = svg.viewBox?.baseVal?.height ? svg.viewBox.baseVal.height / svgRect.height : 1;
    const vbX = svg.viewBox?.baseVal?.x || 0;
    const vbY = svg.viewBox?.baseVal?.y || 0;

    svg.querySelectorAll('.edgeLabel').forEach((lbl) => {
      const r = lbl.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      const hole = document.createElementNS(svgNS, 'rect');
      hole.setAttribute('x', (r.left - svgRect.left) * scaleX + vbX - 4);
      hole.setAttribute('y', (r.top - svgRect.top) * scaleY + vbY - 2);
      hole.setAttribute('width', r.width * scaleX + 8);
      hole.setAttribute('height', r.height * scaleY + 4);
      hole.setAttribute('fill', 'black');
      mask.appendChild(hole);
    });

    defs.appendChild(mask);
    edgePaths.setAttribute('mask', 'url(#edge-label-cutout)');
  }, [mermaidSvg]);

  // ── Retrieve repository name dynamically ──
  const repoName = useMemo(() => {
    return files && files[0] ? files[0].path.split('/')[0] : 'PdfSplitter';
  }, [files]);

  // ── Compute Architectural Flow Layout ──
  const { nodes, links, containers, svgW, svgH } = useMemo(() => {
    return computeTreeLayout(files, repoName, archData);
  }, [files, repoName, archData]);

  const bezier = (x1, y1, x2, y2) => {
    const my = (y1 + y2) / 2;
    return `M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`;
  };

  // ── Fit & Center View ──
  const resetView = useCallback(() => {
    if (canvasRef.current) {
      const containerWidth = canvasRef.current.offsetWidth;
      const scale = Math.min(0.85, (containerWidth - 60) / svgW);
      setTransform({
        x: (containerWidth - svgW * scale) / 2,
        y: 40,
        scale
      });
    } else {
      setTransform({ x: 50, y: 40, scale: 0.8 });
    }
  }, [svgW]);

  // Center view on load
  useEffect(() => {
    resetView();
  }, [files, resetView]);

  // Shift view when sidebar opens/closes
  useEffect(() => {
    if (selectedNode && !prevSelectedRef.current) {
      setTransform(p => ({ ...p, x: p.x - 120 }));
    } else if (!selectedNode && prevSelectedRef.current) {
      setTransform(p => ({ ...p, x: p.x + 120 }));
    }
    prevSelectedRef.current = selectedNode;
  }, [selectedNode]);

  // ── Drag to Pan Handlers ──
  const onMouseDown = useCallback((e) => {
    if (e.button !== 0) return;
    const onNode = e.target.closest('[data-node]');
    if (onNode) return;
    isPanning.current = true;
    didPan.current = false;
    lastMouse.current = { x: e.clientX, y: e.clientY };
  }, []);

  const onMouseMove = useCallback((e) => {
    if (!isPanning.current) return;
    const dx = e.clientX - lastMouse.current.x;
    const dy = e.clientY - lastMouse.current.y;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) didPan.current = true;
    lastMouse.current = { x: e.clientX, y: e.clientY };
    setTransform(p => ({ ...p, x: p.x + dx, y: p.y + dy }));
  }, []);

  const onMouseUp = useCallback(() => { isPanning.current = false; }, []);

  // ── Wheel to Zoom ──
  const onWheel = useCallback((e) => {
    e.preventDefault();
    const step = e.deltaY < 0 ? 0.08 : -0.08;
    setTransform(p => ({ ...p, scale: Math.max(0.3, Math.min(2.2, p.scale + step)) }));
  }, []);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [onWheel]);

  // ── Node Click Handlers ──
  const handleNodeClick = (node, e) => {
    e.stopPropagation();
    if (didPan.current) return;
    setSelectedNode(prev => prev?.id === node.id ? null : node);
  };

  const activeNode = selectedNode || hoveredNode;

  if (!files || files.length === 0) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '1rem', background: '#111118' }}>
        <RefreshCw className="animate-spin" size={24} style={{ color: '#facc15' }} />
        <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.85rem' }}>Loading workspace architecture...</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', width: '100%', height: '100%', overflow: 'hidden', position: 'relative' }}>
      
      {/* ── Left Map Canvas Container ── */}
      <div style={{ 
        flex: 1, 
        height: '100%', 
        display: 'flex', 
        flexDirection: 'column', 
        minWidth: 0,
        gap: '1rem',
        boxSizing: 'border-box'
      }}>
        {/* Heading */}
        <div style={{ flexShrink: 0 }}>
          <h1 style={{
            margin: 0,
            fontSize: '1.75rem',
            fontWeight: 800,
            fontFamily: 'Outfit, sans-serif',
            color: '#ffffff',
            lineHeight: 1.1,
            letterSpacing: '-0.5px'
          }}>
            Architecture <span style={{ color: '#facc15', textShadow: '0 0 12px rgba(250,204,21,0.45)' }}>Map</span>
          </h1>
          <p style={{ margin: '0.3rem 0 0', fontSize: '0.8rem', color: 'rgba(255,255,255,0.35)', fontFamily: 'Inter, sans-serif' }}>
            Drag to pan · Scroll to zoom · Click folders/files to inspect
          </p>
        </div>

        {/* Dynamic Tooltip Chip inside Canvas */}
        {activeNode && !selectedNode && (
          <div style={{
            position: 'absolute', top: '4.5rem', left: '50%', transform: 'translateX(-50%)',
            zIndex: 30, pointerEvents: 'none',
            padding: '0.45rem 1rem', borderRadius: '20px',
            background: 'rgba(14,14,20,0.92)', backdropFilter: 'blur(10px)',
            border: '1.5px solid rgba(250,204,21,0.35)',
            fontSize: '0.78rem', color: '#fff', whiteSpace: 'nowrap',
            boxShadow: '0 4px 12px rgba(0,0,0,0.4)'
          }}>
            <strong style={{ color: '#facc15' }}>{activeNode.label}:</strong> {activeNode.desc}
          </div>
        )}

        {/* Infinite Canvas */}
        <div
          ref={canvasRef}
          style={{
            flex: 1, position: 'relative', overflow: 'hidden',
            cursor: isPanning.current ? 'grabbing' : 'grab',
            backgroundColor: '#111118',
            backgroundImage: `radial-gradient(circle, rgba(250,204,21,0.18) 1px, transparent 1px)`,
            backgroundSize: `${28 * transform.scale}px ${28 * transform.scale}px`,
            backgroundPosition: `${transform.x % (28 * transform.scale)}px ${transform.y % (28 * transform.scale)}px`,
            border: '1.5px solid rgba(250, 204, 21, 0.45)',
            borderRadius: '12px',
            boxShadow: '0 0 14px rgba(250, 204, 21, 0.22), 0 0 32px rgba(250, 204, 21, 0.06), inset 0 0 16px rgba(250, 204, 21, 0.03)',
            margin: '0.5rem 0.5rem 1rem 0.5rem',
          }}
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          onMouseLeave={onMouseUp}
          onClick={() => { if (!didPan.current) setSelectedNode(null); }}
        >
          {/* Transformable world layer */}
          <div style={{
            position: 'absolute', top: 0, left: 0,
            transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
            transformOrigin: '0 0',
            width: `${svgW}px`, height: `${svgH}px`,
            willChange: 'transform',
          }}>

            {/* Mermaid System Flow Diagram (when generated) */}
            {!mermaidSvg && !loadingFlow && (
              <div style={{
                position: 'fixed', top: '84px', left: '50%', transform: 'translateX(-50%)',
                zIndex: 50, display: 'flex', alignItems: 'center', gap: '10px',
                background: 'rgba(15, 15, 26, 0.92)', border: '1px solid rgba(250,204,21,0.35)',
                padding: '6px 12px', borderRadius: '8px', fontSize: '0.75rem', color: '#e2e8f0'
              }}>
                <span>{flowError || 'No Mermaid flow generated yet.'}</span>
                <button
                  onClick={handleRegenerateFlow}
                  disabled={regeneratingFlow}
                  style={{
                    background: '#FFD600', color: '#111111', border: '2px solid #111111',
                    boxShadow: '3px 3px 0px #111111',
                    borderRadius: '5px', padding: '4px 10px', fontWeight: 600, cursor: 'pointer'
                  }}
                >
                  {regeneratingFlow ? 'Generating...' : 'Generate System Flow'}
                </button>
              </div>
            )}
            {loadingFlow ? (
              <div style={{
                position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
                color: '#94a3b8', fontSize: '0.9rem', fontFamily: "'Space Mono', monospace"
              }}>
                Loading system flow...
              </div>
            ) : mermaidSvg ? (
              <div
                ref={mermaidRef}
                className="mermaid-flow-wrapper"
                style={{
                  position: 'relative',
                  width: '100%',
                  minHeight: '600px',
                  padding: '32px',
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'flex-start',
                  background: 'transparent',
                }}
                onClick={(e) => {
                  const nodeEl = e.target.closest('.node');
                  if (!nodeEl || !files) return;
                  e.stopPropagation();
                  const text = (nodeEl.textContent || '').toLowerCase();
                  const matched = files.find(f =>
                    f.filename && text.includes(f.filename.toLowerCase())
                  );
                  if (matched && onSelectFile) {
                    onSelectFile(matched.id);
                  }
                }}
                dangerouslySetInnerHTML={{ __html: mermaidSvg }}
              />
            ) : (
            <>
            {/* Subsystem Group Containers */}
            {(containers || []).map(c => (
              <div
                key={c.id}
                style={{
                  position: 'absolute',
                  left: c.x,
                  top: c.y,
                  width: c.w,
                  height: c.h,
                  borderRadius: '12px',
                  background: c.bg,
                  border: `1.5px solid ${c.border}`,
                  pointerEvents: 'none',
                  zIndex: 1,
                }}
              >
                <div style={{
                  position: 'absolute',
                  top: '10px',
                  left: '14px',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  color: c.color,
                  fontFamily: "'Space Mono', monospace",
                }}>
                  {c.label}
                </div>
              </div>
            ))}

            {/* SVG connections */}
            <svg style={{ position: 'absolute', top: 0, left: 0, width: `${svgW}px`, height: `${svgH}px`, overflow: 'visible', pointerEvents: 'none', zIndex: 5 }}>
              <defs>
                <marker id="flow-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                  <polygon points="0 0, 7 3.5, 0 7" fill="rgba(250,204,21,0.55)" />
                </marker>
                <marker id="flow-arrow-active" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                  <polygon points="0 0, 7 3.5, 0 7" fill="#facc15" />
                </marker>
              </defs>
              {links.map((link, idx) => {
                const fromNode = nodes.find(n => n.id === link.from);
                const toNode = nodes.find(n => n.id === link.to);
                if (!fromNode || !toNode) return null;

                const fromX = fromNode.x;
                const fromY = fromNode.y + (fromNode.type === 'module' ? 27 : 22);
                const toX = toNode.x;
                const toY = toNode.y - (toNode.type === 'module' ? 27 : 22);

                const hi = hoveredNode?.id === fromNode.id || hoveredNode?.id === toNode.id;
                const sel = selectedNode?.id === fromNode.id || selectedNode?.id === toNode.id;

                return <path key={idx} d={bezier(fromX, fromY, toX, toY)}
                  stroke={sel || hi ? '#facc15' : 'rgba(250,204,21,0.22)'} strokeWidth={sel || hi ? 2 : 1.1}
                  markerEnd={sel || hi ? 'url(#flow-arrow-active)' : 'url(#flow-arrow)'}
                  fill="none" style={{ transition: 'stroke 0.2s' }} />;
              })}
            </svg>

            {/* ── Render Map Nodes ── */}
            {nodes.map(node => {
              const isModule = node.type === 'module';
              const isFolder = node.type === 'folder';
              const sel = selectedNode?.id === node.id;
              const hi = hoveredNode?.id === node.id;

              if (isModule) {
                return (
                  <div
                    key={node.id}
                    data-node={node.id}
                    style={{
                      position: 'absolute', left: node.x, top: node.y,
                      transform: 'translate(-50%, -50%)',
                      width: `${node.w}px`, height: `${node.h}px`,
                      borderRadius: '8px',
                      border: `1.5px solid ${sel || hi ? '#facc15' : 'rgba(255,255,255,0.14)'}`,
                      background: '#0f0f1a',
                      boxShadow: sel || hi ? '0 0 16px rgba(250,204,21,0.22)' : '0 2px 8px rgba(0,0,0,0.45)',
                      display: 'flex', flexDirection: 'column', justifyContent: 'center',
                      padding: '0 0.65rem',
                      cursor: 'pointer', userSelect: 'none', zIndex: 10,
                      transition: 'border-color 0.2s, box-shadow 0.2s',
                    }}
                    onMouseEnter={() => setHoveredNode(node)}
                    onMouseLeave={() => setHoveredNode(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedNode(node);
                      if (node.file && onSelectFile) onSelectFile(node.file.id);
                    }}
                  >
                    <div style={{ fontSize: '0.73rem', fontWeight: 600, color: '#f8fafc', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textTransform: 'capitalize' }}>
                      {node.label}
                    </div>
                    <div style={{ fontSize: '0.62rem', color: node.color || '#94a3b8', fontFamily: "'Space Mono', monospace", whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {node.sublabel}
                    </div>
                  </div>
                );
              }

              if (isFolder) {
                return (
                  <div 
                    key={node.id} 
                    data-node={node.id} 
                    style={{
                      position: 'absolute', left: node.x, top: node.y,
                      transform: 'translate(-50%, -50%)',
                      minWidth: '158px', height: '44px',
                      borderRadius: '7px',
                      border: `1.5px solid ${sel || hi ? '#facc15' : 'rgba(255,255,255,0.1)'}`,
                      background: '#0f0f1a',
                      boxShadow: sel || hi ? '0 0 16px rgba(250,204,21,0.18)' : '0 2px 8px rgba(0,0,0,0.4)',
                      display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0 0.75rem',
                      cursor: 'pointer', userSelect: 'none', zIndex: 10,
                      transition: 'border-color 0.2s, box-shadow 0.2s',
                    }}
                    onMouseEnter={() => setHoveredNode(node)}
                    onMouseLeave={() => setHoveredNode(null)}
                    onClick={e => handleNodeClick(node, e)}
                  >
                    {getFolderIcon(node.label)}
                    <span style={{ 
                      fontSize: '0.74rem', 
                      fontWeight: 700, 
                      color: sel || hi ? '#fff' : 'rgba(255,255,255,0.6)', 
                      lineHeight: 1.2, 
                      overflow: 'hidden', 
                      textOverflow: 'ellipsis', 
                      whiteSpace: 'nowrap' 
                    }}>
                      {node.label}
                    </span>
                  </div>
                );
              } else {
                // Grouped Files box
                return (
                  <div 
                    key={node.id}
                    data-node={node.id}
                    onMouseEnter={() => setHoveredNode(node)}
                    onMouseLeave={() => setHoveredNode(null)}
                    onClick={e => handleNodeClick(node, e)}
                    style={{
                      position: 'absolute', left: node.x, top: node.y,
                      transform: 'translate(-50%, 0)',
                      display: 'flex',
                      flexDirection: 'column',
                      background: '#0d0d14',
                      border: sel || hi ? '1.5px solid #facc15' : '1.25px dashed rgba(250, 204, 21, 0.65)',
                      borderRadius: '5px',
                      padding: '0.5rem 0.75rem',
                      width: '180px',
                      boxSizing: 'border-box',
                      color: '#a0a0b0',
                      fontSize: '0.72rem',
                      fontFamily: 'JetBrains Mono, monospace',
                      textAlign: 'left',
                      zIndex: 5,
                      boxShadow: sel || hi ? '0 0 16px rgba(250, 204, 21, 0.22)' : '0 4px 10px rgba(0,0,0,0.5)',
                      cursor: 'pointer',
                      transition: 'border 0.2s, box-shadow 0.2s'
                    }}
                  >
                    <div style={{ fontSize: '0.62rem', color: 'rgba(250,204,21,0.8)', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.35rem', borderBottom: '1px solid rgba(250,204,21,0.15)', paddingBottom: '0.15rem' }}>
                      Files ({node.files.length})
                    </div>
                    {node.files.map((file, idx) => {
                      const ext = file.extension || ('.' + file.filename.split('.').pop());
                      return (
                        <div 
                          key={idx} 
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectFile(file.id);
                            setSelectedNode({
                              id: `file_${file.id}`,
                              fileId: file.id,
                              label: file.filename,
                              path: file.path,
                              type: 'leaf',
                              desc: `File: ${file.path}. LOC: ${file.lines_of_code || 0}, Complexity: ${file.complexity_score || 0}.`,
                              lines_of_code: file.lines_of_code,
                              complexity_score: file.complexity_score,
                              extension: ext
                            });
                          }}
                          style={{ 
                            overflow: 'hidden', 
                            textOverflow: 'ellipsis', 
                            whiteSpace: 'nowrap',
                            padding: '0.2rem 0',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            transition: 'color 0.15s'
                          }}
                          onMouseEnter={e => e.currentTarget.style.color = '#fff'}
                          onMouseLeave={e => e.currentTarget.style.color = '#a0a0b0'}
                        >
                          <span style={{ display: 'flex', alignItems: 'center' }}>
                            {getFileIcon(ext)}
                          </span>
                          <span>{file.filename}</span>
                        </div>
                      );
                    })}
                  </div>
                );
              }
            })}
            </>
            )}

          </div>

          {/* Canvas HUD indicators */}
          <div style={{
            position: 'absolute', bottom: '1rem', right: '1rem',
            fontSize: '0.7rem', color: 'rgba(255,255,255,0.2)',
            fontFamily: 'JetBrains Mono, monospace', pointerEvents: 'none'
          }}>
            {Math.round(transform.scale * 100)}% · drag to pan · scroll to zoom
          </div>
          <button onClick={resetView} style={{
            position: 'absolute', bottom: '1rem', left: '1rem',
            padding: '0.35rem 0.5rem', borderRadius: '6px', fontSize: '0.75rem',
            border: '1px solid rgba(250,204,21,0.15)', background: 'rgba(25,25,30,0.85)',
            color: 'rgba(255,255,255,0.6)', cursor: 'pointer', zIndex: 10,
            display: 'flex', alignItems: 'center', gap: '0.25rem'
          }}
            onMouseEnter={e => e.currentTarget.style.color = '#fff'}
            onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.6)'}
          >
            <Maximize2 size={12} /> Fit Canvas
          </button>
        </div>
      </div>

      {/* ── Right Slidable Detail Panel ── */}
      <div style={{
        width: selectedNode ? '380px' : '0px',
        borderLeft: selectedNode ? '1px solid rgba(250,204,21,0.2)' : 'none',
        borderTop: selectedNode ? '1px solid rgba(250,204,21,0.2)' : 'none',
        borderBottom: selectedNode ? '1px solid rgba(250,204,21,0.2)' : 'none',
        borderRadius: selectedNode ? '12px 0 0 12px' : '0px',
        height: '100%',
        background: 'rgba(15, 15, 22, 0.95)',
        backdropFilter: 'blur(16px)',
        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: selectedNode ? '-4px 0 24px rgba(0,0,0,0.6)' : 'none',
        flexShrink: 0,
        zIndex: 40
      }}>
        {selectedNode && (
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '1.5rem', boxSizing: 'border-box', overflowY: 'auto' }}>
            {/* Panel Title */}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '1.5rem', gap: '1rem', flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                {selectedNode.type === 'root' && <FolderOpen size={20} style={{ color: '#facc15' }} />}
                {selectedNode.type === 'folder' && getFolderIcon(selectedNode.label)}
                {selectedNode.type === 'leaf' && getFileIcon(selectedNode.extension)}
                <span style={{ 
                  fontSize: '1.05rem', 
                  fontWeight: 800, 
                  color: '#fff', 
                  wordBreak: 'break-all', 
                  fontFamily: 'Outfit, sans-serif',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}>
                  {selectedNode.label}
                </span>
              </div>
              <button 
                onClick={() => setSelectedNode(null)}
                style={{
                  background: 'none', border: 'none', color: 'rgba(255,255,255,0.4)', cursor: 'pointer',
                  padding: '0.2rem', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  transition: 'color 0.2s', flexShrink: 0
                }}
                onMouseEnter={e => e.currentTarget.style.color = '#fff'}
                onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.4)'}
              >
                <X size={18} />
              </button>
            </div>

            {/* Panel Body */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '1.25rem', minHeight: 0 }}>
              
              {/* Type Badge & Info */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                <span style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Type
                </span>
                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#facc15' }}>
                  {selectedNode.type === 'root' && 'Project Root Directory'}
                  {selectedNode.type === 'folder' && 'Directory Folder'}
                  {selectedNode.type === 'leaf' && 'File Module'}
                </span>
                {selectedNode.path && (
                  <span style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.45)', fontFamily: 'JetBrains Mono, monospace', wordBreak: 'break-all' }}>
                    {selectedNode.path}
                  </span>
                )}
              </div>

              {/* Description/Explanation section */}
              <div>
                <span style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Explanation
                </span>
                <div style={{
                  marginTop: '0.4rem', padding: '0.85rem 1rem', borderRadius: '8px',
                  background: 'rgba(250,204,21,0.02)', border: '1px solid rgba(250,204,21,0.08)',
                  color: 'rgba(255,255,255,0.75)', fontSize: '0.82rem', lineHeight: '1.45',
                }}>
                  {selectedNode.type === 'leaf' ? (
                    loadingFile ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'rgba(255,255,255,0.4)', padding: '0.25rem 0' }}>
                        <RefreshCw size={14} className="animate-spin" />
                        Loading explanation...
                      </div>
                    ) : (
                      getBriefExplanation(selectedNode.label, selectedNode.path, fileDetails?.summary || selectedNode.desc)
                    )
                  ) : (
                    selectedNode.desc
                  )}
                </div>
              </div>

              {/* Metrics Grid for Files */}
              {selectedNode.type === 'leaf' && (
                <div>
                  <span style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Code Metrics
                  </span>
                  <div style={{
                    display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', marginTop: '0.4rem'
                  }}>
                    <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: '6px', padding: '0.5rem', textAlign: 'center' }}>
                      <div style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.4)' }}>Lines of Code</div>
                      <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#fff', marginTop: '0.15rem' }}>
                        {loadingFile ? '...' : (fileDetails?.lines_of_code || selectedNode.lines_of_code || '0')}
                      </div>
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: '6px', padding: '0.5rem', textAlign: 'center' }}>
                      <div style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.4)' }}>Complexity</div>
                      <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#fff', marginTop: '0.15rem' }}>
                        {loadingFile ? '...' : (fileDetails?.complexity_score || selectedNode.complexity_score || '0')}
                      </div>
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: '6px', padding: '0.5rem', textAlign: 'center' }}>
                      <div style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.4)' }}>Imports (Out)</div>
                      <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#fff', marginTop: '0.15rem' }}>
                        {loadingFile ? '...' : (fileDetails?.fan_out || '0')}
                      </div>
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: '6px', padding: '0.5rem', textAlign: 'center' }}>
                      <div style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.4)' }}>Imported By (In)</div>
                      <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#fff', marginTop: '0.15rem' }}>
                        {loadingFile ? '...' : (fileDetails?.fan_in || '0')}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* AST Symbols for Files */}
              {selectedNode.type === 'leaf' && !loadingFile && fileDetails?.symbols && fileDetails.symbols.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                  <span style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Symbols Defined ({fileDetails.symbols.length})
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginTop: '0.4rem', overflowY: 'auto', paddingRight: '0.2rem' }}>
                    {fileDetails.symbols.map((sym, sIdx) => (
                      <span 
                        key={sIdx} 
                        className="repo-tag" 
                        style={{ 
                          fontSize: '0.68rem', 
                          padding: '0.12rem 0.4rem', 
                          borderLeft: sym.type === 'class' ? '2px solid var(--accent-secondary)' : (sym.type === 'route' ? '2px solid var(--accent-primary)' : '1px solid var(--border-glass)')
                        }}
                      >
                        {sym.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Files in Folder list for Folder Node */}
              {selectedNode.type === 'folder' && selectedNode.files && selectedNode.files.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
                  <span style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.4rem' }}>
                    Files inside directory ({selectedNode.files.length})
                  </span>
                  <div style={{
                    display: 'flex', flexDirection: 'column', gap: '0.35rem', overflowY: 'auto', paddingRight: '0.25rem'
                  }}>
                    {selectedNode.files.map((file, idx) => {
                      const ext = file.extension || ('.' + file.filename.split('.').pop());
                      return (
                        <div 
                          key={idx}
                          onClick={() => {
                            // Select file & load details
                            onSelectFile(file.id);
                            setSelectedNode({
                              id: `file_${file.id}`,
                              fileId: file.id,
                              label: file.filename,
                              path: file.path,
                              type: 'leaf',
                              desc: `File: ${file.path}. LOC: ${file.lines_of_code || 0}, Complexity: ${file.complexity_score || 0}.`,
                              lines_of_code: file.lines_of_code,
                              complexity_score: file.complexity_score,
                              extension: ext
                            });
                          }}
                          style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem',
                            padding: '0.45rem 0.6rem', borderRadius: '6px',
                            border: '1px solid rgba(255,255,255,0.04)', background: 'rgba(255,255,255,0.01)',
                            cursor: 'pointer', transition: 'all 0.15s'
                          }}
                          onMouseEnter={e => {
                            e.currentTarget.style.border = '1px solid rgba(250,204,21,0.2)';
                            e.currentTarget.style.background = 'rgba(250,204,21,0.02)';
                          }}
                          onMouseLeave={e => {
                            e.currentTarget.style.border = '1px solid rgba(255,255,255,0.04)';
                            e.currentTarget.style.background = 'rgba(255,255,255,0.01)';
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0, flex: 1 }}>
                            {getFileIcon(ext)}
                            <span style={{ fontSize: '0.78rem', color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {file.filename}
                            </span>
                          </div>
                          <span style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.3)', flexShrink: 0 }}>
                            {file.lines_of_code || 0} LOC
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Action button to switch to File Explorer */}
              {selectedNode.type === 'leaf' && setActiveNavTab && (
                <button 
                  onClick={() => {
                    setActiveNavTab('files');
                  }}
                  style={{
                    marginTop: 'auto', padding: '0.6rem 1rem', borderRadius: '8px',
                    border: '1px solid #facc15', background: 'rgba(250,204,21,0.08)',
                    color: '#facc15', fontWeight: 700, fontSize: '0.8rem',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.45rem',
                    cursor: 'pointer', transition: 'all 0.2s', boxShadow: '0 0 10px rgba(250,204,21,0.1)',
                    flexShrink: 0
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.background = '#facc15';
                    e.currentTarget.style.color = '#000';
                    e.currentTarget.style.boxShadow = '0 0 15px rgba(250,204,21,0.3)';
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.background = 'rgba(250,204,21,0.08)';
                    e.currentTarget.style.color = '#facc15';
                    e.currentTarget.style.boxShadow = '0 0 10px rgba(250,204,21,0.1)';
                  }}
                >
                  <Code size={14} />
                  Open in Files Explorer
                </button>
              )}

            </div>
          </div>
        )}
      </div>

    </div>
  );
};
