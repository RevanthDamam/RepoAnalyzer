import React, { useState } from 'react';
import { Send, Bot, User } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { apiFetch } from '../utils/api';

export const ChatInterface = ({ repoId, repoName }) => {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: `Ask me anything about **${repoName || 'this repository'}**!` },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSend = async (e) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || loading) return;

    setMessages((prev) => [...prev, { role: 'user', content: q }]);
    setInput('');
    setLoading(true);

    try {
      const resp = await apiFetch(`/api/repositories/${repoId}/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q }),
      });
      const data = await resp.json();
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: data?.answer || data?.detail || 'No response.' },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `Error: ${err?.message || 'Failed to query.'}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '880px', margin: '0 auto', height: '100%', display: 'flex', flexDirection: 'column', padding: '20px 24px', gap: '16px' }}>
      <div className="nb-card" style={{ flex: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {messages.map((m, idx) => (
          <div
            key={idx}
            style={{
              alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
              maxWidth: '82%',
              padding: '12px 16px',
              border: '2px solid #111111',
              borderRadius: '12px',
              boxShadow: '3px 3px 0px #111111',
              background: m.role === 'user' ? '#FFD600' : '#FEF3C7',
              fontSize: '0.9rem',
              lineHeight: 1.55,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 800, fontSize: '0.75rem', marginBottom: '4px' }}>
              {m.role === 'user' ? <User size={13} /> : <Bot size={13} />}
              {m.role === 'user' ? 'You' : 'RepoAnalyzer AI'}
            </div>
            <ReactMarkdown>{m.content}</ReactMarkdown>
          </div>
        ))}
        {loading && (
          <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#6D28D9' }}>Thinking...</div>
        )}
      </div>

      <form onSubmit={handleSend} className="nb-card" style={{ display: 'flex', gap: '10px', padding: '10px' }}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about routes, architecture, or how a feature works..."
          style={{ flex: 1, border: 'none', outline: 'none', padding: '8px 12px', fontSize: '0.92rem', background: 'transparent' }}
        />
        <button type="submit" disabled={loading || !input.trim()} className="nb-btn">
          <Send size={15} /> Send
        </button>
      </form>
    </div>
  );
};
