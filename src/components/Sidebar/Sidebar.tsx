import React, { useState } from 'react';
import {
  BookOpen,
  Brain,
  Briefcase,
  Check,
  CheckSquare,
  Compass,
  Download,
  Flame,
  Globe,
  HeartHandshake,
  LayoutTemplate,
  Mail,
  MessageSquare,
  Monitor,
  Pencil,
  Pin,
  Plus,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Sliders,
  Smartphone,
  Terminal,
  Trash2,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { apiClient } from '../../services/apiClient.ts';
import type { AppPage } from '../../types/faiza.ts';

interface SidebarProps {
  open: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ open, onCloseMobile }) => {
  const {
    firebaseUser,
    conversations,
    activeConversationId,
    selectConversation,
    createNewConversation,
    renameConversation,
    togglePinConversation,
    deleteConversation,
    searchConversations,
    activePage,
    setActivePage,
    userProfile,
    entitlement,
    openGmailHub,
    gmailConnected,
    openPublicApisHub,
    featureFlags,
    preferences,
    isSavageModeActive,
  } = useFaiza();

  const isAdminUser = Boolean(
    userProfile?.isAdmin ||
      firebaseUser?.email?.toLowerCase() === 'faisal.sokal55@gmail.com'
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const handleSearch = (val: string) => {
    setSearchQuery(val);
    void searchConversations(val);
  };

  const handleStartRename = (id: string, currentTitle: string) => {
    setEditingId(id);
    setEditingTitle(currentTitle);
  };

  const handleConfirmRename = async (id: string) => {
    if (editingTitle.trim()) {
      await renameConversation(id, editingTitle.trim());
    }
    setEditingId(null);
  };

  const handleExportConversation = async (id: string, title: string) => {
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

  const navigate = (page: AppPage) => {
    setActivePage(page);
    onCloseMobile();
  };

  const pinned = conversations.filter((c) => c.isPinned);
  const regular = conversations.filter((c) => !c.isPinned);

  const renderConversationRow = (conv: (typeof conversations)[0]) => {
    const isActive = conv.id === activeConversationId && activePage === 'hud';
    const isEditing = editingId === conv.id;

    return (
      <div
        key={conv.id}
        className={`group flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm transition-colors ${
          isActive
            ? 'bg-[#B78CFF]/15 text-slate-900 dark:text-[#EAF0FA] border border-[#B78CFF]/30'
            : 'text-slate-600 dark:text-[#8E9BB2] hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-[#EAF0FA] border border-transparent'
        }`}
      >
        {isEditing ? (
          <div className="flex items-center gap-1 flex-1 min-w-0">
            <input
              type="text"
              value={editingTitle}
              onChange={(e) => setEditingTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleConfirmRename(conv.id);
                if (e.key === 'Escape') setEditingId(null);
              }}
              autoFocus
              className="flex-1 min-w-0 bg-white dark:bg-[#070911] border border-[#77DDF7]/50 rounded px-2 py-1 text-xs text-slate-900 dark:text-[#EAF0FA] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void handleConfirmRename(conv.id)}
              aria-label="Save title"
              className="p-1 text-[#77DDF7] hover:text-white"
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
                setActivePage('hud');
                onCloseMobile();
              }}
              className="flex items-center gap-2 flex-1 min-w-0 text-left"
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-70" />
              <span className="truncate">{conv.title}</span>
            </button>
            <div className="flex items-center gap-0.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity shrink-0">
              <button
                type="button"
                onClick={() => void togglePinConversation(conv.id, !conv.isPinned)}
                aria-label={conv.isPinned ? 'Unpin chat' : 'Pin chat'}
                className={`p-1 rounded hover:bg-white/10 ${conv.isPinned ? 'text-[#B78CFF]' : ''}`}
              >
                <Pin className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => handleStartRename(conv.id, conv.title)}
                aria-label="Rename chat"
                className="p-1 rounded hover:bg-white/10"
              >
                <Pencil className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => void handleExportConversation(conv.id, conv.title)}
                aria-label="Export chat"
                className="p-1 rounded hover:bg-white/10"
              >
                <Download className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => void deleteConversation(conv.id)}
                aria-label="Delete chat"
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

  const sidebarContent = (
    <aside className="w-72 h-full flex flex-col bg-slate-50 dark:bg-[#0C1220] border-r border-slate-200 dark:border-white/10 select-none">
      <div className="p-3 border-b border-slate-200 dark:border-white/10 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            void createNewConversation();
            onCloseMobile();
          }}
          className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium bg-[#17112A] text-[#EAF0FA] border border-[#B78CFF]/40 hover:border-[#77DDF7]/60 transition-colors"
        >
          <Plus className="w-4 h-4 text-[#77DDF7]" />
          <span>New Session</span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close menu"
          className="lg:hidden p-2 rounded-lg text-slate-500 dark:text-[#8E9BB2] hover:bg-white/5"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-3 pt-3 pb-2">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-[#8E9BB2]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder="Search sessions..."
            className="w-full pl-8 pr-3 py-2 text-xs rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-[#EAF0FA] placeholder:text-slate-400 dark:placeholder:text-[#8E9BB2] focus:outline-none focus:border-[#77DDF7]/60"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-4">
        {pinned.length > 0 && (
          <div className="space-y-1">
            <p className="px-2 text-[11px] font-medium text-slate-400 dark:text-[#8E9BB2]">
              Pinned
            </p>
            {pinned.map(renderConversationRow)}
          </div>
        )}

        <div className="space-y-1">
          <p className="px-2 text-[11px] font-medium text-slate-400 dark:text-[#8E9BB2]">
            Conversations
          </p>
          {regular.length === 0 && pinned.length === 0 ? (
            <p className="px-2 py-3 text-xs text-slate-400 dark:text-[#8E9BB2]">
              No sessions yet. Say hello to FAIZA.
            </p>
          ) : (
            regular.map(renderConversationRow)
          )}
        </div>
      </div>

      <div className="p-3 border-t border-slate-200 dark:border-white/10 space-y-1">
        {featureFlags.companionBehaviors && (
          <button
            type="button"
            onClick={() => navigate('companion')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
              activePage === 'companion'
                ? 'bg-[#9870FF]/20 text-slate-900 dark:text-[#F4F6FF] border border-[#9870FF]/35'
                : 'text-slate-600 dark:text-[#A2A8BC] hover:bg-slate-200/60 dark:hover:bg-white/5'
            }`}
          >
            <HeartHandshake className="w-4 h-4 text-[#C4A5FF]" />
            <span>Companion Mode</span>
          </button>
        )}

        {preferences.savageModeEnabled !== false && (
          <button
            type="button"
            onClick={() => navigate('savage')}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
              activePage === 'savage' || isSavageModeActive
                ? 'bg-gradient-to-r from-fuchsia-600/20 to-rose-600/20 text-slate-900 dark:text-fuchsia-100 border border-fuchsia-400/45'
                : 'text-slate-600 dark:text-[#A2A8BC] hover:bg-slate-200/60 dark:hover:bg-white/5'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Flame className="w-4 h-4 text-rose-400" />
              <span>Savage Mode</span>
            </span>
            {isSavageModeActive && (
              <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300">
                ON
              </span>
            )}
          </button>
        )}

        {featureFlags.islamicMode && (
          <button
            type="button"
            onClick={() => navigate('islamic')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
              activePage === 'islamic'
                ? 'bg-emerald-500/15 text-slate-900 dark:text-[#F4F6FF] border border-emerald-400/40'
                : 'text-slate-600 dark:text-[#A2A8BC] hover:bg-slate-200/60 dark:hover:bg-white/5'
            }`}
          >
            <BookOpen className="w-4 h-4 text-emerald-400" />
            <span>Islamic Guide</span>
          </button>
        )}

        {featureFlags.businessmanMode && (
          <button
            type="button"
            onClick={() => navigate('business')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
              activePage === 'business'
                ? 'bg-amber-400/15 text-slate-900 dark:text-[#F4F6FF] border border-amber-400/45'
                : 'text-slate-600 dark:text-[#A2A8BC] hover:bg-slate-200/60 dark:hover:bg-white/5'
            }`}
          >
            <Briefcase className="w-4 h-4 text-amber-400" />
            <span>Business Brain</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => navigate('tools')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
            activePage === 'tools'
              ? 'bg-[#67DFFF]/15 text-slate-900 dark:text-[#F4F6FF] border border-[#67DFFF]/35'
              : 'text-slate-600 dark:text-[#A2A8BC] hover:bg-slate-200/60 dark:hover:bg-white/5'
          }`}
        >
          <Wrench className="w-4 h-4 text-[#67DFFF]" />
          <span>Smart Tools Center</span>
        </button>

        {featureFlags.gmailIntegration && (
          <button
            type="button"
            onClick={() => {
              openGmailHub('compose');
              onCloseMobile();
            }}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-[#8E9BB2] hover:bg-slate-200/60 dark:hover:bg-white/5 transition-colors"
          >
            <span className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-[#77DDF7]" />
              <span>Gmail &amp; AI Mail</span>
            </span>
            {gmailConnected && (
              <span className="w-2 h-2 rounded-full bg-emerald-400" title="Connected" />
            )}
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            openPublicApisHub();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-[#8E9BB2] hover:bg-slate-200/60 dark:hover:bg-white/5 transition-colors"
        >
          <Globe className="w-4 h-4 text-[#77DDF7]" />
          <span>Public APIs Explorer</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('browser')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
            activePage === 'browser'
              ? 'bg-[#77DDF7]/15 text-slate-900 dark:text-[#EAF0FA]'
              : 'text-slate-600 dark:text-[#8E9BB2] hover:bg-slate-200/60 dark:hover:bg-white/5'
          }`}
        >
          <Compass className="w-4 h-4 text-[#77DDF7]" />
          <span>Inbuilt AI Browser</span>
        </button>

        {featureFlags.screenVision && (
          <button
            type="button"
            onClick={() => navigate('vision')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
              activePage === 'vision'
                ? 'bg-[#77DDF7]/15 text-slate-900 dark:text-[#EAF0FA]'
                : 'text-slate-600 dark:text-[#8E9BB2] hover:bg-slate-200/60 dark:hover:bg-white/5'
            }`}
          >
            <Monitor className="w-4 h-4 text-[#77DDF7]" />
            <span>Screen Vision</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => navigate('device')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
            activePage === 'device'
              ? 'bg-[#B78CFF]/15 text-slate-900 dark:text-[#EAF0FA]'
              : 'text-slate-600 dark:text-[#8E9BB2] hover:bg-slate-200/60 dark:hover:bg-white/5'
          }`}
        >
          <Shield className="w-4 h-4 text-[#B78CFF]" />
          <span>Device Control</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('mobile-control')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
            activePage === 'mobile-control'
              ? 'bg-[#77DDF7]/15 text-slate-900 dark:text-[#EAF0FA]'
              : 'text-slate-600 dark:text-[#8E9BB2] hover:bg-slate-200/60 dark:hover:bg-white/5'
          }`}
        >
          <Smartphone className="w-4 h-4 text-[#77DDF7]" />
          <span>Mobile Control Center</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('tasks')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
            activePage === 'tasks'
              ? 'bg-[#B78CFF]/15 text-slate-900 dark:text-[#EAF0FA]'
              : 'text-slate-600 dark:text-[#8E9BB2] hover:bg-slate-200/60 dark:hover:bg-white/5'
          }`}
        >
          <CheckSquare className="w-4 h-4 text-[#77DDF7]" />
          <span>Task Center</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('memory')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
            activePage === 'memory'
              ? 'bg-[#B78CFF]/15 text-slate-900 dark:text-[#EAF0FA]'
              : 'text-slate-600 dark:text-[#8E9BB2] hover:bg-slate-200/60 dark:hover:bg-white/5'
          }`}
        >
          <Brain className="w-4 h-4 text-[#B78CFF]" />
          <span>Memory &amp; Projects</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('personality')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
            activePage === 'personality'
              ? 'bg-[#B78CFF]/15 text-slate-900 dark:text-[#EAF0FA]'
              : 'text-slate-600 dark:text-[#8E9BB2] hover:bg-slate-200/60 dark:hover:bg-white/5'
          }`}
        >
          <Sliders className="w-4 h-4 text-[#F0A8D5]" />
          <span>Personality Studio</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('designlab')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
            activePage === 'designlab'
              ? 'bg-[#B78CFF]/15 text-slate-900 dark:text-[#EAF0FA]'
              : 'text-slate-600 dark:text-[#8E9BB2] hover:bg-slate-200/60 dark:hover:bg-white/5'
          }`}
        >
          <LayoutTemplate className="w-4 h-4 text-[#77DDF7]" />
          <span>UI Design Lab</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('billing')}
          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
            activePage === 'billing'
              ? 'bg-[#B78CFF]/15 text-slate-900 dark:text-[#EAF0FA]'
              : 'text-slate-600 dark:text-[#8E9BB2] hover:bg-slate-200/60 dark:hover:bg-white/5'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#B78CFF]" />
            <span>Plans &amp; License</span>
          </span>
          {entitlement && (
            <span className="font-mono text-[10px] text-[#77DDF7]">{entitlement.effectivePlanCode}</span>
          )}
        </button>

        <button
          type="button"
          onClick={() => navigate('userpanel')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
            activePage === 'userpanel'
              ? 'bg-[#B78CFF]/15 text-slate-900 dark:text-[#EAF0FA]'
              : 'text-slate-600 dark:text-[#8E9BB2] hover:bg-slate-200/60 dark:hover:bg-white/5'
          }`}
        >
          <User className="w-4 h-4 text-[#77DDF7]" />
          <span>User Panel</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('settings')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
            activePage === 'settings'
              ? 'bg-[#B78CFF]/15 text-slate-900 dark:text-[#EAF0FA]'
              : 'text-slate-600 dark:text-[#8E9BB2] hover:bg-slate-200/60 dark:hover:bg-white/5'
          }`}
        >
          <Settings className="w-4 h-4 text-[#77DDF7]" />
          <span>Voice &amp; Settings</span>
        </button>

        {isAdminUser && (
          <button
            type="button"
            onClick={() => navigate('admin')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
              activePage === 'admin'
                ? 'bg-[#B78CFF]/15 text-slate-900 dark:text-[#EAF0FA]'
                : 'text-slate-600 dark:text-[#8E9BB2] hover:bg-slate-200/60 dark:hover:bg-white/5'
            }`}
          >
            <Terminal className="w-4 h-4 text-[#77DDF7]" />
            <span>Admin Panel</span>
          </button>
        )}
      </div>
    </aside>
  );

  return (
    <>
      <div
        className={`hidden lg:block shrink-0 transition-all duration-200 overflow-hidden ${
          open ? 'w-72' : 'w-0'
        }`}
      >
        {sidebarContent}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
