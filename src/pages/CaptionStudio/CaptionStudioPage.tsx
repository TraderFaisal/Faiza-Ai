import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Flame,
  Heart,
  LayoutGrid,
  Loader2,
  Quote,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import {
  CAPTION_CATEGORIES,
  CAPTION_CATEGORY_MAP,
  loadAllCaptions,
  loadCategoryCaptions,
} from '../../data/captionLibrary/index.ts';
import { filterAndRankCaptions } from '../../services/captionStudio/captionSearch.ts';
import {
  copyCaptionClean,
  loadFavoriteIds,
  loadRecentEntries,
  recordRecentCaption,
  shareCaption,
  toggleFavoriteId,
  type RecentCaptionEntry,
} from '../../services/captionStudio/captionStorage.ts';
import {
  createCaptionHandoff,
  setPendingCaptionHandoff,
} from '../../services/captionStudio/studioHandoff.ts';
import type {
  CaptionCategoryId,
  CaptionItem,
  CaptionLanguage,
  CaptionLength,
  CaptionMood,
  CaptionStudioTarget,
  CaptionStyle,
  CaptionViewTab,
} from '../../types/captionStudio.ts';
import { AiCaptionGeneratorPanel } from '../../components/CaptionStudio/AiCaptionGeneratorPanel.tsx';
import { CaptionCard, type CaptionCardItem } from '../../components/CaptionStudio/CaptionCard.tsx';
import { GoldCrownSvg } from '../../components/Billing/GoldTierBadge.tsx';
import { TemplateUnlockModal } from '../../components/Billing/TemplateUnlockModal.tsx';
import { useTemplatePurchases } from '../../hooks/useTemplatePurchases.ts';
import {
  PREMIUM_CAPTION_PRICE_BDT,
  hasCaptionPremiumAccess,
  isPremiumCaption,
  resolveCaptionPricingInfo,
} from '../../services/captionStudio/captionPricing.ts';
import { CaptionCategoryIcon } from '../../components/Icons/PremiumIcons.tsx';

const PAGE_SIZE = 24;

const VIEW_TABS: Array<{ id: CaptionViewTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'browse', label: 'Categories', icon: LayoutGrid },
  { id: 'quotes', label: 'Premium (৳5)', icon: Quote },
  { id: 'trending', label: 'Trending', icon: Flame },
  { id: 'search', label: 'Search', icon: Search },
  { id: 'recent', label: 'Recent', icon: Clock },
  { id: 'favorites', label: 'Favorites', icon: Heart },
  { id: 'ai', label: 'AI Writer', icon: Sparkles },
];

const EXAMPLE_QUERIES = [
  'একটা গভীর romantic caption',
  'Islamic sabr caption',
  'Attitude caption for Facebook',
  'একটা classy flirty caption',
  'বৃষ্টির দিনের sad caption',
];

const LANGUAGES: Array<CaptionLanguage | 'all'> = ['all', 'Bangla', 'English', 'Banglish'];
const LENGTHS: Array<CaptionLength | 'all'> = ['all', 'Short', 'Medium', 'Long'];
const STYLES: Array<CaptionStyle | 'all'> = [
  'all',
  'Classy',
  'Emotional',
  'Aesthetic',
  'Deep',
  'Funny',
  'Warm',
  'Playful',
  'Inspired',
];
const MOODS: Array<CaptionMood | 'all'> = [
  'all',
  'Romantic',
  'Playful',
  'Peaceful',
  'Emotional',
  'Bold',
  'Warm',
  'Reflective',
  'Inspired',
  'Confident',
  'Wanderlust',
  'Celebratory',
  'Aesthetic',
  'Informative',
  'Funny',
  'Classy',
];

const TOTAL_LIBRARY_COUNT = CAPTION_CATEGORIES.reduce((sum, c) => sum + c.sampleCount, 0);

export const CaptionStudioPage: React.FC = () => {
  const { setActivePage, entitlement, userProfile } = useFaiza();
  const isAdmin = Boolean(userProfile?.isAdmin);
  const { isOwned, isPending, markPending } = useTemplatePurchases();
  const planUnlocksAllPremium = hasCaptionPremiumAccess(entitlement, isAdmin);

  const [activeTab, setActiveTab] = useState<CaptionViewTab>('browse');
  const [selectedCategory, setSelectedCategory] = useState<CaptionCategoryId | 'all'>('all');
  const [tierFilter, setTierFilter] = useState<'all' | 'premium' | 'free'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [languageFilter, setLanguageFilter] = useState<CaptionLanguage | 'all'>('all');
  const [moodFilter, setMoodFilter] = useState<CaptionMood | 'all'>('all');
  const [lengthFilter, setLengthFilter] = useState<CaptionLength | 'all'>('all');
  const [styleFilter, setStyleFilter] = useState<CaptionStyle | 'all'>('all');
  const [showFilters, setShowFilters] = useState(false);

  const [allCaptions, setAllCaptions] = useState<CaptionItem[] | null>(null);
  const [categorySlice, setCategorySlice] = useState<CaptionItem[] | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => loadFavoriteIds());
  const [recentEntries, setRecentEntries] = useState<RecentCaptionEntry[]>(() => loadRecentEntries());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [unlockTarget, setUnlockTarget] = useState<CaptionCardItem | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2800);
  }, []);

  // Load only the selected category when browsing, or full library lazily for cross-category views
  useEffect(() => {
    let active = true;

    if (activeTab === 'ai') return;

    const needsFullCatalog =
      activeTab === 'search' ||
      activeTab === 'trending' ||
      activeTab === 'quotes' ||
      activeTab === 'recent' ||
      activeTab === 'favorites' ||
      (activeTab === 'browse' && selectedCategory !== 'all' && allCaptions !== null);

    if (activeTab === 'browse' && selectedCategory !== 'all' && !needsFullCatalog) {
      setLoadingData(true);
      void loadCategoryCaptions(selectedCategory).then((items) => {
        if (!active) return;
        setCategorySlice(items);
        setLoadingData(false);
      });
      return () => {
        active = false;
      };
    }

    if (needsFullCatalog && !allCaptions) {
      setLoadingData(true);
      void loadAllCaptions().then((items) => {
        if (!active) return;
        setAllCaptions(items);
        setLoadingData(false);
      });
    }

    return () => {
      active = false;
    };
  }, [activeTab, selectedCategory, allCaptions]);

  // Reset pagination whenever filters/tab/category change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [activeTab, selectedCategory, tierFilter, searchQuery, languageFilter, moodFilter, lengthFilter, styleFilter]);

  const handleOpenCategory = (catId: CaptionCategoryId) => {
    setSelectedCategory(catId);
    setLanguageFilter('all');
    setMoodFilter('all');
    setLengthFilter('all');
    setStyleFilter('all');
    setSearchQuery('');
    setActiveTab('browse');
  };

  const handleGlobalSearchSubmit = (q: string) => {
    setSearchQuery(q);
    if (q.trim()) {
      setActiveTab('search');
    }
  };

  const handleToggleFavorite = useCallback((id: string) => {
    setFavoriteIds((prev) => {
      const next = toggleFavoriteId(prev, id);
      return next;
    });
  }, []);

  const isItemPremium = useCallback(
    (item: CaptionCardItem) => !item.id.startsWith('ai-cap-') && isPremiumCaption(item),
    []
  );

  const isItemLocked = useCallback(
    (item: CaptionCardItem) => {
      if (!isItemPremium(item)) return false;
      if (planUnlocksAllPremium) return false;
      if (isOwned('caption', item.id)) return false;
      return true;
    },
    [isItemPremium, isOwned, planUnlocksAllPremium]
  );

  const handleCopy = useCallback(
    async (item: CaptionCardItem) => {
      if (isItemLocked(item)) {
        setUnlockTarget(item);
        return;
      }
      const ok = await copyCaptionClean(item.text);
      if (ok) {
        setCopiedId(item.id);
        setRecentEntries((prev) => recordRecentCaption(prev, item.id, 'copy'));
        notify('Copied clean caption text.');
        window.setTimeout(() => setCopiedId((curr) => (curr === item.id ? null : curr)), 1800);
      } else {
        notify('Could not copy automatically. Please select and copy.');
      }
    },
    [isItemLocked, notify]
  );

  const handleShare = useCallback(
    async (item: CaptionCardItem) => {
      if (isItemLocked(item)) {
        setUnlockTarget(item);
        return;
      }
      const result = await shareCaption(item);
      if (result === 'shared' || result === 'copied') {
        setRecentEntries((prev) => recordRecentCaption(prev, item.id, 'share'));
        notify(result === 'shared' ? 'Shared caption.' : 'Caption copied for sharing.');
      }
    },
    [isItemLocked, notify]
  );

  const handleSendToStudio = useCallback(
    (item: CaptionCardItem, target: CaptionStudioTarget) => {
      if (isItemLocked(item)) {
        setUnlockTarget(item);
        return;
      }
      const handoff = createCaptionHandoff({
        target,
        text: item.text,
        language: item.language,
        category: item.category,
        categoryLabel: item.categoryLabel,
        mood: item.mood,
        style: item.style,
      });
      setPendingCaptionHandoff(handoff);

      const recentAction =
        target === 'poster-text'
          ? 'poster'
          : target === 'news-editor'
            ? 'news-editor'
            : 'news-poster';
      setRecentEntries((prev) => recordRecentCaption(prev, item.id, recentAction));

      if (target === 'poster-text') {
        setActivePage('poster-studio');
      } else {
        setActivePage('news-card-studio');
      }
    },
    [isItemLocked, setActivePage]
  );

  const resetFilters = () => {
    setLanguageFilter('all');
    setMoodFilter('all');
    setLengthFilter('all');
    setStyleFilter('all');
    setTierFilter('all');
    setSelectedCategory('all');
    setSearchQuery('');
  };

  const activeFilterCount =
    (languageFilter !== 'all' ? 1 : 0) +
    (moodFilter !== 'all' ? 1 : 0) +
    (lengthFilter !== 'all' ? 1 : 0) +
    (styleFilter !== 'all' ? 1 : 0) +
    (activeTab === 'search' && selectedCategory !== 'all' ? 1 : 0);

  const filteredResults = useMemo<CaptionItem[]>(() => {
    if (activeTab === 'ai') return [];

    const applyTier = (list: CaptionItem[]) => {
      if (tierFilter === 'premium') return list.filter((c) => isPremiumCaption(c));
      if (tierFilter === 'free') return list.filter((c) => !isPremiumCaption(c));
      return list;
    };

    if (activeTab === 'browse') {
      if (selectedCategory === 'all') return [];
      const source = allCaptions
        ? allCaptions.filter((c) => c.category === selectedCategory)
        : categorySlice || [];
      return applyTier(
        filterAndRankCaptions(source, {
          query: searchQuery,
          category: 'all',
          language: languageFilter,
          mood: moodFilter,
          length: lengthFilter,
          style: styleFilter,
        })
      );
    }

    if (!allCaptions) return [];

    let pool: CaptionItem[] = allCaptions;
    if (activeTab === 'trending') {
      pool = allCaptions.filter((c) => c.trending);
    } else if (activeTab === 'quotes') {
      pool = allCaptions.filter((c) => isPremiumCaption(c));
    } else if (activeTab === 'favorites') {
      const favSet = new Set(favoriteIds);
      pool = favoriteIds
        .map((id) => allCaptions.find((c) => c.id === id))
        .filter((v): v is CaptionItem => Boolean(v && favSet.has(v.id)));
    } else if (activeTab === 'recent') {
      const byId = new Map(allCaptions.map((c) => [c.id, c]));
      pool = recentEntries
        .map((entry) => byId.get(entry.id))
        .filter((v): v is CaptionItem => Boolean(v));
    }

    return applyTier(
      filterAndRankCaptions(pool, {
        query: searchQuery,
        category: activeTab === 'search' ? selectedCategory : 'all',
        language: languageFilter,
        mood: moodFilter,
        length: lengthFilter,
        style: styleFilter,
      })
    );
  }, [
    activeTab,
    allCaptions,
    categorySlice,
    favoriteIds,
    languageFilter,
    lengthFilter,
    moodFilter,
    recentEntries,
    searchQuery,
    selectedCategory,
    styleFilter,
    tierFilter,
  ]);

  const visibleItems = filteredResults.slice(0, visibleCount);
  const hasMore = visibleCount < filteredResults.length;
  const activeCategoryMeta =
    selectedCategory !== 'all' ? CAPTION_CATEGORY_MAP[selectedCategory] : null;
  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain relative bg-[#060912] text-[#EAF0FA]">
      {/* Luxury ambient golden & cyan glow */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden opacity-80">
        <div className="absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full bg-amber-500/14 blur-[140px]" />
        <div className="absolute top-1/3 right-0 w-[380px] h-[380px] rounded-full bg-cyan-500/10 blur-[140px]" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-6 pb-20 md:pb-12">
        {/* Luxury Shining Header */}
        <header className="faiza-plan-gold-popular rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="relative z-10 space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-yellow-300/45 bg-amber-400/12 px-3 py-1 text-[10.5px] font-bold uppercase tracking-wider text-yellow-200">
              <GoldCrownSvg className="w-3.5 h-3.5" />
              <span>Golden Premium Captions · Only ৳{PREMIUM_CAPTION_PRICE_BDT} Each</span>
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight faiza-plan-gold-text">
              Caption Writer Studio
            </h1>
            <p className="text-sm text-amber-50/80 max-w-xl">
              Every feeling deserves luminous words. Browse 2,500+ glowing captions or unlock handcrafted Golden Premium teasers for just ৳{PREMIUM_CAPTION_PRICE_BDT}.
            </p>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-amber-100/70 tabular-nums pt-0.5">
              <span>{TOTAL_LIBRARY_COUNT.toLocaleString()}+ curated captions</span>
              <span aria-hidden="true">·</span>
              <span>15 categories</span>
              <span aria-hidden="true">·</span>
              <span>{planUnlocksAllPremium ? 'All Premium Unlocked by Your Plan' : '7-Day+ Plan Unlocks All'}</span>
            </div>
          </div>

          {/* Search input */}
          <div className="relative z-10 w-full lg:max-w-md space-y-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleGlobalSearchSubmit(searchQuery);
              }}
              className="relative flex items-center"
            >
              <Search className="w-4 h-4 text-[#8E9BB2] absolute left-3.5 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (activeTab === 'browse' && selectedCategory === 'all' && e.target.value.trim()) {
                    setActiveTab('search');
                  }
                }}
                placeholder="Search in Bangla, English, or Banglish..."
                className="w-full min-h-[44px] pl-10 pr-20 rounded-xl border border-yellow-300/25 bg-[#0C1220]/90 text-sm text-[#F1F5FD] placeholder:text-[#76849E] focus:outline-none focus:border-yellow-300/60"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-11 p-1.5 text-[#8E9BB2] hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowFilters((v) => !v)}
                aria-label="Toggle filters"
                className={`absolute right-1.5 min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center transition-colors ${
                  showFilters || activeFilterCount > 0
                    ? 'bg-amber-400/20 text-yellow-200'
                    : 'text-[#8E9BB2] hover:bg-white/10 hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </form>
          </div>
        </header>

        {/* Primary View Tabs */}
        <nav
          aria-label="Caption library sections"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
        >
          {VIEW_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const countLabel =
              tab.id === 'favorites' && favoriteIds.length > 0
                ? ` (${favoriteIds.length})`
                : tab.id === 'recent' && recentEntries.length > 0
                  ? ` (${recentEntries.length})`
                  : '';
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  if (tab.id === 'browse' && selectedCategory !== 'all') {
                    // keep current category
                  }
                }}
                style={
                  active
                    ? {
                        backgroundColor: 'var(--faiza-accent-soft)',
                        borderColor: 'color-mix(in srgb, var(--faiza-accent) 45%, transparent)',
                      }
                    : undefined
                }
                className={`min-h-[42px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'text-[#F4F7FD] shadow-[0_0_16px_rgba(250,204,21,0.12)]'
                    : 'border-white/10 bg-[#0C1220]/90 text-[#96A3BA] hover:text-white hover:border-yellow-300/35'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {tab.label}
                  {countLabel}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Collapsible Filter Panel */}
        {showFilters && activeTab !== 'ai' && (
          <div className="rounded-2xl border border-yellow-300/20 bg-[#0C1220]/95 p-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#E8EEF9]">
                Filters {activeFilterCount > 0 ? `(${activeFilterCount} active)` : ''}
              </span>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs font-medium text-yellow-200 hover:underline"
                >
                  Clear all
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <label className="space-y-1">
                <span className="text-[11px] text-[#8E9BB2]">Language</span>
                <select
                  value={languageFilter}
                  onChange={(e) => setLanguageFilter(e.target.value as CaptionLanguage | 'all')}
                  className="w-full min-h-[40px] rounded-xl border border-white/10 bg-[#070A12] px-3 text-xs text-[#F1F5FD]"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l} value={l}>
                      {l === 'all' ? 'All languages' : l}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-[#8E9BB2]">Mood</span>
                <select
                  value={moodFilter}
                  onChange={(e) => setMoodFilter(e.target.value as CaptionMood | 'all')}
                  className="w-full min-h-[40px] rounded-xl border border-white/10 bg-[#070A12] px-3 text-xs text-[#F1F5FD]"
                >
                  {MOODS.map((m) => (
                    <option key={m} value={m}>
                      {m === 'all' ? 'All moods' : m}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-[#8E9BB2]">Length</span>
                <select
                  value={lengthFilter}
                  onChange={(e) => setLengthFilter(e.target.value as CaptionLength | 'all')}
                  className="w-full min-h-[40px] rounded-xl border border-white/10 bg-[#070A12] px-3 text-xs text-[#F1F5FD]"
                >
                  {LENGTHS.map((l) => (
                    <option key={l} value={l}>
                      {l === 'all' ? 'All lengths' : l}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-[#8E9BB2]">Style</span>
                <select
                  value={styleFilter}
                  onChange={(e) => setStyleFilter(e.target.value as CaptionStyle | 'all')}
                  className="w-full min-h-[40px] rounded-xl border border-white/10 bg-[#070A12] px-3 text-xs text-[#F1F5FD]"
                >
                  {STYLES.map((s) => (
                    <option key={s} value={s}>
                      {s === 'all' ? 'All styles' : s}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-[#8E9BB2]">Category</span>
                <select
                  value={selectedCategory}
                  onChange={(e) => {
                    const next = e.target.value as CaptionCategoryId | 'all';
                    setSelectedCategory(next);
                    if (activeTab === 'browse' && next !== 'all') setActiveTab('browse');
                  }}
                  className="w-full min-h-[40px] rounded-xl border border-white/10 bg-[#070A12] px-3 text-xs text-[#F1F5FD]"
                >
                  <option value="all">All categories</option>
                  {CAPTION_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        )}

        {/* AI Writer View */}
        {activeTab === 'ai' && (
          <AiCaptionGeneratorPanel
            copiedId={copiedId}
            onCopy={(item) => void handleCopy(item)}
            onShare={(item) => void handleShare(item)}
            onSendToStudio={handleSendToStudio}
          />
        )}

        {/* Browse 15 Categories Grid */}
        {activeTab === 'browse' && selectedCategory === 'all' && (
          <section className="space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[#8E9BB2]">Try searching:</span>
              {EXAMPLE_QUERIES.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => handleGlobalSearchSubmit(example)}
                  className="px-2.5 py-1.5 rounded-lg border border-white/10 bg-[#0C1220]/90 text-[#A9B5CA] hover:text-white hover:border-yellow-300/40 transition-colors"
                >
                  {example}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {CAPTION_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleOpenCategory(cat.id)}
                  className={`faiza-caption-category-card group text-left rounded-2xl border bg-gradient-to-br p-5 active:scale-[0.99] ${cat.softBgClass} bg-[#0C1220]/95`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <CaptionCategoryIcon
                      categoryId={cat.id}
                      accentHex={cat.accentHex}
                      size="lg"
                      className="group-hover:scale-105"
                    />
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-full border border-yellow-300/35 bg-amber-400/12 px-2 py-0.5 text-[9.5px] font-bold text-yellow-200">
                        <GoldCrownSvg className="w-2.5 h-2.5" />
                        ৳{PREMIUM_CAPTION_PRICE_BDT}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-[#96A3BA]">
                        {cat.sampleCount}
                      </span>
                    </div>
                  </div>
                  <h2 className="font-display text-base font-bold text-[#F4F7FD] mt-3">
                    {cat.label}
                  </h2>
                  <p
                    style={{ fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', sans-serif" }}
                    className="text-xs font-semibold mt-0.5"
                  >
                    <span style={{ color: cat.accentHex }}>{cat.labelBn}</span>
                  </p>
                  <p className="text-xs text-[#9AA8C7] leading-relaxed mt-2">
                    {cat.description}
                  </p>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Active Caption Feed */}
        {activeTab !== 'ai' && !(activeTab === 'browse' && selectedCategory === 'all') && (
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {activeTab === 'browse' && activeCategoryMeta && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className="min-w-[38px] min-h-[38px] rounded-xl border border-white/10 bg-[#0C1220]/90 flex items-center justify-center text-[#B6C2D9] hover:text-white hover:border-yellow-300/40"
                    aria-label="Back to all categories"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#F4F7FD] flex items-center gap-2.5">
                    {activeTab === 'browse' && activeCategoryMeta ? (
                      <>
                        <CaptionCategoryIcon
                          categoryId={activeCategoryMeta.id}
                          accentHex={activeCategoryMeta.accentHex}
                          size="sm"
                        />
                        <span>{activeCategoryMeta.label}</span>
                      </>
                    ) : activeTab === 'search' ? (
                      searchQuery.trim() ? (
                        `Results for "${searchQuery.trim()}"`
                      ) : (
                        'Search all captions'
                      )
                    ) : activeTab === 'trending' ? (
                      'Trending Captions'
                    ) : activeTab === 'quotes' ? (
                      'Golden Premium Captions'
                    ) : activeTab === 'recent' ? (
                      'Recently Used'
                    ) : (
                      'Favorite Captions'
                    )}
                  </h2>
                  <p className="text-xs text-[#8E9BB2] tabular-nums">
                    {loadingData
                      ? 'Loading library...'
                      : `${filteredResults.length.toLocaleString()} matching captions`}
                  </p>
                </div>
              </div>

              {/* Quick tier + language switches */}
              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                <div className="flex items-center gap-1 p-1 rounded-xl border border-yellow-300/25 bg-[#0C1220]/90">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'premium', label: `Premium ৳${PREMIUM_CAPTION_PRICE_BDT}` },
                      { id: 'free', label: 'Free' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTierFilter(t.id)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all whitespace-nowrap ${
                        tierFilter === t.id
                          ? t.id === 'premium'
                            ? 'faiza-plan-gold-ribbon'
                            : 'bg-white/15 text-white'
                          : 'text-[#8E9BB2] hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1 p-1 rounded-xl border border-white/10 bg-[#0C1220]/90">
                  {LANGUAGES.map((lang) => {
                    const active = languageFilter === lang;
                    return (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => setLanguageFilter(lang)}
                        className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-white/15 text-[#F4F7FD]'
                            : 'text-[#8E9BB2] hover:text-white'
                        }`}
                      >
                        {lang === 'all' ? 'All' : lang}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {activeTab === 'search' && !searchQuery.trim() && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[#8E9BB2]">Examples:</span>
                {EXAMPLE_QUERIES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => setSearchQuery(example)}
                    className="px-2.5 py-1.5 rounded-lg border border-white/10 bg-[#0C1220]/90 text-[#A9B5CA] hover:text-white hover:border-yellow-300/40 transition-colors"
                  >
                    {example}
                  </button>
                ))}
              </div>
            )}

            {loadingData ? (
              <div className="py-16 flex flex-col items-center justify-center gap-3 text-[#8E9BB2]">
                <Loader2 className="w-6 h-6 animate-spin text-yellow-300" />
                <span className="text-xs">Loading captions...</span>
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#0C1220]/90 py-14 px-6 text-center space-y-2.5">
                <p className="text-sm font-medium text-[#E8EEF9]">
                  {activeTab === 'favorites'
                    ? 'No favorite captions saved yet.'
                    : activeTab === 'recent'
                      ? 'Your recently copied or used captions will appear here.'
                      : 'No captions matched those filters.'}
                </p>
                <p className="text-xs text-[#8E9BB2]">
                  {activeTab === 'favorites'
                    ? 'Tap the heart button on any caption to keep it handy.'
                    : 'Try another search phrase or reset your filters.'}
                </p>
                {(activeFilterCount > 0 || searchQuery.trim()) && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-2 min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium bg-white/10 text-white hover:bg-white/15"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
                  {visibleItems.map((item) => {
                    const premium = isItemPremium(item);
                    const owned = premium && isOwned('caption', item.id);
                    const pending = premium && isPending('caption', item.id);
                    const locked = premium && !planUnlocksAllPremium && !owned;
                    return (
                      <CaptionCard
                        key={item.id}
                        item={item}
                        accentHex={CAPTION_CATEGORY_MAP[item.category]?.accentHex}
                        isPremium={premium}
                        isLocked={locked}
                        isOwned={owned}
                        isPending={pending}
                        isFavorite={favoriteSet.has(item.id)}
                        copiedId={copiedId}
                        onToggleFavorite={handleToggleFavorite}
                        onCopy={(c) => void handleCopy(c)}
                        onShare={(c) => void handleShare(c)}
                        onSendToStudio={handleSendToStudio}
                        onUnlockPremium={(c) => setUnlockTarget(c)}
                      />
                    );
                  })}
                </div>

                {hasMore && (
                  <div className="flex flex-col items-center gap-2 pt-4">
                    <button
                      type="button"
                      onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                      className="min-h-[44px] px-6 py-2.5 rounded-xl border border-yellow-300/30 bg-[#0C1220]/90 text-xs font-semibold text-[#EDF2FB] hover:border-yellow-300/60 transition-colors tabular-nums"
                    >
                      Load more ({(filteredResults.length - visibleCount).toLocaleString()} remaining)
                    </button>
                    <span className="text-[11px] text-[#7D8BA5] tabular-nums">
                      Showing {visibleItems.length} of {filteredResults.length}
                    </span>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {/* Attribution footer */}
        <footer className="pt-6 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs text-[#7D8BA5]">
          <span>Caption Writer Studio · FAIZA AI</span>
          <span>Developed by Faisal Ahmed</span>
        </footer>
      </div>

      {/* ৳5 Single Premium Caption Manual Unlock Modal */}
      <TemplateUnlockModal
        open={Boolean(unlockTarget)}
        onClose={() => setUnlockTarget(null)}
        onOpenBilling={() => {
          setUnlockTarget(null);
          setActivePage('billing');
        }}
        templateName={
          unlockTarget
            ? `${unlockTarget.categoryLabel} Premium Caption`
            : 'Golden Premium Caption'
        }
        pricing={unlockTarget ? resolveCaptionPricingInfo(unlockTarget.id) : null}
        currentPlanCode={entitlement?.effectivePlanCode || 'FREE'}
        isOwned={unlockTarget ? isOwned('caption', unlockTarget.id) : false}
        isPending={unlockTarget ? isPending('caption', unlockTarget.id) : false}
        onOrderSubmitted={(studio, id) => {
          markPending(studio, id);
          notify('Payment order submitted! Caption unlocks permanently after verification.');
        }}
      />

      {/* Subtle toast feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl border border-yellow-300/40 bg-[#0C1220]/95 backdrop-blur-md text-xs font-semibold text-amber-50 shadow-[0_0_24px_rgba(245,190,22,0.22)]"
        >
          {toast}
        </div>
      )}
    </div>
  );
};
