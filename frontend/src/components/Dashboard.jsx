import React, { useState, useEffect } from 'react';
import { RefreshCw, Layers, FileCode, Sparkles } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { apiFetch } from '../utils/api';

export const Dashboard = ({ repoId, repoDetails }) => {
  const [summary, setSummary] = useState('');
  const [loading, setLoading] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  useEffect(() => {
    if (!repoId) return;
    let cancelled = false;
    setLoading(true);
    apiFetch(`/api/repositories/${repoId}/codebase-summary`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setSummary(data?.summary || '');
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [repoId]);

  const handleRegenerate = async () => {
    if (!repoId || regenerating) return;
    setRegenerating(true);
    try {
      const resp = await apiFetch(`/api/repositories/${repoId}/codebase-summary/regenerate`, { method: 'POST' });
      const data = await resp.json();
      if (data?.summary) setSummary(data.summary);
    } finally {
      setRegenerating(false);
    }
  };

  const techs = repoDetails?.technologies || {};
  const techEntries = Object.entries(techs).flatMap(([cat, items]) =>
    Array.isArray(items) ? items.map((item) => ({ cat, name: item })) : []
  );

  return (
    <div style={{ maxWidth: '1120px', margin: '0 auto', padding: '28px 24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Top Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        <div className="nb-card" style={{ padding: '18px', background: '#FFD600' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', marginBottom: '6px' }}>
            Total Files Indexed
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FileCode size={24} /> {repoDetails?.files?.length || 0}
          </div>
        </div>

        <div className="nb-card" style={{ padding: '18px', background: '#FFFFFF' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', marginBottom: '6px', color: '#6D28D9' }}>
            Technologies Detected
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Layers size={24} /> {techEntries.length}
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(260px, 1fr)', gap: '20px', alignItems: 'start' }}>
        {/* Summary Card */}
        <div className="nb-card" style={{ padding: '22px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '1.05rem' }}>
              <Sparkles size={18} style={{ color: '#6D28D9' }} /> Codebase Summary
            </div>
            <button onClick={handleRegenerate} disabled={regenerating} className="nb-btn nb-btn-secondary" style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
              <RefreshCw size={14} className={regenerating ? 'animate-spin' : ''} />
              {regenerating ? 'Regenerating...' : 'Regenerate'}
            </button>
          </div>

          {loading ? (
            <p style={{ color: '#4B5563' }}>Generating codebase summary...</p>
          ) : summary ? (
            <div style={{ lineHeight: 1.65, fontSize: '0.94rem', color: '#111111' }}>
              <ReactMarkdown>{summary}</ReactMarkdown>
            </div>
          ) : (
            <p style={{ color: '#4B5563' }}>No summary available yet. Click Regenerate.</p>
          )}
        </div>

        {/* Tech Stack Card */}
        <div className="nb-card" style={{ padding: '22px' }}>
          <h3 style={{ fontWeight: 800, fontSize: '1rem', marginBottom: '14px' }}>Tech Stack</h3>
          {techEntries.length === 0 ? (
            <p style={{ color: '#4B5563', fontSize: '0.88rem' }}>No technologies detected.</p>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {techEntries.map((t, idx) => (
                <span key={idx} className="nb-badge" style={{ background: idx % 2 === 0 ? '#FEF3C7' : '#EDE9FE' }}>
                  {t.name}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
