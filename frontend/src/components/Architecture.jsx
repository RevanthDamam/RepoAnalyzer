import React, { useState, useEffect } from 'react';
import { RefreshCw, ZoomIn, ZoomOut, RotateCcw, Copy, Check, GitBranch } from 'lucide-react';
import mermaid from 'mermaid';
import { apiFetch } from '../utils/api';

mermaid.initialize({
  startOnLoad: false,
  theme: 'base',
  securityLevel: 'loose',
  flowchart: { curve: 'basis', padding: 20, htmlLabels: true },
  themeVariables: {
    darkMode: true,
    background: 'transparent',
    fontFamily: "'Inter', system-ui, sans-serif",
    fontSize: '13px',
    primaryColor: '#141426',
    primaryTextColor: '#f8fafc',
    primaryBorderColor: 'rgba(250, 204, 21, 0.55)',
    secondaryColor: '#10101e',
    secondaryTextColor: '#e2e8f0',
    secondaryBorderColor: 'rgba(148, 163, 184, 0.25)',
    tertiaryColor: 'rgba(255, 255, 255, 0.03)',
    tertiaryTextColor: '#facc15',
    tertiaryBorderColor: 'rgba(250, 204, 21, 0.22)',
    lineColor: 'rgba(250, 204, 21, 0.65)',
    edgeLabelBackground: '#0b0b14',
    clusterBkg: 'rgba(20, 20, 38, 0.65)',
    clusterBorder: 'rgba(250, 204, 21, 0.28)',
    titleColor: '#facc15',
  },
  themeCSS: `
    .node rect, .node polygon, .node circle, .node path {
      rx: 8px;
      ry: 8px;
      stroke-width: 1.4px;
    }
    .cluster rect {
      rx: 12px;
      ry: 12px;
      stroke-width: 1.2px;
    }
    .cluster-label .nodeLabel {
      color: #facc15 !important;
      font-weight: 600 !important;
      letter-spacing: 0.04em;
    }
    .edgeLabel {
      font-size: 11px !important;
      color: #cbd5e1 !important;
    }
  `,
});

export const Architecture = ({ repoId }) => {
  const [flowCode, setFlowCode] = useState('');
  const [svgHtml, setSvgHtml] = useState('');
  const [loading, setLoading] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState('');
  const [zoom, setZoom] = useState(1);
  const [copied, setCopied] = useState(false);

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
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || 'Failed to load architecture.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [repoId]);

  useEffect(() => {
    if (!flowCode) {
      setSvgHtml('');
      return;
    }
    let cancelled = false;
    setError('');
    const sanitized = flowCode.replace(/\[\(([^"\]]+)\)\]/g, '[("$1")]');
    const id = `arch_mermaid_${Date.now()}`;
    mermaid
      .render(id, sanitized)
      .then(({ svg }) => {
        if (!cancelled) setSvgHtml(svg);
      })
      .catch((err) => {
        console.error('[Architecture] Mermaid render error:', err);
        if (!cancelled) {
          setSvgHtml('');
          setError(`Mermaid render error: ${err?.message || 'invalid syntax'}`);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [flowCode]);

  const handleRegenerate = async () => {
    if (!repoId || regenerating) return;
    setRegenerating(true);
    setError('');
    try {
      const resp = await apiFetch(`/api/repositories/${repoId}/architecture/regenerate`, {
        method: 'POST',
      });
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

  const handleCopy = () => {
    if (!flowCode) return;
    navigator.clipboard.writeText(flowCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: '#0b0b14', color: '#e2e8f0' }}>
      {/* Toolbar */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '12px 20px', borderBottom: '1px solid rgba(255,255,255,0.08)',
        background: '#0f0f1a', flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <GitBranch size={18} style={{ color: '#facc15' }} />
          <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>System Architecture Flow</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.15).toFixed(2)))}
            title="Zoom Out"
            style={btnStyle}
          >
            <ZoomOut size={15} />
          </button>
          <span style={{ fontSize: '0.78rem', minWidth: '44px', textAlign: 'center', color: '#94a3b8' }}>
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom((z) => Math.min(2.2, +(z + 0.15).toFixed(2)))}
            title="Zoom In"
            style={btnStyle}
          >
            <ZoomIn size={15} />
          </button>
          <button onClick={() => setZoom(1)} title="Reset Zoom" style={btnStyle}>
            <RotateCcw size={15} />
          </button>

          {flowCode && (
            <button onClick={handleCopy} title="Copy Mermaid" style={btnStyle}>
              {copied ? <Check size={15} style={{ color: '#4ade80' }} /> : <Copy size={15} />}
            </button>
          )}

          <button
            onClick={handleRegenerate}
            disabled={regenerating}
            style={{
              display: 'flex', alignItems: 'center', gap: '6px',
              background: '#facc15', color: '#0f0f1a', border: 'none',
              borderRadius: '6px', padding: '6px 12px', fontWeight: 600,
              fontSize: '0.8rem', cursor: regenerating ? 'wait' : 'pointer',
              opacity: regenerating ? 0.7 : 1,
            }}
          >
            <RefreshCw size={14} className={regenerating ? 'animate-spin' : ''} />
            {regenerating ? 'Generating...' : flowCode ? 'Regenerate Flow' : 'Generate System Flow'}
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div style={{
        flex: 1, overflow: 'auto', padding: '28px',
        display: 'flex', justifyContent: 'center', alignItems: 'flex-start',
        backgroundImage: 'radial-gradient(rgba(250, 204, 21, 0.14) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
      }}>
        {loading ? (
          <div style={{ marginTop: '80px', color: '#94a3b8', fontSize: '0.9rem' }}>
            Loading architecture flow...
          </div>
        ) : error ? (
          <div style={{
            marginTop: '60px', padding: '16px 20px', borderRadius: '8px',
            background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.35)',
            color: '#fca5a5', maxWidth: '600px', fontSize: '0.85rem',
          }}>
            {error}
          </div>
        ) : svgHtml ? (
          <div
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: 'top center',
              transition: 'transform 0.15s ease',
            }}
            dangerouslySetInnerHTML={{ __html: svgHtml }}
          />
        ) : (
          <div style={{ marginTop: '80px', textAlign: 'center', color: '#94a3b8', fontSize: '0.9rem' }}>
            No system flow generated yet. Click <strong>Generate System Flow</strong> above.
          </div>
        )}
      </div>
    </div>
  );
};

const btnStyle = {
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  background: 'rgba(255,255,255,0.06)', color: '#e2e8f0',
  border: '1px solid rgba(255,255,255,0.1)', borderRadius: '6px',
  padding: '6px 8px', cursor: 'pointer',
};

export default Architecture;
