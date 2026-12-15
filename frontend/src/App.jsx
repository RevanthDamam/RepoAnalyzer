import React, { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, LayoutDashboard, GitBranch, FolderCode, MessageSquare } from 'lucide-react';
import { apiFetch } from './utils/api';
import { RepoSelector } from './components/RepoSelector';
import { Dashboard } from './components/Dashboard';
import { Architecture } from './components/Architecture';
import { FilesView } from './components/FilesView';
import { ChatInterface } from './components/ChatInterface';

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'architecture', label: 'Architecture', icon: GitBranch },
  { id: 'files', label: 'Files', icon: FolderCode },
  { id: 'chat', label: 'AI Chat', icon: MessageSquare },
];

export default function App() {
  const [repos, setRepos] = useState([]);
  const [selectedRepoId, setSelectedRepoId] = useState(null);
  const [repoDetails, setRepoDetails] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedFileId, setSelectedFileId] = useState(null);

  const loadRepos = useCallback(async () => {
    try {
      const res = await apiFetch('/api/repositories');
      const data = await res.json();
      if (Array.isArray(data)) setRepos(data);
    } catch (err) {
      console.error('Failed to load repositories:', err);
    }
  }, []);

  useEffect(() => {
    loadRepos();
  }, [loadRepos]);

  useEffect(() => {
    if (!selectedRepoId) {
      setRepoDetails(null);
      return;
    }
    let cancelled = false;
    apiFetch(`/api/repositories/${selectedRepoId}`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setRepoDetails(data);
      })
      .catch((err) => console.error('Failed to load repo details:', err));
    return () => { cancelled = true; };
  }, [selectedRepoId]);

  const handleSelectFile = (fileId) => {
    setSelectedFileId(fileId);
    setActiveTab('files');
  };

  if (!selectedRepoId) {
    return (
      <RepoSelector
        repos={repos}
        onRefresh={loadRepos}
        onSelectRepo={(id) => {
          setSelectedRepoId(id);
          setActiveTab('overview');
          setSelectedFileId(null);
        }}
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
      {/* Top Navigation */}
      <header style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '12px 24px', background: '#FFFFFF', borderBottom: '2px solid #111111',
        flexShrink: 0, gap: '16px', flexWrap: 'wrap',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button
            className="nb-btn nb-btn-secondary"
            style={{ padding: '6px 12px' }}
            onClick={() => setSelectedRepoId(null)}
          >
            <ArrowLeft size={16} /> Repos
          </button>
          <span style={{ fontWeight: 800, fontSize: '1.05rem' }}>
            {repoDetails?.name || `Repository #${selectedRepoId}`}
          </span>
        </div>

        <nav style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className="nb-btn"
                style={{
                  padding: '7px 14px',
                  background: active ? '#FFD600' : '#FFFFFF',
                  boxShadow: active ? '3px 3px 0px #6D28D9' : '2px 2px 0px #111111',
                }}
              >
                <Icon size={15} /> {label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main style={{ flex: 1, overflow: 'auto' }}>
        {activeTab === 'overview' && (
          <Dashboard repoId={selectedRepoId} repoDetails={repoDetails} />
        )}
        {activeTab === 'architecture' && (
          <Architecture
            repoId={selectedRepoId}
            files={repoDetails?.files || []}
            onSelectFile={handleSelectFile}
          />
        )}
        {activeTab === 'files' && (
          <FilesView
            repoId={selectedRepoId}
            files={repoDetails?.files || []}
            selectedFileId={selectedFileId}
            onSelectFile={setSelectedFileId}
          />
        )}
        {activeTab === 'chat' && (
          <ChatInterface repoId={selectedRepoId} repoName={repoDetails?.name} />
        )}
      </main>
    </div>
  );
}
