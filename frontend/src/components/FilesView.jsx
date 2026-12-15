import React, { useState, useEffect } from 'react';
import { FileCode, Search } from 'lucide-react';
import { apiFetch } from '../utils/api';

export const FilesView = ({ repoId, files, selectedFileId, onSelectFile }) => {
  const [search, setSearch] = useState('');
  const [fileData, setFileData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!repoId || !selectedFileId) {
      setFileData(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    apiFetch(`/api/repositories/${repoId}/file/${selectedFileId}`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setFileData(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [repoId, selectedFileId]);

  const filtered = (files || []).filter((f) =>
    f.path.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', height: '100%', overflow: 'hidden' }}>
      {/* File List */}
      <aside style={{ borderRight: '2px solid #111111', background: '#FFFFFF', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div style={{ padding: '12px', borderBottom: '2px solid #111111' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', border: '2px solid #111111', borderRadius: '8px', padding: '6px 10px', background: '#FFFDF5' }}>
            <Search size={15} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter files..."
              style={{ border: 'none', outline: 'none', background: 'transparent', width: '100%', fontSize: '0.85rem' }}
            />
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '8px' }}>
          {filtered.map((f) => {
            const active = f.id === selectedFileId;
            return (
              <div
                key={f.id}
                onClick={() => onSelectFile(f.id)}
                style={{
                  display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 10px',
                  borderRadius: '8px', cursor: 'pointer', marginBottom: '4px',
                  background: active ? '#FFD600' : 'transparent',
                  border: active ? '2px solid #111111' : '2px solid transparent',
                  fontWeight: active ? 700 : 500, fontSize: '0.82rem',
                }}
              >
                <FileCode size={14} style={{ flexShrink: 0 }} />
                <span className="mono" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {f.path}
                </span>
              </div>
            );
          })}
        </div>
      </aside>

      {/* Code Viewer */}
      <section style={{ overflow: 'auto', padding: '24px' }}>
        {!selectedFileId ? (
          <div className="nb-card" style={{ padding: '32px', textAlign: 'center', color: '#4B5563' }}>
            Select a file from the left to inspect its contents.
          </div>
        ) : loading ? (
          <div className="nb-card" style={{ padding: '32px', textAlign: 'center' }}>Loading file...</div>
        ) : fileData ? (
          <div className="nb-card" style={{ overflow: 'hidden' }}>
            <div style={{ padding: '12px 18px', background: '#FEF3C7', borderBottom: '2px solid #111111', fontWeight: 700, fontSize: '0.88rem' }} className="mono">
              {fileData.path}
            </div>
            <pre className="mono" style={{ padding: '18px', overflowX: 'auto', fontSize: '0.82rem', lineHeight: 1.55, background: '#FFFFFF' }}>
              {fileData.content || '// Empty file'}
            </pre>
          </div>
        ) : null}
      </section>
    </div>
  );
};
