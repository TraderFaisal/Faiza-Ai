import React, { useState } from 'react';
import { Check, Download, MessageSquare, Pencil, Pin, Plus, Search, Trash2, X } from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { apiClient } from '../../services/apiClient.ts';

export const SessionHistoryDrawer: React.FC = () => {
  const {
    sessionDrawerOpen,
    setSessionDrawerOpen,
    conversations,
    activeConversationId,
    selectConversation,
    createNewConversation,
    renameConversation,
    togglePinConversation,
    deleteConversation,
    searchConversations,
    setHudChatOpen,
  } = useFaiza();

  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  if (!sessionDrawerOpen) return null;

  const pinned = conversations.filter((c) => c.isPinned);
  const regular = conversations.filter((c) => !c.isPinned);

  const handleExport = async (id: string, title: string) => {
    try {
      const data = await apiClient.listMessages(id);
      const md = [
        `# ${title}`,
        `Exported: ${new Date().toISOString()}`,
        '',
        ...data.messages.map(
          (m) => `### ${m.role === 'user' ? 'You' : 'FAIZA'} (${new Date(m.createdAt).toLocaleString()})\n${m.content}\n`
        ),
      ].join('\n');
      const blob = new Blob([md], { type: 'text/markdown' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'faiza-chat'}.md`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // ignore export failure
    }
  };

  const renderRow = (conv: (typeof conversations)[0]) => {
    const isActive = conv.id === activeConversationId;
    const isEditing = editingId === conv.id;

    return (
      <div
        key={conv.id}
        className={`group flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm transition-colors ${
          isActive
            ? 'bg-[#B78CFF]/15 text-[#EAF0FA] border border-[#B78CFF]/35'
            : 'text-[#8E9BB2] hover:bg-white/5 hover:text-[#EAF0FA] border border-transparent'
        }`}
      >
        {isEditing ? (
          <div className="flex items-center gap-1 flex-1 min-w-0">
            <input
              type="text"
              value={editingTitle}
              onChange={(e) => setEditingTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && editingTitle.trim()) {
                  void renameConversation(conv.id, editingTitle.trim());
                  setEditingId(null);
                }
                if (e.key === 'Escape') setEditingId(null);
              }}
              autoFocus
              className="flex-1 min-w-0 bg-[#070911] border border-[#77DDF7]/50 rounded px-2 py-1 text-xs text-[#EAF0FA] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (editingTitle.trim()) void renameConversation(conv.id, editingTitle.trim());
                setEditingId(null);
              }}
              aria-label="Save title"
              className="p-1 text-[#77DDF7]"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                void selectConversation(conv.id);
                setHudChatOpen(true);
                setSessionDrawerOpen(false);
              }}
              className="flex items-center gap-2 flex-1 min-w-0 text-left"
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-70" />
              <span className="truncate">{conv.title}</span>
            </button>
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => void togglePinConversation(conv.id, !conv.isPinned)}
                aria-label="Pin session"
                className={`p-1 rounded hover:bg-white/10 ${conv.isPinned ? 'text-[#B78CFF]' : ''}`}
              >
                <Pin className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingId(conv.id);
                  setEditingTitle(conv.title);
                }}
                aria-label="Rename session"
                className="p-1 rounded hover:bg-white/10"
              >
                <Pencil className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => void handleExport(conv.id, conv.title)}
                aria-label="Export session"
                className="p-1 rounded hover:bg-white/10"
              >
                <Download className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => void deleteConversation(conv.id)}
                aria-label="Delete session"
                className="p-1 rounded hover:bg-rose-500/20 hover:text-rose-400"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-xs"
        onClick={() => setSessionDrawerOpen(false)}
      />
      <aside className="relative z-10 w-80 max-w-[85vw] h-full flex flex-col bg-[#090E1B] border-r border-[#77DDF7]/30 text-[#EAF0FA] shadow-2xl">
        <div className="p-4 border-b border-white/10 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              void createNewConversation();
              setHudChatOpen(true);
              setSessionDrawerOpen(false);
            }}
            className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium bg-[#17112A] border border-[#B78CFF]/45 hover:border-[#77DDF7]"
          >
            <Plus className="w-4 h-4 text-[#77DDF7]" />
            <span>New Session</span>
          </button>
          <button
            type="button"
            onClick={() => setSessionDrawerOpen(false)}
            aria-label="Close session history"
            className="p-2 rounded-lg text-[#8E9BB2] hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#8E9BB2]" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                void searchConversations(e.target.value);
              }}
              placeholder="Search conversations..."
              className="w-full pl-8 pr-3 py-2 rounded-lg text-xs bg-[#070911] border border-white/10 focus:outline-none focus:border-[#77DDF7]"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-4">
          {pinned.length > 0 && (
            <div className="space-y-1">
              <p className="px-2 text-[11px] font-mono text-[#B78CFF]">PINNED</p>
              {pinned.map(renderRow)}
            </div>
          )}
          <div className="space-y-1">
            <p className="px-2 text-[11px] font-mono text-[#8E9BB2]">CONVERSATIONS</p>
            {regular.length === 0 && pinned.length === 0 ? (
              <p className="px-2 py-3 text-xs text-[#8E9BB2]">No conversations yet.</p>
            ) : (
              regular.map(renderRow)
            )}
          </div>
        </div>
      </aside>
    </div>
  );
};
