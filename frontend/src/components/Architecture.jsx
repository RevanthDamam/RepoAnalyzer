import React, { useState, useEffect, useLayoutEffect, useRef, useMemo } from 'react';
import { RefreshCw, GitBranch, ExternalLink, X } from 'lucide-react';
import { apiFetch } from '../utils/api';

export const Architecture = ({ repoId, files, onSelectFile }) => {
  const [archJson, setArchJson] = useState(null);
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState('');
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [edgeCoords, setEdgeCoords] = useState([]);

  const canvasRef = useRef(null);
  const nodeRefs = useRef({});

  useEffect(() => {
    if (!repoId) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    apiFetch(`/api/repositories/${repoId}/architecture`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setArchJson(data?.architecture_json || null);
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || 'Failed to load architecture.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [repoId]);

  const handleRegenerate = async () => {
    if (!repoId || regenerating) return;
    setRegenerating(true);
    setError('');
    try {
      const resp = await apiFetch(`/api/repositories/${repoId}/architecture/regenerate`, { method: 'POST' });
      const res = await resp.json();
      if (res?.architecture_json) {
        setArchJson(res.architecture_json);
        setSelectedNodeId(null);
      } else {
        setError(res?.error || 'Backend returned empty architecture.');
      }
    } catch (err) {
      setError(err?.message || 'Failed to regenerate architecture.');
    } finally {
      setRegenerating(false);
    }
  };

  // Compute connected nodes for click-to-trace
  const connectedSet = useMemo(() => {
    if (!selectedNodeId || !archJson?.edges) return null;
    const set = new Set([selectedNodeId]);
    archJson.edges.forEach((e) => {
      if (e.from === selectedNodeId) set.add(e.to);
      if (e.to === selectedNodeId) set.add(e.from);
    });
    return set;
  }, [selectedNodeId, archJson]);

  // Measure DOM positions of nodes to draw SVG edges
  const measureEdges = () => {
    const canvas = canvasRef.current;
    if (!canvas || !archJson?.edges) {
      setEdgeCoords([]);
      return;
    }
    const cRect = canvas.getBoundingClientRect();
    const coords = archJson.edges
      .map((edge) => {
        const fromEl = nodeRefs.current[edge.from];
        const toEl = nodeRefs.current[edge.to];
        if (!fromEl || !toEl) return null;
        const fRect = fromEl.getBoundingClientRect();
        const tRect = toEl.getBoundingClientRect();
        const sameRow = Math.abs(fRect.top - tRect.top) < 30;
        if (sameRow) {
          const leftToRight = fRect.left <= tRect.left;
          return {
            ...edge,
            sameRow: true,
            x1: (leftToRight ? fRect.right : fRect.left) - cRect.left,
            y1: fRect.top - cRect.top + fRect.height / 2,
            x2: (leftToRight ? tRect.left : tRect.right) - cRect.left,
            y2: tRect.top - cRect.top + tRect.height / 2,
          };
        }
        return {
          ...edge,
          sameRow: false,
          x1: fRect.left - cRect.left + fRect.width / 2,
          y1: fRect.bottom - cRect.top,
          x2: tRect.left - cRect.left + tRect.width / 2,
          y2: tRect.top - cRect.top,
        };
      })
      .filter(Boolean);
    setEdgeCoords(coords);
  };

  useLayoutEffect(() => {
    measureEdges();
    const ro = new ResizeObserver(measureEdges);
    if (canvasRef.current) ro.observe(canvasRef.current);
    return () => ro.disconnect();
  }, [archJson]);

  const selectedNode = archJson?.nodes?.find((n) => n.id === selectedNodeId);
  const matchedFile = selectedNode?.file && files?.find((f) =>
    f.filename?.toLowerCase() === selectedNode.file.toLowerCase() ||
    f.path?.toLowerCase().endsWith(selectedNode.file.toLowerCase())
  );

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '24px', height: '100%', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Toolbar */}
      <div className="nb-card" style={{ padding: '12px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 800, fontSize: '1rem' }}>
          <GitBranch size={18} style={{ color: '#6D28D9' }} />
          <span>System Architecture Flow</span>
          {selectedNode && (
            <span className="nb-badge" style={{ background: '#FFD600', marginLeft: '8px' }}>
              Tracing: {selectedNode.label}
              <X size={13} style={{ cursor: 'pointer' }} onClick={() => setSelectedNodeId(null)} />
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {matchedFile && onSelectFile && (
            <button onClick={() => onSelectFile(matchedFile.id)} className="nb-btn nb-btn-secondary" style={{ padding: '7px 12px', fontSize: '0.82rem' }}>
              <ExternalLink size={14} /> Open {matchedFile.filename}
            </button>
          )}
          <button onClick={handleRegenerate} disabled={regenerating} className="nb-btn" style={{ padding: '7px 14px', fontSize: '0.82rem' }}>
            <RefreshCw size={14} className={regenerating ? 'animate-spin' : ''} />
            {regenerating ? 'Generating...' : archJson ? 'Regenerate Flow' : 'Generate System Flow'}
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div className="nb-card" style={{ flex: 1, overflow: 'auto', padding: '32px', background: '#FFFDF5', position: 'relative' }}>
        {loading ? (
          <div style={{ textAlign: 'center', marginTop: '80px', fontWeight: 700, color: '#6D28D9' }}>
            Loading system flow...
          </div>
        ) : error ? (
          <div className="nb-card" style={{ maxWidth: '600px', margin: '60px auto', padding: '14px 18px', background: '#FEE2E2', color: '#991B1B', fontWeight: 600 }}>
            {error}
          </div>
        ) : !archJson?.groups?.length ? (
          <div style={{ textAlign: 'center', marginTop: '80px', color: '#4B5563', fontWeight: 600 }}>
            Click <strong>Generate System Flow</strong> above to build the architecture diagram.
          </div>
        ) : (
          <div ref={canvasRef} style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '48px', minWidth: '720px' }}>
            {/* SVG Edges Overlay */}
            <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 10, overflow: 'visible' }}>
              <defs>
                <marker id="nb-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                  <polygon points="0 0, 8 4, 0 8" fill="#111111" />
                </marker>
                <marker id="nb-arrow-active" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                  <polygon points="0 0, 8 4, 0 8" fill="#6D28D9" />
                </marker>
              </defs>
              {edgeCoords.map((e, idx) => {
                const isActive = selectedNodeId && (e.from === selectedNodeId || e.to === selectedNodeId);
                const dimmed = selectedNodeId && !isActive;
                const mx = (e.x1 + e.x2) / 2;
                const my = (e.y1 + e.y2) / 2;
                const d = e.sameRow
                  ? `M ${e.x1} ${e.y1} C ${mx} ${e.y1}, ${mx} ${e.y2}, ${e.x2} ${e.y2}`
                  : `M ${e.x1} ${e.y1} C ${e.x1} ${my}, ${e.x2} ${my}, ${e.x2} ${e.y2}`;
                return (
                  <g key={idx} style={{ opacity: dimmed ? 0.18 : 1, transition: 'opacity 0.2s' }}>
                    <path
                      d={d}
                      fill="none"
                      stroke={isActive ? '#6D28D9' : '#111111'}
                      strokeWidth={isActive ? 2.6 : 2}
                      strokeDasharray="6 5"
                      markerEnd={isActive ? 'url(#nb-arrow-active)' : 'url(#nb-arrow)'}
                    />
                    {e.label && (() => {
                      const pw = Math.max(84, e.label.length * 7 + 20);
                      return (
                        <g transform={`translate(${(e.x1 + e.x2) / 2}, ${my})`}>
                          <rect x={-pw / 2} y="-11" width={pw} height="22" rx="6" fill="#FFFDF5" stroke="#111111" strokeWidth="1.5" />
                          <text textAnchor="middle" dominantBaseline="central" fontSize="11" fontWeight="700" fill="#111111">
                            {e.label}
                          </text>
                        </g>
                      );
                    })()}
                  </g>
                );
              })}
            </svg>

            {/* Layered Groups */}
            {archJson.groups.map((group) => {
              const groupNodes = (archJson.nodes || []).filter((n) => n.group === group.id);
              if (groupNodes.length === 0) return null;
              return (
                <div
                  key={group.id}
                  className="nb-card"
                  style={{ padding: '22px', background: '#FFFFFF', position: 'relative', zIndex: 2 }}
                >
                  <div style={{ marginBottom: '16px' }}>
                    <span className="nb-badge" style={{ background: group.accent || '#FFD600', fontSize: '0.8rem' }}>
                      {group.label}
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '36px' }}>
                    {groupNodes.map((node) => {
                      const isSelected = node.id === selectedNodeId;
                      const isConnected = connectedSet ? connectedSet.has(node.id) : true;
                      return (
                        <div
                          key={node.id}
                          ref={(el) => { nodeRefs.current[node.id] = el; }}
                          onClick={() => setSelectedNodeId(isSelected ? null : node.id)}
                          className="nb-card"
                          style={{
                            padding: '14px 16px',
                            cursor: 'pointer',
                            background: isSelected ? '#FFD600' : '#FFFDF5',
                            boxShadow: isSelected ? '4px 4px 0px #6D28D9' : '3px 3px 0px #111111',
                            opacity: isConnected ? 1 : 0.35,
                            transition: 'opacity 0.2s, transform 0.12s, background 0.15s',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                            <span style={{ fontWeight: 800, fontSize: '0.92rem' }}>{node.label}</span>
                            {node.role && (
                              <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '2px 7px', borderRadius: '999px', border: '1.5px solid #111111', background: '#FFFFFF' }}>
                                {node.role}
                              </span>
                            )}
                          </div>
                          {node.file && (
                            <div className="mono" title={node.file} style={{ fontSize: '0.75rem', color: '#6D28D9', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {node.file}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
