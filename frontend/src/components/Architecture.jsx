import React, { useState, useEffect, useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  MarkerType,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import dagre from '@dagrejs/dagre';
import { RefreshCw, GitBranch, ExternalLink, X } from 'lucide-react';
import { apiFetch } from '../utils/api';

const NODE_W = 240;
const NODE_H = 88;

const NeoNode = ({ data }) => {
  const { label, file, role, groupLabel, accent, isSelected, isDimmed } = data;
  return (
    <div
      style={{
        width: NODE_W,
        minHeight: NODE_H,
        padding: '10px 14px',
        background: isSelected ? '#FFD600' : '#FFFFFF',
        border: '2px solid #111111',
        borderRadius: '10px',
        boxShadow: isSelected ? '4px 4px 0px #6D28D9' : '3px 3px 0px #111111',
        opacity: isDimmed ? 0.3 : 1,
        transition: 'opacity 0.2s, background 0.15s, box-shadow 0.15s',
        cursor: 'pointer',
      }}
    >
      <Handle type="target" position={Position.Top} style={{ background: '#111111', width: 8, height: 8 }} />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
        {groupLabel && (
          <span style={{ fontSize: '0.65rem', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', border: '1.5px solid #111111', background: accent || '#FEF3C7' }}>
            {groupLabel}
          </span>
        )}
        {role && (
          <span style={{ fontSize: '0.65rem', fontWeight: 700, color: '#4B5563' }}>
            {role}
          </span>
        )}
      </div>
      <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#111111', marginBottom: '3px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {label}
      </div>
      {file && (
        <div className="mono" title={file} style={{ fontSize: '0.72rem', color: '#6D28D9', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {file}
        </div>
      )}
      <Handle type="source" position={Position.Bottom} style={{ background: '#111111', width: 8, height: 8 }} />
    </div>
  );
};

const nodeTypes = { neo: NeoNode };

const buildDagreLayout = (archJson, selectedNodeId) => {
  if (!archJson?.nodes?.length) return { nodes: [], edges: [] };

  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: 'TB', nodesep: 65, ranksep: 90, marginx: 40, marginy: 40 });

  const groupMap = {};
  (archJson.groups || []).forEach((gr) => { groupMap[gr.id] = gr; });

  const connectedSet = new Set();
  if (selectedNodeId) {
    connectedSet.add(selectedNodeId);
    (archJson.edges || []).forEach((e) => {
      if (e.from === selectedNodeId) connectedSet.add(e.to);
      if (e.to === selectedNodeId) connectedSet.add(e.from);
    });
  }

  archJson.nodes.forEach((n) => g.setNode(n.id, { width: NODE_W, height: NODE_H }));
  (archJson.edges || []).forEach((e) => {
    if (g.hasNode(e.from) && g.hasNode(e.to)) g.setEdge(e.from, e.to);
  });

  dagre.layout(g);

  const nodes = archJson.nodes.map((n) => {
    const pos = g.node(n.id);
    const gr = groupMap[n.group] || {};
    return {
      id: n.id,
      type: 'neo',
      position: { x: pos.x - NODE_W / 2, y: pos.y - NODE_H / 2 },
      data: {
        label: n.label,
        file: n.file,
        role: n.role,
        groupLabel: gr.label,
        accent: gr.accent,
        isSelected: n.id === selectedNodeId,
        isDimmed: Boolean(selectedNodeId && !connectedSet.has(n.id)),
      },
    };
  });

  const edges = (archJson.edges || []).map((e, idx) => {
    const isActive = selectedNodeId && (e.from === selectedNodeId || e.to === selectedNodeId);
    const dimmed = selectedNodeId && !isActive;
    return {
      id: `e_${idx}_${e.from}_${e.to}`,
      source: e.from,
      target: e.to,
      type: 'smoothstep',
      animated: true,
      label: e.label || '',
      style: {
        stroke: isActive ? '#6D28D9' : '#111111',
        strokeWidth: isActive ? 2.5 : 2,
        opacity: dimmed ? 0.2 : 1,
      },
      labelStyle: { fill: '#111111', fontWeight: 700, fontSize: 11 },
      labelBgStyle: { fill: '#FFFDF5', stroke: '#111111', strokeWidth: 1.5, rx: 6, ry: 6 },
      labelBgPadding: [6, 4],
      markerEnd: { type: MarkerType.ArrowClosed, color: isActive ? '#6D28D9' : '#111111' },
    };
  });

  return { nodes, edges };
};

export const Architecture = ({ repoId, files, onSelectFile }) => {
  const [archJson, setArchJson] = useState(null);
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState('');
  const [selectedNodeId, setSelectedNodeId] = useState(null);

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

  const { nodes, edges } = useMemo(
    () => buildDagreLayout(archJson, selectedNodeId),
    [archJson, selectedNodeId]
  );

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

      {/* Tree Canvas */}
      <div className="nb-card" style={{ flex: 1, overflow: 'hidden', background: '#FFFDF5' }}>
        {loading ? (
          <div style={{ textAlign: 'center', marginTop: '80px', fontWeight: 700, color: '#6D28D9' }}>
            Loading system flow...
          </div>
        ) : error ? (
          <div className="nb-card" style={{ maxWidth: '600px', margin: '60px auto', padding: '14px 18px', background: '#FEE2E2', color: '#991B1B', fontWeight: 600 }}>
            {error}
          </div>
        ) : nodes.length === 0 ? (
          <div style={{ textAlign: 'center', marginTop: '80px', color: '#4B5563', fontWeight: 600 }}>
            Click <strong>Generate System Flow</strong> above to build the architecture diagram.
          </div>
        ) : (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodeClick={(_, node) => setSelectedNodeId((prev) => (prev === node.id ? null : node.id))}
            onPaneClick={() => setSelectedNodeId(null)}
            fitView
            fitViewOptions={{ padding: 0.2 }}
          >
            <Background gap={24} size={1.5} color="rgba(17,17,17,0.12)" />
            <Controls />
            <MiniMap nodeColor="#FFD600" maskColor="rgba(255, 253, 245, 0.7)" />
          </ReactFlow>
        )}
      </div>
    </div>
  );
};
