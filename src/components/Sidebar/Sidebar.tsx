import React, { useState } from 'react';
import {
  BellRing,
  BookMarked,
  BookOpen,
  Brain,
  Briefcase,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Compass,
  Cpu,
  Download,
  Eye,
  Flame,
  Globe,
  GraduationCap,
  HeartHandshake,
  LayoutTemplate,
  Link2,
  Mail,
  MessageSquare,
  MessageSquareText,
  Mic,
  Monitor,
  MousePointerClick,
  Network,
  Newspaper,
  Palette,
  Pencil,
  Pin,
  Plus,
  Quote,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Sliders,
  Smartphone,
  Sparkles,
  Stethoscope,
  Terminal,
  Trash2,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { apiClient } from '../../services/apiClient.ts';
import { useSwipeDrawer } from '../../hooks/useSwipeDrawer.ts';
import type { AppPage } from '../../types/faiza.ts';
import { NokiaPhoneIcon } from '../Nokia/NokiaPhoneIcon.tsx';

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
    isUltronModeActive,
    setAvatarMode,
  } = useFaiza();

  const isAdminUser = Boolean(
    userProfile?.isAdmin ||
      firebaseUser?.email?.toLowerCase() === 'faisal.sokal55@gmail.com'
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [chatsExpanded, setChatsExpanded] = useState(true);
  const swipeDrawer = useSwipeDrawer({ onClose: onCloseMobile, direction: 'left' });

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
        style={
          isActive
            ? {
                backgroundColor: 'var(--faiza-accent-soft)',
                borderColor: 'color-mix(in srgb, var(--faiza-accent) 42%, transparent)',
              }
            : undefined
        }
        className={`group flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm transition-colors border ${
          isActive
            ? 'text-slate-900 dark:text-[#EAF0FA] font-medium'
            : 'text-slate-600 dark:text-[#8E9BB2] hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-[#EAF0FA] border-transparent'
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
              className="flex-1 min-w-0 bg-white dark:bg-[#070911] border border-[var(--faiza-accent)] rounded px-2 py-1 text-xs text-slate-900 dark:text-[#EAF0FA] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void handleConfirmRename(conv.id)}
              aria-label="Save title"
              style={{ color: 'var(--faiza-accent-text)' }}
              className="p-1 hover:opacity-80"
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
                style={conv.isPinned ? { color: 'var(--faiza-accent-text)' } : undefined}
                className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-white/10"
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
    <aside className="w-72 max-w-[85vw] h-[100dvh] lg:h-full flex flex-col overflow-hidden bg-slate-50 dark:bg-[#0C1220] border-r border-slate-200 dark:border-white/10 select-none">
      <div className="shrink-0 p-3 border-b border-slate-200 dark:border-white/10 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            void createNewConversation();
            onCloseMobile();
          }}
          className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2.5 min-h-[40px] rounded-lg text-sm font-semibold faiza-theme-btn hover:opacity-95 transition-opacity"
        >
          <Plus className="w-4 h-4" />
          <span>New Session</span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close menu"
          className="lg:hidden inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-lg text-slate-500 dark:text-[#8E9BB2] hover:bg-slate-200/60 dark:hover:bg-white/5"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Single unified scrollable & swipe-friendly area so chats AND all nav items are always reachable */}
      <div
        className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y pb-[max(1.5rem,env(safe-area-inset-bottom))]"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        <div className="px-3 pt-3 pb-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-[#8E9BB2]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Search sessions..."
              className="w-full pl-8 pr-3 py-2 text-xs rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-[#EAF0FA] placeholder:text-slate-400 dark:placeholder:text-[#8E9BB2] focus:outline-none focus:border-[var(--faiza-accent)]"
            />
          </div>
        </div>

        <div className="px-3 py-1.5 space-y-3">
          <button
            type="button"
            onClick={() => setChatsExpanded((v) => !v)}
            className="w-full flex items-center justify-between px-2 py-1 text-[11px] font-medium text-slate-500 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-white rounded-md"
          >
            <span>Sessions ({conversations.length})</span>
            {chatsExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {chatsExpanded && (
            <div className="space-y-3 max-h-[38vh] overflow-y-auto overscroll-y-contain pr-0.5">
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
                  <p className="px-2 py-2.5 text-xs text-slate-400 dark:text-[#8E9BB2]">
                    No sessions yet. Say hello to FAIZA.
                  </p>
                ) : (
                  regular.map(renderConversationRow)
                )}
              </div>
            </div>
          )}
        </div>

        <div className="mt-2 p-3 border-t border-slate-200 dark:border-white/10 space-y-1">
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

        <button
          type="button"
          onClick={() => {
            setAvatarMode('ultron');
            navigate('ultron');
          }}
          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
            activePage === 'ultron' || isUltronModeActive
              ? 'bg-gradient-to-r from-red-600/20 to-orange-600/20 text-slate-900 dark:text-red-100 border border-red-500/45'
              : 'text-slate-600 dark:text-[#A2A8BC] hover:bg-slate-200/60 dark:hover:bg-white/5'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Cpu className="w-4 h-4 text-red-400" />
            <span>Ultron Mode</span>
          </span>
          {(activePage === 'ultron' || isUltronModeActive) && (
            <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-red-500/20 text-red-300">
              ON
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setAvatarMode('doctor');
            navigate('doctor');
          }}
          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
            activePage === 'doctor'
              ? 'bg-gradient-to-r from-cyan-600/20 to-teal-600/20 text-slate-900 dark:text-cyan-100 border border-cyan-400/45'
              : 'text-slate-600 dark:text-[#A2A8BC] hover:bg-slate-200/60 dark:hover:bg-white/5'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Stethoscope className="w-4 h-4 text-cyan-400" />
            <span>Doctor Mode</span>
          </span>
          {activePage === 'doctor' && (
            <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300">
              ON
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => navigate('research')}
          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
            activePage === 'research'
              ? 'bg-gradient-to-r from-red-700/25 to-rose-700/20 text-slate-900 dark:text-red-100 border border-red-500/45'
              : 'text-slate-600 dark:text-[#A2A8BC] hover:bg-slate-200/60 dark:hover:bg-white/5'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Eye className="w-4 h-4 text-red-500" />
            <span>Research HUD</span>
          </span>
          {activePage === 'research' && (
            <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-red-500/20 text-red-300">
              ON
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => navigate('skydive')}
          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
            activePage === 'skydive'
              ? 'bg-gradient-to-r from-cyan-600/25 to-sky-600/20 text-slate-900 dark:text-cyan-100 border border-cyan-400/45'
              : 'text-slate-600 dark:text-[#A2A8BC] hover:bg-slate-200/60 dark:hover:bg-white/5'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <MousePointerClick className="w-4 h-4 text-cyan-400" />
            <span>Skydive Mode</span>
          </span>
          {activePage === 'skydive' && (
            <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-200">
              ON
            </span>
          )}
        </button>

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

        {[
          { id: 'agentic' as AppPage, label: 'Agentic Mode', icon: Cpu, show: true },
          { id: 'agents' as AppPage, label: 'Multi-Agent Mode', icon: Network, show: true },
          { id: 'retro-sms' as AppPage, label: 'Retro SMS Studio', icon: MessageSquareText, show: true },
          { id: 'poster-studio' as AppPage, label: 'Poster Studio', icon: Palette, show: true },
          { id: 'news-card-studio' as AppPage, label: 'News Card Studio', icon: Newspaper, show: true },
          { id: 'caption-studio' as AppPage, label: 'Caption Writer Studio', icon: Quote, show: true },
          { id: 'ai-sir' as AppPage, label: 'AI Sir Education Hub', icon: GraduationCap, show: true },
          { id: 'books' as AppPage, label: 'FAIZA BOOKS', icon: BookMarked, show: true },
          { id: 'logo-studio' as AppPage, label: 'Mascot Logo Studio', icon: Sparkles, show: true },
          { id: 'voice-studio' as AppPage, label: 'Voice Studio', icon: Mic, show: true },
          { id: 'motion-studio' as AppPage, label: 'Motion Studio', icon: Clapperboard, show: true },
          { id: 'photolink-studio' as AppPage, label: 'Invisible PhotoLink Studio', icon: Link2, show: true },
          { id: 'notification-intelligence' as AppPage, label: 'Notification Intelligence', icon: BellRing, show: true },
          { id: 'tools' as AppPage, label: 'Smart Tools Center', icon: Wrench, show: true },
          { id: 'nokia-games' as AppPage, label: 'Nokia Retro Arcade', icon: NokiaPhoneIcon, show: true },
          { id: 'browser' as AppPage, label: 'Inbuilt AI Browser', icon: Compass, show: true },
          { id: 'vision' as AppPage, label: 'Screen Vision', icon: Monitor, show: featureFlags.screenVision },
          { id: 'device' as AppPage, label: 'Device Control', icon: Shield, show: true },
          { id: 'mobile-control' as AppPage, label: 'Mobile Control Center', icon: Smartphone, show: true },
          { id: 'tasks' as AppPage, label: 'Task Center', icon: CheckSquare, show: true },
          { id: 'memory' as AppPage, label: 'Memory & Projects', icon: Brain, show: true },
          { id: 'personality' as AppPage, label: 'Personality Studio', icon: Sliders, show: true },
          { id: 'designlab' as AppPage, label: 'UI Design Lab', icon: LayoutTemplate, show: true },
          { id: 'billing' as AppPage, label: 'Plans & License', icon: ShieldCheck, show: true, planCode: entitlement?.effectivePlanCode },
          { id: 'userpanel' as AppPage, label: 'User Panel', icon: User, show: true },
          { id: 'settings' as AppPage, label: 'Voice & Settings', icon: Settings, show: true },
          { id: 'admin' as AppPage, label: 'Admin Panel', icon: Terminal, show: isAdminUser },
        ]
          .filter((nav) => nav.show)
          .map((nav) => {
            const Icon = nav.icon;
            const active = activePage === nav.id;
            return (
              <React.Fragment key={nav.id}>
                <button
                  type="button"
                  onClick={() => navigate(nav.id)}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--faiza-accent-soft)',
                          borderColor: 'color-mix(in srgb, var(--faiza-accent) 42%, transparent)',
                        }
                      : undefined
                  }
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors border ${
                    active
                      ? 'text-slate-900 dark:text-[#F4F6FF]'
                      : 'border-transparent text-slate-600 dark:text-[#8E9BB2] hover:bg-slate-200/60 dark:hover:bg-white/5'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className="w-4 h-4 shrink-0"
                      style={{ color: 'var(--faiza-accent-text)' }}
                    />
                    <span className="truncate">{nav.label}</span>
                  </span>
                  {nav.planCode && (
                    <span
                      className="font-mono text-[10px] shrink-0"
                      style={{ color: 'var(--faiza-accent-2-text)' }}
                    >
                      {nav.planCode}
                    </span>
                  )}
                </button>
                {nav.id === 'tools' && featureFlags.gmailIntegration && (
                  <button
                    type="button"
                    onClick={() => {
                      openGmailHub('compose');
                      onCloseMobile();
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-[#8E9BB2] hover:bg-slate-200/60 dark:hover:bg-white/5 transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <Mail className="w-4 h-4" style={{ color: 'var(--faiza-accent-2-text)' }} />
                      <span>Gmail &amp; AI Mail</span>
                    </span>
                    {gmailConnected && (
                      <span className="w-2 h-2 rounded-full bg-emerald-400" title="Connected" />
                    )}
                  </button>
                )}
                {nav.id === 'tools' && (
                  <button
                    type="button"
                    onClick={() => {
                      openPublicApisHub();
                      onCloseMobile();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-[#8E9BB2] hover:bg-slate-200/60 dark:hover:bg-white/5 transition-colors"
                  >
                    <Globe className="w-4 h-4" style={{ color: 'var(--faiza-accent-2-text)' }} />
                    <span>Public APIs Explorer</span>
                  </button>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div
        className={`hidden lg:block shrink-0 h-full min-h-0 transition-all duration-200 overflow-hidden ${
          open ? 'w-72' : 'w-0'
        }`}
      >
        {sidebarContent}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
            style={{
              opacity: swipeDrawer.isDragging
                ? Math.max(0.25, 1 + swipeDrawer.dragOffsetX / 260)
                : 1,
            }}
            onClick={onCloseMobile}
          />
          <div
            className={`relative z-10 h-[100dvh] max-w-[85vw] ${
              swipeDrawer.isDragging ? '' : 'transition-transform duration-200 ease-out'
            }`}
            style={{ transform: `translate3d(${swipeDrawer.dragOffsetX}px, 0, 0)` }}
            {...swipeDrawer.handlers}
          >
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};
