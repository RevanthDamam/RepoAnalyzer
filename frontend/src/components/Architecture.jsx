import React, { useState, useEffect, useRef } from 'react';
import { RefreshCw, ZoomIn, ZoomOut, RotateCcw, GitBranch } from 'lucide-react';
import mermaid from 'mermaid';
import { apiFetch } from '../utils/api';

mermaid.initialize({
  startOnLoad: false,
  theme: 'base',
  securityLevel: 'loose',
  flowchart: {
    curve: 'basis',
    padding: 52,
    diagramPadding: 28,
    nodeSpacing: 90,
    rankSpacing: 105,
    subGraphTitleMargin: { top: 14, bottom: 16 },
    htmlLabels: true,
  },
  themeVariables: {
    darkMode: false,
    background: 'transparent',
    fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif",
    fontSize: '15px',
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
    clusterBkg: 'rgba(255, 255, 255, 0.8)',
    clusterBorder: '#111111',
    titleColor: '#6D28D9',
  },
  themeCSS: `
    .node { cursor: pointer; }
    .nodeLabel { font-weight: 600; color: #111111 !important; }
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
      fill: #FFFDF5 !important;
      rx: 12px;
      ry: 12px;
      filter: drop-shadow(4px 4px 0px #111111);
    }
    .cluster-label .nodeLabel {
      color: #6D28D9 !important;
      font-weight: 800 !important;
    }
    @keyframes flowDash {
      to { stroke-dashoffset: -28; }
    }
    .flowchart-link, .edgePath .path {
      stroke: #111111 !important;
      stroke-width: 2.2px !important;
      stroke-dasharray: 8 6;
      animation: flowDash 1.4s linear infinite;
    }
    .marker {
      fill: #111111 !important;
      stroke: #111111 !important;
    }
    .edgeLabel rect, .labelBkg {
      background-color: #FFFDF5 !important;
      fill: #FFFDF5 !important;
      rx: 6px;
      ry: 6px;
      border-radius: 6px;
      padding: 2px 8px;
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

export const Architecture = ({ repoId, files, onSelectFile }) => {
  const [flowCode, setFlowCode] = useState('');
  const [svgHtml, setSvgHtml] = useState('');
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState('');
  const [zoom, setZoom] = useState(1.25);
  const mermaidRef = useRef(null);

  useEffect(() => {
    if (!repoId) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    apiFetch(`/api/repositories/${repoId}/architecture`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) {
          setFlowCode(data?.architecture_flow || '');
          if (!data?.architecture_flow) setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err?.message || 'Failed to load architecture.');
          setLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, [repoId]);

  useEffect(() => {
    if (!flowCode) {
      setSvgHtml('');
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError('');
    const sanitized = flowCode.replace(/\[\(([^"\]]+)\)\]/g, '[("$1")]');
    const id = `arch_mermaid_${Date.now()}`;
    mermaid
      .render(id, sanitized)
      .then(({ svg }) => {
        if (!cancelled) setSvgHtml(svg);
      })
      .catch((err) => {
        if (!cancelled) {
          setSvgHtml('');
          setError(`Mermaid render error: ${err?.message || 'invalid syntax'}`);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [flowCode]);

  // Clip edge lines behind transparent edge labels
  useEffect(() => {
    const container = mermaidRef.current;
    if (!container || !svgHtml) return;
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

    // Expand cluster container boxes for extra breathing room
    svg.querySelectorAll('.cluster').forEach((cluster) => {
      const rect = cluster.querySelector('rect');
      if (!rect) return;
      const padX = 24;
      const padY = 20;
      const x = parseFloat(rect.getAttribute('x') || 0);
      const y = parseFloat(rect.getAttribute('y') || 0);
      const w = parseFloat(rect.getAttribute('width') || 0);
      const h = parseFloat(rect.getAttribute('height') || 0);
      rect.setAttribute('x', x - padX);
      rect.setAttribute('y', y - padY);
      rect.setAttribute('width', w + padX * 2);
      rect.setAttribute('height', h + padY * 2);
    });
  }, [svgHtml]);

  const handleRegenerate = async () => {
    if (!repoId || regenerating) return;
    setRegenerating(true);
    setError('');
    try {
      const resp = await apiFetch(`/api/repositories/${repoId}/architecture/regenerate`, { method: 'POST' });
      const res = await resp.json();
      if (res?.architecture_flow) {
        setFlowCode(res.architecture_flow);
      } else {
        setError(res?.error || 'Backend returned an empty flow.');
      }
    } catch (err) {
      setError(err?.message || 'Failed to regenerate flow.');
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '24px', height: '100%', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Toolbar */}
      <div className="nb-card" style={{ padding: '12px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 800, fontSize: '1rem' }}>
          <GitBranch size={18} style={{ color: '#6D28D9' }} />
          <span>System Architecture Flow</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.15).toFixed(2)))} className="nb-btn nb-btn-secondary" style={{ padding: '6px 10px' }} title="Zoom Out">
            <ZoomOut size={15} />
          </button>
          <span style={{ fontSize: '0.8rem', fontWeight: 700, minWidth: '44px', textAlign: 'center' }}>
            {Math.round(zoom * 100)}%
          </span>
          <button onClick={() => setZoom((z) => Math.min(2.2, +(z + 0.15).toFixed(2)))} className="nb-btn nb-btn-secondary" style={{ padding: '6px 10px' }} title="Zoom In">
            <ZoomIn size={15} />
          </button>
          <button onClick={() => setZoom(1)} className="nb-btn nb-btn-secondary" style={{ padding: '6px 10px' }} title="Reset Zoom">
            <RotateCcw size={15} />
          </button>
          <button onClick={handleRegenerate} disabled={regenerating} className="nb-btn" style={{ padding: '7px 14px', fontSize: '0.82rem' }}>
            <RefreshCw size={14} className={regenerating ? 'animate-spin' : ''} />
            {regenerating ? 'Generating...' : flowCode ? 'Regenerate Flow' : 'Generate System Flow'}
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div className="nb-card" style={{ flex: 1, overflow: 'auto', padding: '28px', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', background: '#FFFDF5' }}>
        {loading ? (
          <div style={{ marginTop: '80px', fontWeight: 700, color: '#6D28D9' }}>Loading system flow...</div>
        ) : error ? (
          <div className="nb-card" style={{ marginTop: '60px', padding: '14px 18px', background: '#FEE2E2', color: '#991B1B', fontWeight: 600 }}>
            {error}
          </div>
        ) : svgHtml ? (
          <div
            ref={mermaidRef}
            style={{ transform: `scale(${zoom})`, transformOrigin: 'top center', transition: 'transform 0.15s ease' }}
            onClick={(e) => {
              const nodeEl = e.target.closest('.node');
              if (!nodeEl || !files) return;
              const text = (nodeEl.textContent || '').toLowerCase();
              const matched = files.find((f) => f.filename && text.includes(f.filename.toLowerCase()));
              if (matched && onSelectFile) onSelectFile(matched.id);
            }}
            dangerouslySetInnerHTML={{ __html: svgHtml }}
          />
        ) : (
          <div style={{ marginTop: '80px', textAlign: 'center', color: '#4B5563', fontWeight: 600 }}>
            Click <strong>Generate System Flow</strong> above to build the architecture diagram.
          </div>
        )}
      </div>
    </div>
  );
};
