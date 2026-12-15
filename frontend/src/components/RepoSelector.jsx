import React, { useState } from 'react';
import { Zap, Trash2, FolderGit2, ArrowRight, Loader2 } from 'lucide-react';
import { apiFetch } from '../utils/api';

export const RepoSelector = ({ repos, onRefresh, onSelectRepo }) => {
  const [inputPath, setInputPath] = useState('');
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');

  const handleScan = async (e) => {
    e.preventDefault();
    const target = inputPath.trim();
    if (!target || scanning) return;

    setScanning(true);
    setError('');
    setProgress({ message: 'Starting scan...', percent: 2 });

    try {
      const resp = await apiFetch('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: target }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.detail || 'Scan failed');

      const repoId = data.repo_id || data.id;
      const poll = setInterval(async () => {
        try {
          const pRes = await apiFetch(`/api/repositories/${repoId}/progress`);
          const pData = await pRes.json();
          setProgress(pData);
          if (pData.percent >= 100 || pData.message === 'completed') {
            clearInterval(poll);
            setScanning(false);
            setInputPath('');
            await onRefresh();
            onSelectRepo(repoId);
          } else if (pData.message === 'failed') {
            clearInterval(poll);
            setScanning(false);
            setError('Repository scan failed. Check backend logs.');
          }
        } catch {
          clearInterval(poll);
          setScanning(false);
        }
      }, 1200);
    } catch (err) {
      setError(err?.message || 'Failed to start scan.');
      setScanning(false);
    }
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    try {
      await apiFetch(`/api/repositories/${id}`, { method: 'DELETE' });
      onRefresh();
    } catch (err) {
      console.error('Delete failed:', err);
    }
  };

  return (
    <div style={{ minHeight: '100vh', padding: '24px' }}>
      <div style={{ maxWidth: '1040px', margin: '0 auto' }}>
        {/* Header */}
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '48px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              background: '#FFD600', border: '2px solid #111111', borderRadius: '8px',
              padding: '6px 10px', boxShadow: '3px 3px 0px #111111', fontWeight: 800,
            }}>
              <Zap size={18} style={{ display: 'inline', verticalAlign: 'middle' }} />
            </div>
            <span style={{ fontWeight: 800, fontSize: '1.25rem', letterSpacing: '-0.02em' }}>
              RepoAnalyzer
            </span>
          </div>
          <span className="nb-badge" style={{ background: '#F472B6', color: '#111111' }}>
            v2.0 Flow Edition
          </span>
        </header>

        {/* Hero */}
        <section style={{ textAlign: 'center', marginBottom: '48px' }}>
          <div className="nb-badge" style={{ marginBottom: '18px', background: '#FEF3C7' }}>
            <Zap size={14} /> AI-POWERED REPO ANALYZER
          </div>
          <h1 style={{
            fontSize: 'clamp(2.2rem, 5vw, 3.6rem)', fontWeight: 800,
            lineHeight: 1.1, letterSpacing: '-0.03em', marginBottom: '16px',
          }}>
            Understand the repo <br />
            before you{' '}
            <span style={{
              background: '#FFD600', padding: '2px 12px', border: '2px solid #111111',
              borderRadius: '10px', boxShadow: '4px 4px 0px #6D28D9', display: 'inline-block',
            }}>
              touch the code.
            </span>
          </h1>
          <p style={{ color: '#374151', fontSize: '1.05rem', maxWidth: '580px', margin: '0 auto 28px' }}>
            Paste a public GitHub URL or local path to get the system architecture flow, tech stack, and AI chat in seconds.
          </p>

          {/* Scan Form */}
          <form onSubmit={handleScan} className="nb-card" style={{
            display: 'flex', gap: '10px', padding: '10px', maxWidth: '680px', margin: '0 auto',
          }}>
            <input
              type="text"
              value={inputPath}
              onChange={(e) => setInputPath(e.target.value)}
              placeholder="https://github.com/user/repo or C:/Projects/my-app"
              className="mono"
              style={{
                flex: 1, border: 'none', outline: 'none', padding: '8px 12px',
                fontSize: '0.9rem', background: 'transparent', color: '#111111',
              }}
            />
            <button type="submit" disabled={scanning || !inputPath.trim()} className="nb-btn">
              {scanning ? <Loader2 size={16} className="animate-spin" /> : <Zap size={16} />}
              {scanning ? 'Scanning...' : 'Explain'}
              {!scanning && <ArrowRight size={16} />}
            </button>
          </form>

          {progress && scanning && (
            <div className="nb-card" style={{
              maxWidth: '680px', margin: '14px auto 0', padding: '12px 16px',
              background: '#FEF3C7', textAlign: 'left',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', fontWeight: 700, marginBottom: '6px' }}>
                <span>{progress.message}</span>
                <span>{Math.round(progress.percent || 0)}%</span>
              </div>
              <div style={{ height: '8px', background: '#FFFFFF', border: '2px solid #111111', borderRadius: '999px', overflow: 'hidden' }}>
                <div style={{ width: `${progress.percent || 0}%`, height: '100%', background: '#6D28D9', transition: 'width 0.3s ease' }} />
              </div>
            </div>
          )}

          {error && (
            <div className="nb-card" style={{
              maxWidth: '680px', margin: '14px auto 0', padding: '10px 14px',
              background: '#FEE2E2', color: '#991B1B', fontSize: '0.85rem', fontWeight: 600,
            }}>
              {error}
            </div>
          )}
        </section>

        {/* Scanned Repositories */}
        <section>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 800 }}>Scanned Repositories</h2>
            <span className="nb-badge" style={{ background: '#FFD600' }}>{repos.length}</span>
          </div>

          {repos.length === 0 ? (
            <div className="nb-card" style={{ padding: '32px', textAlign: 'center', color: '#4B5563' }}>
              No repositories scanned yet. Paste a GitHub URL above to get started!
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '16px' }}>
              {repos.map((repo) => (
                <div
                  key={repo.id}
                  onClick={() => onSelectRepo(repo.id)}
                  className="nb-card"
                  style={{ padding: '18px', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: '12px' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <FolderGit2 size={18} style={{ color: '#6D28D9', flexShrink: 0 }} />
                      <span style={{ fontWeight: 800, fontSize: '1rem', wordBreak: 'break-word' }}>{repo.name}</span>
                    </div>
                    <button
                      onClick={(e) => handleDelete(e, repo.id)}
                      title="Delete repository"
                      style={{
                        background: '#FEE2E2', border: '2px solid #111111', borderRadius: '6px',
                        padding: '4px 6px', cursor: 'pointer', color: '#991B1B',
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <span className="nb-badge" style={{ background: repo.status === 'completed' ? '#84CC16' : '#FEF3C7' }}>
                      {repo.status || 'unknown'}
                    </span>
                    {repo.file_count != null && (
                      <span className="nb-badge" style={{ background: '#FFFFFF' }}>
                        {repo.file_count} files
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
