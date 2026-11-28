import React, { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Clock,
  Columns2,
  ExternalLink,
  Globe,
  History,
  Home,
  Languages,
  Layers,
  Link2,
  Loader2,
  MessageSquare,
  Plus,
  RotateCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { apiClient } from '../../services/apiClient.ts';

type DrawerTab = 'NONE' | 'BOOKMARKS' | 'HISTORY' | 'SETTINGS';

const STARTER_LINKS = [
  { title: 'Wikipedia · Artificial Intelligence', url: 'https://en.wikipedia.org/wiki/Artificial_intelligence' },
  { title: 'Hacker News', url: 'https://news.ycombinator.com' },
  { title: 'MDN Web Docs', url: 'https://developer.mozilla.org/en-US/' },
  { title: 'Open-Meteo Weather API', url: 'https://open-meteo.com/en/docs' },
  { title: 'arXiv CS.AI Papers', url: 'https://arxiv.org/list/cs.AI/recent' },
];

function looksLikeUrl(raw: string): boolean {
  const s = raw.trim();
  if (!s || /\s/.test(s)) return false;
  if (/^https?:\/\//i.test(s)) return true;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+([/:?#].*)?$/i.test(s);
}

export const BrowserPage: React.FC = () => {
  const {
    browserTabs,
    activeBrowserTabId,
    browserBookmarks,
    browserHistory,
    browserSettings,
    browserAiFeed,
    browserDomSignal,
    openBrowserUrl,
    searchInBrowser,
    createBrowserTab,
    closeBrowserTab,
    switchBrowserTab,
    goBackBrowserTab,
    goForwardBrowserTab,
    reloadBrowserTab,
    setBrowserTabViewMode,
    refreshBrowserLibrary,
    updateBrowserSettings,
    speakText,
  } = useFaiza();

  const activeTab = useMemo(
    () => browserTabs.find((t) => t.id === activeBrowserTabId) || browserTabs[0],
    [activeBrowserTabId, browserTabs]
  );

  const [omnibar, setOmnibar] = useState(activeTab?.url || '');
  const [drawer, setDrawer] = useState<DrawerTab>('NONE');
  const [aiPanelOpen, setAiPanelOpen] = useState(true);
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState<string>('');
  const [aiActionLabel, setAiActionLabel] = useState<string>('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [translateLang, setTranslateLang] = useState<'Bangla' | 'English' | 'Hindi' | 'Arabic'>('Bangla');

  const [homeUrlDraft, setHomeUrlDraft] = useState(browserSettings.homeUrl);
  const [savingSettings, setSavingSettings] = useState(false);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const omnibarRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void refreshBrowserLibrary();
  }, [refreshBrowserLibrary]);

  useEffect(() => {
    setHomeUrlDraft(browserSettings.homeUrl);
  }, [browserSettings.homeUrl]);

  useEffect(() => {
    if (!activeTab) return;
    if (activeTab.url.startsWith('faiza://search')) {
      setOmnibar(activeTab.searchQuery || '');
    } else {
      setOmnibar(activeTab.url || '');
    }
  }, [activeTab]);

  useEffect(() => {
    if (!browserDomSignal) return;
    const el = viewportRef.current;
    if (browserDomSignal.action === 'scroll_down' && el) {
      el.scrollBy({ top: Math.max(320, el.clientHeight * 0.72), behavior: 'smooth' });
    } else if (browserDomSignal.action === 'scroll_up' && el) {
      el.scrollBy({ top: -Math.max(320, el.clientHeight * 0.72), behavior: 'smooth' });
    } else if (browserDomSignal.action === 'scroll_top' && el) {
      el.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (browserDomSignal.action === 'focus_search') {
      omnibarRef.current?.focus();
      omnibarRef.current?.select();
    }
  }, [browserDomSignal]);

  useEffect(() => {
    if (!browserAiFeed) return;
    setAiPanelOpen(true);
    setAiActionLabel(browserAiFeed.action);
    setAiAnswer(browserAiFeed.summary);
    setAiError(null);
  }, [browserAiFeed]);

  const currentUrl = activeTab?.pageData?.finalUrl || activeTab?.url || '';
  const activeBookmark = useMemo(
    () => browserBookmarks.find((b) => b.url === currentUrl) || null,
    [browserBookmarks, currentUrl]
  );

  const loadedPageTabs = useMemo(
    () => browserTabs.filter((t) => Boolean(t.pageData && t.pageData.textContent)),
    [browserTabs]
  );

  const handleNavigateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = omnibar.trim();
    if (!raw) return;
    if (looksLikeUrl(raw)) {
      await openBrowserUrl(raw);
    } else {
      await searchInBrowser(raw);
    }
  };

  const handleToggleBookmark = async () => {
    if (!currentUrl || currentUrl.startsWith('faiza://')) return;
    if (activeBookmark) {
      await apiClient.deleteBrowserBookmark(activeBookmark.id);
    } else {
      await apiClient.addBrowserBookmark({
        url: currentUrl,
        title: activeTab?.pageData?.title || activeTab?.title || currentUrl,
        folder: 'General',
      });
    }
    await refreshBrowserLibrary();
  };

  const runAiOnCurrentPage = async (
    mode: 'summarize' | 'translate' | 'explain' | 'extract' | 'qa',
    questionOverride?: string
  ) => {
    if (!activeTab?.pageData) {
      setAiError('Open a webpage first so FAIZA can read its content.');
      return;
    }
    setAiPanelOpen(true);
    setAiBusy(true);
    setAiError(null);
    setAiActionLabel(
      mode === 'qa'
        ? 'Page Q&A'
        : mode === 'translate'
          ? `Translate (${translateLang})`
          : mode.toUpperCase()
    );
    try {
      const res = await apiClient.browserAskAi({
        mode,
        url: activeTab.pageData.finalUrl,
        title: activeTab.pageData.title,
        textContent: activeTab.pageData.textContent,
        question: questionOverride ?? aiQuestion,
        targetLanguage: translateLang,
      });
      if (!res.success) {
        setAiError(res.error || 'AI analysis failed.');
      } else {
        setAiAnswer(res.answer);
        if (mode === 'qa') setAiQuestion('');
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to analyze webpage.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleCompareOpenTabs = async () => {
    if (loadedPageTabs.length < 2) {
      setAiError('Open at least 2 webpages in separate tabs to compare them.');
      return;
    }
    setAiPanelOpen(true);
    setAiBusy(true);
    setAiError(null);
    setAiActionLabel(`Compare ${Math.min(4, loadedPageTabs.length)} Open Tabs`);
    try {
      const res = await apiClient.browserAskAi({
        mode: 'compare',
        comparePages: loadedPageTabs.slice(0, 4).map((t) => ({
          title: t.pageData!.title || t.title,
          url: t.pageData!.finalUrl,
          textContent: t.pageData!.textContent,
        })),
      });
      if (!res.success) setAiError(res.error || 'Comparison failed.');
      else setAiAnswer(res.answer);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to compare open tabs.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleSaveBrowserSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await updateBrowserSettings({
        homeUrl: homeUrlDraft.trim() || browserSettings.homeUrl,
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const recentSearchEntries = useMemo(
    () => browserHistory.filter((h) => h.entryType === 'SEARCH').slice(0, 12),
    [browserHistory]
  );

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-slate-50 dark:bg-[#070911] text-slate-900 dark:text-[#EAF0FA]">
      {/* Tab Strip */}
      <div className="shrink-0 px-3 pt-2 pb-1.5 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] flex items-center gap-1.5 overflow-x-auto">
        {browserTabs.map((tab) => {
          const isActive = tab.id === activeTab?.id;
          return (
            <div
              key={tab.id}
              className={`group flex items-center gap-2 max-w-[210px] min-w-[130px] px-2.5 py-1.5 rounded-lg border text-xs transition-colors shrink-0 ${
                isActive
                  ? 'bg-slate-100 dark:bg-[#141B34] border-[#77DDF7]/60 text-slate-900 dark:text-white'
                  : 'bg-transparent border-slate-200/70 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2] hover:bg-slate-100/70 dark:hover:bg-white/5'
              }`}
            >
              <button
                type="button"
                onClick={() => switchBrowserTab(tab.id)}
                className="flex items-center gap-1.5 flex-1 min-w-0 text-left"
              >
                {tab.loading ? (
                  <Loader2 className="w-3.5 h-3.5 text-[#77DDF7] animate-spin shrink-0" />
                ) : (
                  <Globe className="w-3.5 h-3.5 text-[#77DDF7] shrink-0" />
                )}
                <span className="truncate font-medium">{tab.title || 'New Tab'}</span>
              </button>
              <button
                type="button"
                onClick={() => closeBrowserTab(tab.id)}
                aria-label={`Close ${tab.title}`}
                className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-white/15 text-slate-400 hover:text-rose-400 shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => createBrowserTab()}
          aria-label="New Browser Tab"
          title="New Tab"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-dashed border-slate-300 dark:border-white/20 text-xs text-slate-600 dark:text-[#9AA8C7] hover:border-[#77DDF7] hover:text-[#77DDF7] shrink-0 whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">New Tab</span>
        </button>
      </div>

      {/* Navigation Toolbar & Address/Search Omnibar */}
      <div className="shrink-0 px-3 py-2 border-b border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#0B1020]/95 flex flex-wrap lg:flex-nowrap items-center gap-2">
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => void goBackBrowserTab()}
            disabled={!activeTab || activeTab.historyIndex <= 0}
            aria-label="Back"
            className="p-2 rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#CBD5EA] disabled:opacity-35 hover:border-[#77DDF7]/60"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => void goForwardBrowserTab()}
            disabled={!activeTab || activeTab.historyIndex >= activeTab.history.length - 1}
            aria-label="Forward"
            className="p-2 rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#CBD5EA] disabled:opacity-35 hover:border-[#77DDF7]/60"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => void reloadBrowserTab()}
            aria-label="Reload"
            className="p-2 rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#CBD5EA] hover:border-[#77DDF7]/60"
          >
            <RotateCw className={`w-4 h-4 ${activeTab?.loading ? 'animate-spin text-[#77DDF7]' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => void openBrowserUrl(browserSettings.homeUrl)}
            aria-label="Home"
            title={`Home (${browserSettings.homeUrl})`}
            className="p-2 rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#CBD5EA] hover:border-[#77DDF7]/60"
          >
            <Home className="w-4 h-4" />
          </button>
        </div>

        {/* Omnibar */}
        <form onSubmit={(e) => void handleNavigateSubmit(e)} className="flex-1 min-w-[200px] flex items-center gap-1.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-[#8E9BB2]" />
            <input
              ref={omnibarRef}
              type="text"
              value={omnibar}
              onChange={(e) => setOmnibar(e.target.value)}
              placeholder="Search the web or enter a URL (e.g. wikipedia.org or 'latest AI breakthroughs')..."
              className="w-full pl-9 pr-9 py-2 rounded-lg text-xs sm:text-sm bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 text-slate-900 dark:text-[#EAF0FA] placeholder:text-slate-400 dark:placeholder:text-[#7E8BA6] focus:outline-none focus:border-[#77DDF7]"
            />
            {currentUrl && !currentUrl.startsWith('faiza://') && (
              <button
                type="button"
                onClick={() => void handleToggleBookmark()}
                aria-label={activeBookmark ? 'Remove bookmark' : 'Bookmark page'}
                title={activeBookmark ? 'Bookmarked' : 'Bookmark this page'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-white/10"
              >
                <Star
                  className={`w-4 h-4 ${
                    activeBookmark ? 'text-amber-400 fill-amber-400' : 'text-slate-400 dark:text-[#8E9BB2]'
                  }`}
                />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={activeTab?.loading}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#17112A] text-[#EAF0FA] border border-[#77DDF7]/45 hover:border-[#77DDF7] whitespace-nowrap shrink-0"
          >
            Go
          </button>
        </form>

        {/* View Mode + Drawer Controls */}
        <div className="flex items-center gap-1.5 shrink-0 overflow-x-auto">
          {activeTab?.pageData && (
            <div className="flex items-center rounded-lg border border-slate-200 dark:border-white/10 p-0.5 bg-slate-100 dark:bg-[#070911]">
              <button
                type="button"
                onClick={() => setBrowserTabViewMode(activeTab.id, 'reader')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                  activeTab.viewMode === 'reader'
                    ? 'bg-white dark:bg-[#17112A] text-slate-900 dark:text-[#77DDF7]'
                    : 'text-slate-500 dark:text-[#8E9BB2]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Reader</span>
              </button>
              <button
                type="button"
                onClick={() => setBrowserTabViewMode(activeTab.id, 'live')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                  activeTab.viewMode === 'live'
                    ? 'bg-white dark:bg-[#17112A] text-slate-900 dark:text-[#77DDF7]'
                    : 'text-slate-500 dark:text-[#8E9BB2]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Live</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setDrawer((d) => (d === 'BOOKMARKS' ? 'NONE' : 'BOOKMARKS'))}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
              drawer === 'BOOKMARKS'
                ? 'border-[#B78CFF] bg-[#B78CFF]/15 text-[#B78CFF]'
                : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#CBD5EA]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Bookmarks</span>
          </button>

          <button
            type="button"
            onClick={() => setDrawer((d) => (d === 'HISTORY' ? 'NONE' : 'HISTORY'))}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
              drawer === 'HISTORY'
                ? 'border-[#77DDF7] bg-[#77DDF7]/15 text-[#77DDF7]'
                : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#CBD5EA]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">History</span>
          </button>

          <button
            type="button"
            onClick={() => setDrawer((d) => (d === 'SETTINGS' ? 'NONE' : 'SETTINGS'))}
            aria-label="Browser Settings"
            className={`p-1.5 rounded-lg border text-xs ${
              drawer === 'SETTINGS'
                ? 'border-[#77DDF7] bg-[#77DDF7]/15 text-[#77DDF7]'
                : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#CBD5EA]'
            }`}
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setAiPanelOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
              aiPanelOpen
                ? 'border-[#77DDF7]/60 bg-[#17112A] text-[#77DDF7]'
                : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#CBD5EA]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>FAIZA AI</span>
          </button>
        </div>
      </div>

      {/* Main Split Body */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Primary Browser Viewport */}
        <div ref={viewportRef} className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-6">
          {activeTab?.loading && (
            <div className="max-w-4xl mx-auto py-16 flex flex-col items-center gap-3 text-center">
              <Loader2 className="w-8 h-8 text-[#77DDF7] animate-spin" />
              <p className="text-sm font-medium text-slate-700 dark:text-[#DCE6FA]">
                Loading content via FAIZA Secure Browser Engine...
              </p>
              <p className="font-mono text-xs text-slate-500 dark:text-[#8E9BB2] break-all">
                {activeTab.url || activeTab.searchQuery}
              </p>
            </div>
          )}

          {!activeTab?.loading && activeTab?.error && (
            <div className="max-w-2xl mx-auto my-8 p-6 rounded-xl border border-rose-500/35 bg-rose-500/5 space-y-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h2 className="font-display text-base font-semibold text-rose-700 dark:text-rose-300">
                    Unable to Load Resource
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-[#DCE6FA]">
                    {activeTab.error}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {activeTab.url && !activeTab.url.startsWith('faiza://') && (
                  <button
                    type="button"
                    onClick={() => void reloadBrowserTab()}
                    className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#17112A] text-[#EAF0FA] border border-[#77DDF7]/45"
                  >
                    Retry URL
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void searchInBrowser(activeTab.searchQuery || activeTab.url)}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-300 dark:border-white/15"
                >
                  Search Web Instead
                </button>
              </div>
            </div>
          )}

          {/* Empty Start Page */}
          {!activeTab?.loading &&
            !activeTab?.error &&
            !activeTab?.pageData &&
            !activeTab?.searchData && (
              <div className="max-w-4xl mx-auto py-6 space-y-8">
                <div className="p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-5">
                  <div className="space-y-1">
                    <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">
                      FAIZA Inbuilt AI Browser
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-[#8E9BB2]">
                      Real Google Search grounding via Gemini, SSRF-guarded webpage reading, multi-tab comparison, and grounded Q&amp;A.
                    </p>
                  </div>

                  <form
                    onSubmit={(e) => void handleNavigateSubmit(e)}
                    className="flex flex-col sm:flex-row gap-2.5"
                  >
                    <input
                      type="text"
                      value={omnibar}
                      onChange={(e) => setOmnibar(e.target.value)}
                      placeholder="Ask the web anything or paste an https:// URL..."
                      className="flex-1 px-4 py-3 rounded-xl text-sm bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
                    />
                    <button
                      type="submit"
                      className="px-5 py-3 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] whitespace-nowrap"
                    >
                      Search or Open
                    </button>
                  </form>

                  <div className="space-y-2">
                    <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-[#8E9BB2]">
                      Quick Destinations
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {STARTER_LINKS.map((item) => (
                        <button
                          key={item.url}
                          type="button"
                          onClick={() => void openBrowserUrl(item.url)}
                          className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] hover:border-[#77DDF7]/60 text-left transition-colors"
                        >
                          <p className="text-xs font-semibold truncate">{item.title}</p>
                          <p className="font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2] truncate mt-0.5">
                            {item.url.replace(/^https?:\/\//, '')}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {(browserBookmarks.length > 0 || recentSearchEntries.length > 0) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-2.5">
                      <h2 className="text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-[#8E9BB2]">
                        Saved Bookmarks
                      </h2>
                      {browserBookmarks.length === 0 ? (
                        <p className="text-xs text-slate-400">No bookmarks saved yet.</p>
                      ) : (
                        <div className="space-y-1.5">
                          {browserBookmarks.slice(0, 6).map((b) => (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => void openBrowserUrl(b.url)}
                              className="w-full p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 text-left flex items-center justify-between gap-2"
                            >
                              <span className="text-xs font-medium truncate">{b.title}</span>
                              <span className="font-mono text-[10px] text-[#77DDF7] shrink-0">
                                Open
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-2.5">
                      <h2 className="text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-[#8E9BB2]">
                        Recent Searches
                      </h2>
                      {recentSearchEntries.length === 0 ? (
                        <p className="text-xs text-slate-400">No recent searches yet.</p>
                      ) : (
                        <div className="space-y-1.5">
                          {recentSearchEntries.slice(0, 6).map((h) => (
                            <button
                              key={h.id}
                              type="button"
                              onClick={() => void searchInBrowser(h.query || h.title)}
                              className="w-full p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 text-left flex items-center justify-between gap-2"
                            >
                              <span className="text-xs truncate">{h.query || h.title}</span>
                              <span className="font-mono text-[10px] text-slate-400 tabular-nums shrink-0">
                                {new Date(h.visitedAt).toLocaleDateString()}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

          {/* Search Results View */}
          {!activeTab?.loading && !activeTab?.error && activeTab?.viewMode === 'search' && activeTab.searchData && (
            <div className="max-w-4xl mx-auto space-y-5">
              <div className="p-5 rounded-xl border border-[#77DDF7]/30 bg-white dark:bg-[#0B1020] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-white/10 pb-3">
                  <div>
                    <p className="font-mono text-[11px] text-[#77DDF7]">
                      {activeTab.searchData.provider} · REAL WEB GROUNDING
                    </p>
                    <h2 className="font-display text-lg font-semibold mt-0.5">
                      {activeTab.searchData.query}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => void speakText(activeTab.searchData?.answerSummary || '')}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-medium hover:border-[#77DDF7]"
                  >
                    Read Answer Aloud
                  </button>
                </div>

                <div className="prose prose-sm dark:prose-invert max-w-none leading-relaxed">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {activeTab.searchData.answerSummary || 'No summary returned.'}
                  </ReactMarkdown>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="font-mono text-xs uppercase tracking-wider text-slate-500 dark:text-[#8E9BB2]">
                  Verified Web Sources ({activeTab.searchData.results.length})
                </h3>
                {activeTab.searchData.results.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                    No direct source URLs were returned for this query. Try opening a site URL directly or refining your query.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5">
                    {activeTab.searchData.results.map((r, idx) => (
                      <div
                        key={`${r.url}-${idx}`}
                        className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] hover:border-[#77DDF7]/50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <p className="font-mono text-[11px] text-[#77DDF7] truncate">
                            {idx + 1}. {r.sourceDomain}
                          </p>
                          <p className="text-sm font-semibold truncate">{r.title}</p>
                          {r.snippet && (
                            <p className="text-xs text-slate-600 dark:text-[#CBD5EA] line-clamp-2">
                              {r.snippet}
                            </p>
                          )}
                          <p className="font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2] truncate">
                            {r.url}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void openBrowserUrl(r.url)}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#17112A] text-[#EAF0FA] border border-[#77DDF7]/45 hover:border-[#77DDF7]"
                          >
                            Open Here
                          </button>
                          <button
                            type="button"
                            onClick={() => void openBrowserUrl(r.url, { openInNewTab: true, title: r.title })}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/15 hover:border-[#B78CFF]"
                          >
                            New Tab
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Webpage Reader View */}
          {!activeTab?.loading && !activeTab?.error && activeTab?.viewMode === 'reader' && activeTab.pageData && (
            <article className="max-w-4xl mx-auto space-y-5">
              <div className="p-5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 font-mono text-[#77DDF7]">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>{activeTab.pageData.domain}</span>
                    <span>·</span>
                    <span className="tabular-nums">HTTP {activeTab.pageData.statusCode}</span>
                    <span>·</span>
                    <span>{activeTab.pageData.contentType}</span>
                  </div>
                  <a
                    href={activeTab.pageData.finalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2] hover:text-[#77DDF7]"
                  >
                    <span>Open Original</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <h1 className="font-display text-xl sm:text-2xl font-semibold leading-snug">
                  {activeTab.pageData.title}
                </h1>
                {activeTab.pageData.description && (
                  <p className="text-sm text-slate-600 dark:text-[#B4C0D9]">
                    {activeTab.pageData.description}
                  </p>
                )}

                {!activeTab.pageData.iframeAllowed && (
                  <p className="text-[11px] font-mono text-amber-400">
                    Note: {activeTab.pageData.domain} restricts iframe embedding via X-Frame-Options/CSP. Showing extracted Reader content.
                  </p>
                )}
              </div>

              {activeTab.pageData.headings.length > 0 && (
                <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-2">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-[#8E9BB2]">
                    Page Structure
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                    {activeTab.pageData.headings.slice(0, 10).map((h, i) => (
                      <div key={i} className="truncate text-slate-700 dark:text-[#CBD5EA]">
                        • {h}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020]">
                <div className="text-sm leading-7 whitespace-pre-wrap text-slate-800 dark:text-[#DCE6FA]">
                  {activeTab.pageData.textContent}
                </div>
              </div>

              {activeTab.pageData.links.length > 0 && (
                <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] space-y-3">
                  <h3 className="font-mono text-xs uppercase tracking-wider text-slate-500 dark:text-[#8E9BB2] flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-[#77DDF7]" />
                    <span>Extracted Links ({activeTab.pageData.links.length})</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {activeTab.pageData.links.slice(0, 16).map((lnk, idx) => (
                      <button
                        key={`${lnk.href}-${idx}`}
                        type="button"
                        onClick={() => void openBrowserUrl(lnk.href)}
                        className="p-2.5 rounded-lg border border-slate-200 dark:border-white/10 hover:border-[#77DDF7]/60 text-left transition-colors"
                      >
                        <p className="text-xs font-medium truncate">{lnk.text}</p>
                        <p className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2] truncate mt-0.5">
                          {lnk.href}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </article>
          )}

          {/* Live Iframe View */}
          {!activeTab?.loading && !activeTab?.error && activeTab?.viewMode === 'live' && activeTab.pageData && (
            <div className="h-full min-h-[460px] flex flex-col gap-3">
              {activeTab.pageData.iframeAllowed ? (
                <iframe
                  title={activeTab.pageData.title}
                  src={activeTab.pageData.finalUrl}
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                  className="w-full flex-1 min-h-[520px] rounded-xl border border-slate-200 dark:border-white/15 bg-white"
                />
              ) : (
                <div className="max-w-xl mx-auto my-8 p-6 rounded-xl border border-amber-500/40 bg-amber-500/5 space-y-3">
                  <h3 className="font-display text-base font-semibold text-amber-300">
                    Live Frame Embedding Blocked by Website
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-[#DCE6FA]">
                    {activeTab.pageData.domain} sent an X-Frame-Options or CSP frame-ancestors policy prohibiting embedding. Use Reader View for full extracted text &amp; FAIZA AI tools, or open directly in a separate browser tab.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setBrowserTabViewMode(activeTab.id, 'reader')}
                      className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#17112A] text-[#EAF0FA] border border-[#77DDF7]/50"
                    >
                      Switch to Reader View
                    </button>
                    <a
                      href={activeTab.pageData.finalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-300 dark:border-white/15"
                    >
                      <span>Open External</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Collapsible Browser AI Side Panel */}
        {aiPanelOpen && (
          <aside className="w-full md:w-[340px] lg:w-[370px] shrink-0 border-l border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020] flex flex-col min-h-0 max-md:absolute max-md:inset-0 max-md:z-20">
            <div className="p-3.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#77DDF7]" />
                <h2 className="font-display text-sm font-semibold">FAIZA Page Intelligence</h2>
              </div>
              <button
                type="button"
                onClick={() => setAiPanelOpen(false)}
                aria-label="Close AI side panel"
                className="p-1 rounded hover:bg-white/10 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 border-b border-slate-200 dark:border-white/10 space-y-2">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={aiBusy || !activeTab?.pageData}
                  onClick={() => void runAiOnCurrentPage('summarize')}
                  className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-white/10 hover:border-[#77DDF7]/60 text-xs font-medium text-left disabled:opacity-45"
                >
                  Summarize Page
                </button>
                <button
                  type="button"
                  disabled={aiBusy || !activeTab?.pageData}
                  onClick={() => void runAiOnCurrentPage('extract')}
                  className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-white/10 hover:border-[#77DDF7]/60 text-xs font-medium text-left disabled:opacity-45"
                >
                  Key Facts &amp; Links
                </button>
                <button
                  type="button"
                  disabled={aiBusy || !activeTab?.pageData}
                  onClick={() => void runAiOnCurrentPage('explain')}
                  className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-white/10 hover:border-[#B78CFF]/60 text-xs font-medium text-left disabled:opacity-45"
                >
                  Explain Simply
                </button>
                <button
                  type="button"
                  disabled={aiBusy || loadedPageTabs.length < 2}
                  onClick={() => void handleCompareOpenTabs()}
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-white/10 hover:border-[#B78CFF]/60 text-xs font-medium text-left disabled:opacity-45"
                >
                  <Columns2 className="w-3.5 h-3.5 text-[#B78CFF] shrink-0" />
                  <span className="truncate">Compare ({loadedPageTabs.length})</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <select
                  value={translateLang}
                  onChange={(e) =>
                    setTranslateLang(e.target.value as 'Bangla' | 'English' | 'Hindi' | 'Arabic')
                  }
                  className="px-2.5 py-1.5 rounded-lg text-xs bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/10"
                >
                  <option value="Bangla">Bangla</option>
                  <option value="English">English</option>
                  <option value="Hindi">Hindi</option>
                  <option value="Arabic">Arabic</option>
                </select>
                <button
                  type="button"
                  disabled={aiBusy || !activeTab?.pageData}
                  onClick={() => void runAiOnCurrentPage('translate')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 hover:border-[#77DDF7]/60 text-xs font-medium disabled:opacity-45"
                >
                  <Languages className="w-3.5 h-3.5 text-[#77DDF7]" />
                  <span>Translate Page</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
              {aiBusy && (
                <div className="flex items-center gap-2 text-xs text-[#77DDF7]">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Analyzing content with Gemini...</span>
                </div>
              )}

              {aiError && (
                <div className="p-3 rounded-lg border border-rose-500/40 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300">
                  {aiError}
                </div>
              )}

              {aiAnswer ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#77DDF7]">
                    <span>{aiActionLabel || 'ANALYSIS'}</span>
                    <button
                      type="button"
                      onClick={() => void speakText(aiAnswer)}
                      className="hover:underline"
                    >
                      Speak
                    </button>
                  </div>
                  <div className="prose prose-xs dark:prose-invert max-w-none leading-relaxed">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{aiAnswer}</ReactMarkdown>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-[#8E9BB2] leading-relaxed">
                  Open any webpage or run a web search, then ask FAIZA to summarize, translate, extract facts, or compare multiple tabs.
                </p>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (aiQuestion.trim()) void runAiOnCurrentPage('qa');
              }}
              className="p-3 border-t border-slate-200 dark:border-white/10 flex items-center gap-2"
            >
              <input
                type="text"
                value={aiQuestion}
                onChange={(e) => setAiQuestion(e.target.value)}
                placeholder="Ask about this page..."
                className="flex-1 px-3 py-2 rounded-lg text-xs bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
              />
              <button
                type="submit"
                disabled={aiBusy || !aiQuestion.trim() || !activeTab?.pageData}
                aria-label="Ask page question"
                className="p-2 rounded-lg bg-[#17112A] text-[#77DDF7] border border-[#77DDF7]/45 disabled:opacity-40"
              >
                <MessageSquare className="w-4 h-4" />
              </button>
            </form>
          </aside>
        )}

        {/* Bookmarks / History / Settings Overlay Drawer */}
        {drawer !== 'NONE' && (
          <aside className="absolute right-0 top-0 bottom-0 w-full sm:w-[340px] z-30 border-l border-slate-200 dark:border-white/15 bg-white dark:bg-[#0C1220] shadow-2xl flex flex-col">
            <div className="p-3.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold">
                {drawer === 'BOOKMARKS'
                  ? 'Bookmarks'
                  : drawer === 'HISTORY'
                    ? 'Browser & Search History'
                    : 'Browser Settings'}
              </h2>
              <button
                type="button"
                onClick={() => setDrawer('NONE')}
                aria-label="Close drawer"
                className="p-1 rounded hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
              {drawer === 'BOOKMARKS' && (
                <>
                  {browserBookmarks.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Click the Star icon in the address bar on any webpage to save a bookmark.
                    </p>
                  ) : (
                    browserBookmarks.map((b) => (
                      <div
                        key={b.id}
                        className="p-2.5 rounded-lg border border-slate-200 dark:border-white/10 flex items-center justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            void openBrowserUrl(b.url);
                            setDrawer('NONE');
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="text-xs font-medium truncate">{b.title}</p>
                          <p className="font-mono text-[10px] text-slate-500 truncate">{b.url}</p>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void apiClient
                              .deleteBrowserBookmark(b.id)
                              .then(() => refreshBrowserLibrary())
                          }
                          aria-label="Delete bookmark"
                          className="p-1.5 text-slate-400 hover:text-rose-400 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </>
              )}

              {drawer === 'HISTORY' && (
                <>
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-white/10">
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {browserHistory.length} entries
                    </span>
                    {confirmClearHistory ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmClearHistory(false)}
                          className="text-xs text-slate-400"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void apiClient.clearBrowserHistory().then(() => {
                              setConfirmClearHistory(false);
                              return refreshBrowserLibrary();
                            })
                          }
                          className="text-xs font-semibold text-rose-400"
                        >
                          Confirm Clear
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmClearHistory(true)}
                        className="text-xs text-rose-400 hover:underline"
                      >
                        Clear All
                      </button>
                    )}
                  </div>

                  {browserHistory.length === 0 ? (
                    <p className="text-xs text-slate-500">No browsing or search history yet.</p>
                  ) : (
                    browserHistory.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => {
                          if (h.entryType === 'SEARCH' && h.query) {
                            void searchInBrowser(h.query);
                          } else {
                            void openBrowserUrl(h.url);
                          }
                          setDrawer('NONE');
                        }}
                        className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-white/10 hover:border-[#77DDF7]/50 text-left space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] text-[#77DDF7]">{h.entryType}</span>
                          <span className="font-mono text-[10px] text-slate-400 tabular-nums flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {new Date(h.visitedAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-xs font-medium truncate">{h.title}</p>
                        <p className="font-mono text-[10px] text-slate-500 truncate">{h.url}</p>
                      </button>
                    ))
                  )}
                </>
              )}

              {drawer === 'SETTINGS' && (
                <form onSubmit={(e) => void handleSaveBrowserSettings(e)} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Home Page URL</label>
                    <input
                      type="text"
                      value={homeUrlDraft}
                      onChange={(e) => setHomeUrlDraft(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg text-xs bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium">Default to Reader View</p>
                      <p className="text-[11px] text-slate-500">
                        Recommended for clean reading and X-Frame-Options compatibility.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void updateBrowserSettings({
                          readerModeDefault: !browserSettings.readerModeDefault,
                        })
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                        browserSettings.readerModeDefault
                          ? 'bg-[#77DDF7]/15 text-[#77DDF7] border-[#77DDF7]/45'
                          : 'border-slate-300 dark:border-white/15'
                      }`}
                    >
                      {browserSettings.readerModeDefault ? 'On' : 'Off'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium">Safe Search Grounding</p>
                      <p className="text-[11px] text-slate-500">
                        Apply family-safe filtering hints to web searches.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void updateBrowserSettings({ safeSearch: !browserSettings.safeSearch })
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                        browserSettings.safeSearch
                          ? 'bg-[#77DDF7]/15 text-[#77DDF7] border-[#77DDF7]/45'
                          : 'border-slate-300 dark:border-white/15'
                      }`}
                    >
                      {browserSettings.safeSearch ? 'On' : 'Off'}
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="w-full py-2 rounded-lg text-xs font-semibold bg-[#17112A] text-[#EAF0FA] border border-[#77DDF7]/45"
                  >
                    {savingSettings ? 'Saving...' : 'Save Browser Settings'}
                  </button>
                </form>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
