import React, { Suspense, useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Heart,
  Library,
  RefreshCw,
  Search,
  Shield,
  SlidersHorizontal,
  Store,
  X,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { booksClient } from '../../services/booksClient.ts';
import { booksV2Client, type HomepageV2Payload } from '../../services/booksV2Client.ts';
import { resolveApiUrl } from '../../utils/nativeRuntime.ts';
import { isSessionRefreshRecommendedError } from '../../utils/safeJson.ts';
import type {
  BookCategoryItem,
  BookItem,
  BookOrderRecord,
  BookStoreSettings,
} from '../../types/books.ts';
import {
  BookCard,
  BOOKS_BTN_PRIMARY,
  BOOKS_BTN_SECONDARY,
  BOOKS_HERO_IMG,
  BOOKS_INPUT,
  BooksEmpty,
  BooksSkeleton,
} from './components/booksUi.tsx';
import { BookDetailAndCheckout } from './components/BookDetailAndCheckout.tsx';
import { MyDigitalLibraryView } from './components/MyDigitalLibraryView.tsx';
import {
  AlertsBellButton,
  BundlesView,
  FlashSalesSection,
  GiftsView,
  MembershipView,
  PromoBannersCarousel,
  QuotesView,
  RecommendationsShelf,
  RefundsView,
} from './components/FaizaBooksV2Sections.tsx';

const BookPdfReader = React.lazy(() =>
  import('./components/BookPdfReader.tsx').then((m) => ({ default: m.BookPdfReader }))
);
const AdminBooksDashboard = React.lazy(() =>
  import('./components/AdminBooksDashboard.tsx').then((m) => ({ default: m.AdminBooksDashboard }))
);

type BooksView = 'store' | 'bundles' | 'membership' | 'quotes' | 'gifts' | 'refunds' | 'detail' | 'library' | 'wishlist' | 'admin';

const COLLECTIONS = [
  { id: '', label: 'All Books' },
  { id: 'bestseller', label: 'Bestselling' },
  { id: 'trending', label: 'Trending' },
  { id: 'featured', label: 'Featured' },
  { id: 'editors_choice', label: "Editor's Choice" },
  { id: 'premium', label: 'Premium' },
  { id: 'free', label: 'Free Books' },
  { id: 'discounted', label: 'Discounted' },
];

const SORT_OPTIONS = [
  { id: 'newest', label: 'Newest arrivals' },
  { id: 'popular', label: 'Most popular' },
  { id: 'rating', label: 'Highest rated' },
  { id: 'price_asc', label: 'Price: Low to high' },
  { id: 'price_desc', label: 'Price: High to low' },
];

const PAGE_LIMIT = 12;

export const FaizaBooksPage: React.FC = () => {
  const { firebaseUser, userProfile, setActivePage } = useFaiza();
  const isSignedIn = Boolean(firebaseUser);
  const isAdminUser = Boolean(
    userProfile?.isAdmin ||
      firebaseUser?.email?.toLowerCase() === 'faisal.sokal55@gmail.com'
  );

  const [view, setView] = useState<BooksView>(() => {
    if (typeof window === 'undefined') return 'store';
    const path = window.location.pathname.toLowerCase();
    const qs = new URLSearchParams(window.location.search);
    const pageParam = (qs.get('page') || '').toLowerCase();
    if (path.startsWith('/admin/books') || pageParam === 'admin-books') return 'admin';
    if (path.startsWith('/books/library') || pageParam === 'books-library') return 'library';
    return 'store';
  });

  const [redirectBanner, setRedirectBanner] = useState<{
    tone: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);

  const [settings, setSettings] = useState<BookStoreSettings | null>(null);
  const [categories, setCategories] = useState<BookCategoryItem[]>([]);
  const [books, setBooks] = useState<BookItem[]>([]);
  const [wishlistBooks, setWishlistBooks] = useState<BookItem[]>([]);
  const [totalBooks, setTotalBooks] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [wishlistLoading, setWishlistLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [collection, setCollection] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [language, setLanguage] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [showFilters, setShowFilters] = useState(false);

  const [selectedBookSlug, setSelectedBookSlug] = useState<string | null>(null);
  const [homepageV2, setHomepageV2] = useState<HomepageV2Payload | null>(null);
  const [readerState, setReaderState] = useState<{
    book: BookItem;
    initialPage?: number;
    previewMode?: boolean;
    offlineMode?: boolean;
  } | null>(null);

  const notify = useCallback((msg: string) => {
    setActionToast(msg);
    window.setTimeout(() => {
      setActionToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  // Read payment gateway redirect params once on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const qs = new URLSearchParams(window.location.search);
    const orderParam = qs.get('order');
    const statusParam = (qs.get('status') || '').toLowerCase();
    if (!orderParam && !statusParam) return;

    if (statusParam === 'paid' || statusParam === 'success') {
      setRedirectBanner({
        tone: 'success',
        text: orderParam
          ? `Payment confirmed for order ${orderParam}. Your book is ready in My Library.`
          : 'Payment confirmed. Your book is ready in My Library.',
      });
      setView('library');
    } else if (statusParam === 'cancelled' || statusParam === 'canceled') {
      setRedirectBanner({
        tone: 'info',
        text: orderParam
          ? `Payment was cancelled for order ${orderParam}. You can retry checkout anytime.`
          : 'Payment was cancelled. You can retry checkout anytime.',
      });
    } else if (statusParam === 'failed' || statusParam === 'error') {
      setRedirectBanner({
        tone: 'error',
        text: orderParam
          ? `Payment could not be completed for order ${orderParam}. Please verify and try again.`
          : 'Payment could not be completed. Please verify and try again.',
      });
    }

    qs.delete('order');
    qs.delete('status');
    const nextSearch = qs.toString();
    const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`;
    window.history.replaceState({}, '', nextUrl);
  }, []);

  // Guard admin view if not admin
  useEffect(() => {
    if (view === 'admin' && !isAdminUser) {
      setView('store');
    }
  }, [view, isAdminUser]);

  // Debounce search input
  useEffect(() => {
    const t = window.setTimeout(() => {
      setQuery(searchInput.trim());
      setPage(1);
    }, 280);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const loadMetadata = useCallback(async () => {
    try {
      const [settingsRes, catRes, v2Res] = await Promise.all([
        booksClient.getSettings(),
        booksClient.getCategories(),
        booksV2Client.getHomepage().catch(() => null),
      ]);
      setSettings(settingsRes.settings);
      setCategories(catRes.categories);
      if (v2Res) setHomepageV2(v2Res);
    } catch {
      // Non-blocking fallback
    }
  }, []);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await booksClient.getCatalog({
        q: query || undefined,
        category: selectedCategory || undefined,
        collection: collection || undefined,
        language: language || undefined,
        sort: sortBy,
        page,
        limit: PAGE_LIMIT,
      });
      setBooks(res.books);
      setTotalBooks(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load bookstore catalog.');
    } finally {
      setLoading(false);
    }
  }, [query, selectedCategory, collection, language, sortBy, page]);

  const loadWishlist = useCallback(async () => {
    if (!isSignedIn) {
      setWishlistBooks([]);
      return;
    }
    setWishlistLoading(true);
    try {
      const res = await booksClient.getWishlist();
      setWishlistBooks(res.books);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load wishlist.');
    } finally {
      setWishlistLoading(false);
    }
  }, [isSignedIn, notify]);

  useEffect(() => {
    void loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    if (view === 'wishlist') {
      void loadWishlist();
    }
  }, [view, loadWishlist]);

  const handleOpenBookDetail = (book: BookItem) => {
    setSelectedBookSlug(book.slug || book.id);
    setView('detail');
  };

  const handleBuyOrOpen = (book: BookItem) => {
    if (book.owned && book.hasFile) {
      setReaderState({ book, initialPage: 1 });
      return;
    }
    handleOpenBookDetail(book);
  };

  const handleToggleWishlist = async (book: BookItem) => {
    if (!isSignedIn) {
      notify('Please sign in to save books to your wishlist.');
      return;
    }
    try {
      const res = await booksClient.toggleWishlist(book.id);
      setBooks((prev) =>
        prev.map((item) => (item.id === book.id ? { ...item, wishlisted: res.wishlisted } : item))
      );
      if (view === 'wishlist' && !res.wishlisted) {
        setWishlistBooks((prev) => prev.filter((item) => item.id !== book.id));
      }
      notify(res.wishlisted ? 'Added to wishlist.' : 'Removed from wishlist.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update wishlist.');
    }
  };

  const handleDownloadBook = async (book: BookItem) => {
    if (!isSignedIn) {
      notify('Please sign in to download books.');
      return;
    }
    try {
      const res = await booksClient.issueAccessToken(book.id, 'download');
      const a = document.createElement('a');
      a.href = resolveApiUrl(res.streamUrl);
      a.download = res.filename || `${book.slug}.${res.format || 'pdf'}`;
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      a.remove();
      notify(`Download started: ${res.filename}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Download not available for this book.');
    }
  };

  const handleCheckoutComplete = (_order: BookOrderRecord, unlockedImmediately: boolean) => {
    if (unlockedImmediately) {
      notify('Book unlocked and added to My Library.');
    }
    void loadCatalog();
  };

  const resetFilters = () => {
    setSearchInput('');
    setQuery('');
    setCollection('');
    setSelectedCategory('');
    setLanguage('');
    setSortBy('newest');
    setPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(totalBooks / PAGE_LIMIT));
  const storeName = settings?.storeName || 'FAIZA BOOKS';
  const heroTitle = 'Timeless reading, delivered privately to your library.';
  const heroSubtitle =
    settings?.tagline ||
    'Curated Bengali and English digital editions across Islamic studies, literature, business, psychology, and science — instant access after verified BDT checkout.';

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-y-auto bg-[#F8F6F1] dark:bg-[#0B0D12] text-stone-900 dark:text-[#F4F1EA]">
      {/* 3-Zone Desktop Header */}
      <header className="sticky top-0 z-20 shrink-0 border-b border-stone-200/80 dark:border-white/10 bg-[#F8F6F1]/92 dark:bg-[#0B0D12]/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              setView('store');
              setSelectedBookSlug(null);
            }}
            className="inline-flex items-center gap-2.5 shrink-0 whitespace-nowrap cursor-pointer"
          >
            <span className="w-8 h-8 rounded-lg bg-stone-900 dark:bg-amber-400 text-stone-50 dark:text-[#14110A] flex items-center justify-center">
              <BookMarked className="w-4 h-4" />
            </span>
            <span className="font-display font-bold tracking-tight text-base text-stone-900 dark:text-[#F4F1EA]">
              {storeName}
            </span>
          </button>

          <nav
            aria-label="Bookstore Navigation"
            className="hidden lg:flex items-center gap-0.5 text-[13px] font-medium overflow-x-auto"
          >
            {[
              { id: 'store' as const, label: 'Store', active: view === 'store' && collection !== 'free' },
              { id: 'bundles' as const, label: 'Bundles', active: view === 'bundles' },
              { id: 'membership' as const, label: 'Pass', active: view === 'membership' },
              { id: 'library' as const, label: 'Library', active: view === 'library' },
              { id: 'quotes' as const, label: 'Quotes', active: view === 'quotes' },
              { id: 'gifts' as const, label: 'Gifts', active: view === 'gifts' },
              { id: 'wishlist' as const, label: 'Wishlist', active: view === 'wishlist' },
              { id: 'refunds' as const, label: 'Refunds', active: view === 'refunds' },
              ...(isAdminUser
                ? [{ id: 'admin' as const, label: 'Admin', active: view === 'admin' }]
                : []),
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'store') {
                    setCollection('');
                    setPage(1);
                    setView('store');
                  } else {
                    setView(item.id);
                  }
                }}
                className={`px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  item.active
                    ? 'bg-stone-900 text-stone-50 dark:bg-amber-400 dark:text-[#14110A] font-semibold'
                    : 'text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-white/10'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <AlertsBellButton
              isSignedIn={isSignedIn}
              onOpenBook={(bid) => {
                setSelectedBookSlug(bid);
                setView('detail');
              }}
            />
            <button
              type="button"
              onClick={() => setView('library')}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-white/15 bg-white dark:bg-white/[0.04] hover:bg-stone-100 dark:hover:bg-white/[0.08] px-3 py-1.5 text-xs font-semibold text-stone-800 dark:text-[#EAE5DA] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Library className="w-3.5 h-3.5" />
              <span>Library</span>
            </button>
            {isAdminUser && (
              <button
                type="button"
                onClick={() => setView('admin')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 dark:bg-amber-400 text-stone-50 dark:text-[#14110A] px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Admin</span>
                <span className="sm:hidden">Admin</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-36 md:pb-12 space-y-8">
        {redirectBanner && (
          <div
            className={`flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm border ${
              redirectBanner.tone === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-500/40 dark:text-emerald-200'
                : redirectBanner.tone === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-900 dark:bg-rose-950/40 dark:border-rose-500/40 dark:text-rose-200'
                  : 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-500/40 dark:text-amber-200'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{redirectBanner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setRedirectBanner(null)}
              aria-label="Dismiss notice"
              className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {view === 'store' && (
          <>
            {/* Editorial Hero Banner */}
            <section className="relative rounded-2xl overflow-hidden bg-stone-900 min-h-[280px] sm:min-h-[340px] flex items-end">
              <img
                src={BOOKS_HERO_IMG}
                alt="Editorial digital library showcase"
                className="absolute inset-0 w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/15" />
              <div className="relative z-10 w-full p-6 sm:p-10 lg:p-12 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="max-w-2xl space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">
                    FAIZA AI · Digital Bookstore
                  </p>
                  <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white leading-[1.12]">
                    {heroTitle}
                  </h1>
                  <p className="text-sm sm:text-base text-stone-200 max-w-xl leading-relaxed">
                    {heroSubtitle}
                  </p>
                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setCollection('premium');
                        setPage(1);
                        document.getElementById('faiza-books-catalog')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="inline-flex items-center gap-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#14110A] font-semibold text-sm px-5 py-2.5 transition-colors cursor-pointer"
                    >
                      <span>Explore Collection</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCollection('free');
                        setPage(1);
                        document.getElementById('faiza-books-catalog')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="inline-flex items-center gap-2 rounded-lg bg-white/15 hover:bg-white/25 text-white border border-white/25 backdrop-blur-sm font-medium text-sm px-5 py-2.5 transition-colors cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4" />
                      <span>Discover Free Books</span>
                    </button>
                  </div>
                </div>

                <div className="w-full lg:w-[340px] shrink-0">
                  <div className="relative">
                    <Search className="w-4 h-4 text-stone-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Search title, author, topic..."
                      aria-label="Search books"
                      className="w-full rounded-xl bg-black/55 backdrop-blur-md border border-white/25 pl-10 pr-4 py-3 text-sm text-white placeholder:text-stone-300 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* V2 Promo Banners & Live Flash Sales */}
            {homepageV2?.banners && homepageV2.banners.length > 0 && (
              <PromoBannersCarousel
                banners={homepageV2.banners}
                onNavigateCollection={(col) => {
                  setCollection(col);
                  setPage(1);
                  document.getElementById('faiza-books-catalog')?.scrollIntoView({ behavior: 'smooth' });
                }}
              />
            )}

            <FlashSalesSection
              onViewDetails={handleOpenBookDetail}
              onBuyOrOpen={handleBuyOrOpen}
              onToggleWishlist={handleToggleWishlist}
            />

            {/* Collections & Filter Bar */}
            <section id="faiza-books-catalog" className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-200 dark:border-white/10 pb-4">
                <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
                  {COLLECTIONS.map((col) => {
                    const active = collection === col.id;
                    return (
                      <button
                        key={col.id || 'all'}
                        type="button"
                        onClick={() => {
                          setCollection(col.id);
                          setPage(1);
                        }}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          active
                            ? 'bg-stone-900 text-stone-50 dark:bg-amber-400 dark:text-[#14110A]'
                            : 'bg-white dark:bg-white/[0.04] border border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/[0.09]'
                        }`}
                      >
                        {col.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowFilters((v) => !v)}
                    className={`${BOOKS_BTN_SECONDARY} text-xs py-1.5`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Filters</span>
                  </button>
                  <select
                    value={sortBy}
                    onChange={(e) => {
                      setSortBy(e.target.value);
                      setPage(1);
                    }}
                    aria-label="Sort books"
                    className="rounded-lg border border-stone-300 dark:border-white/15 bg-white dark:bg-[#111318] px-3 py-1.5 text-xs font-medium text-stone-800 dark:text-[#EAE5DA] focus:outline-none focus:border-amber-600 dark:focus:border-amber-400"
                  >
                    {SORT_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Categories Strip */}
              {categories.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('');
                      setPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      selectedCategory === ''
                        ? 'font-semibold text-amber-800 dark:text-amber-300 underline underline-offset-4'
                        : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
                    }`}
                  >
                    All Categories
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat.slug);
                        setPage(1);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        selectedCategory === cat.slug
                          ? 'font-semibold text-amber-800 dark:text-amber-300 underline underline-offset-4'
                          : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              )}

              {showFilters && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-xl border border-stone-200 dark:border-white/10 bg-white dark:bg-[#111318] p-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-stone-600 dark:text-stone-400">
                      Language
                    </label>
                    <select
                      value={language}
                      onChange={(e) => {
                        setLanguage(e.target.value);
                        setPage(1);
                      }}
                      className={BOOKS_INPUT}
                    >
                      <option value="">All languages</option>
                      <option value="Bangla">Bangla</option>
                      <option value="English">English</option>
                      <option value="Arabic">Arabic</option>
                      <option value="Bilingual">Bilingual</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-stone-600 dark:text-stone-400">
                      Category
                    </label>
                    <select
                      value={selectedCategory}
                      onChange={(e) => {
                        setSelectedCategory(e.target.value);
                        setPage(1);
                      }}
                      className={BOOKS_INPUT}
                    >
                      <option value="">All categories</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.slug}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={resetFilters}
                      className={`${BOOKS_BTN_SECONDARY} w-full`}
                    >
                      Reset Filters
                    </button>
                  </div>
                </div>
              )}

              {/* Results Header */}
              <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                <span>
                  {loading
                    ? 'Loading catalog...'
                    : `${totalBooks} ${totalBooks === 1 ? 'edition' : 'editions'} available`}
                </span>
                {(query || collection || selectedCategory || language) && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="text-amber-800 dark:text-amber-300 font-medium hover:underline cursor-pointer"
                  >
                    Clear filters
                  </button>
                )}
              </div>

              {error && (
                <div className="rounded-xl border border-rose-300/60 bg-rose-50 dark:bg-rose-950/30 p-4 text-sm text-rose-800 dark:text-rose-200 flex flex-wrap items-center justify-between gap-3">
                  <span>{error}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    {isSessionRefreshRecommendedError(error) && (
                      <button
                        type="button"
                        onClick={() => window.location.reload()}
                        className="px-2.5 py-1 rounded-md border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-xs font-medium cursor-pointer"
                      >
                        Reload Page
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void loadCatalog()}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-rose-500/40 hover:bg-rose-500/15 text-xs font-medium cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Retry</span>
                    </button>
                  </div>
                </div>
              )}

              {loading ? (
                <BooksSkeleton count={8} />
              ) : books.length === 0 ? (
                <BooksEmpty
                  title={
                    query || collection || selectedCategory || language
                      ? 'No books match your filters'
                      : 'The catalog is ready for its first edition'
                  }
                  description={
                    query || collection || selectedCategory || language
                      ? 'Try clearing your search or choosing another category to explore available digital books.'
                      : isAdminUser
                        ? 'Upload your first real PDF or EPUB book, set BDT pricing, and manage shared payment accounts centrally in Admin → Payments.'
                        : 'New curated Bengali and English editions are published by the administrator. Check back soon.'
                  }
                  action={
                    query || collection || selectedCategory || language ? (
                      <button type="button" onClick={resetFilters} className={BOOKS_BTN_SECONDARY}>
                        Show All Books
                      </button>
                    ) : isAdminUser ? (
                      <button
                        type="button"
                        onClick={() => setView('admin')}
                        className={BOOKS_BTN_PRIMARY}
                      >
                        <Shield className="w-4 h-4" />
                        <span>Open Admin Console</span>
                      </button>
                    ) : undefined
                  }
                />
              ) : (
                <>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 lg:gap-7">
                    {books.map((book) => (
                      <BookCard
                        key={book.id}
                        book={book}
                        onViewDetails={handleOpenBookDetail}
                        onBuyOrOpen={handleBuyOrOpen}
                        onToggleWishlist={handleToggleWishlist}
                      />
                    ))}
                  </div>

                  {totalPages > 1 && (
                    <div className="flex items-center justify-center gap-3 pt-4">
                      <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className={BOOKS_BTN_SECONDARY}
                      >
                        <ChevronLeft className="w-4 h-4" />
                        <span>Previous</span>
                      </button>
                      <span className="text-xs font-medium text-stone-600 dark:text-stone-400 tabular-nums">
                        Page {page} of {totalPages}
                      </span>
                      <button
                        type="button"
                        disabled={page >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        className={BOOKS_BTN_SECONDARY}
                      >
                        <span>Next</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>

            {/* V2 AI Recommendation Shelves */}
            <RecommendationsShelf
              isSignedIn={isSignedIn}
              onViewDetails={handleOpenBookDetail}
              onBuyOrOpen={handleBuyOrOpen}
              onToggleWishlist={handleToggleWishlist}
            />
          </>
        )}

        {view === 'bundles' && (
          <BundlesView
            isSignedIn={isSignedIn}
            manualPaymentGuide={homepageV2?.manualPaymentGuide || settings?.manualPaymentGuide}
            onRequireSignIn={() => setActivePage('userpanel')}
            onOrderSuccess={(m) => notify(m)}
          />
        )}

        {view === 'membership' && (
          <MembershipView
            isSignedIn={isSignedIn}
            manualPaymentGuide={homepageV2?.manualPaymentGuide || settings?.manualPaymentGuide}
            onRequireSignIn={() => setActivePage('userpanel')}
            onOrderSuccess={(m) => notify(m)}
          />
        )}

        {view === 'quotes' && (
          <QuotesView
            isSignedIn={isSignedIn}
            onRequireSignIn={() => setActivePage('userpanel')}
          />
        )}

        {view === 'gifts' && (
          <GiftsView
            isSignedIn={isSignedIn}
            onRequireSignIn={() => setActivePage('userpanel')}
            onClaimed={(m) => {
              notify(m);
              void loadCatalog();
            }}
          />
        )}

        {view === 'refunds' && (
          <RefundsView
            isSignedIn={isSignedIn}
            refundPolicyText={homepageV2?.refundPolicyText || settings?.refundPolicyText}
            onRequireSignIn={() => setActivePage('userpanel')}
          />
        )}

        {view === 'detail' && selectedBookSlug && (
          <BookDetailAndCheckout
            bookIdOrSlug={selectedBookSlug}
            isSignedIn={isSignedIn}
            manualPaymentsOnly={homepageV2?.manualPaymentsOnly ?? settings?.manualPaymentsOnly ?? true}
            manualPaymentGuide={homepageV2?.manualPaymentGuide || settings?.manualPaymentGuide || ''}
            onBack={() => setView('store')}
            onReadBook={(book) => setReaderState({ book, initialPage: 1 })}
            onPreviewBook={(book) => setReaderState({ book, initialPage: 1, previewMode: true })}
            onDownloadBook={(book) => void handleDownloadBook(book)}
            onCheckoutComplete={handleCheckoutComplete}
            onRequireSignIn={() => setActivePage('userpanel')}
          />
        )}

        {view === 'library' && (
          <MyDigitalLibraryView
            isSignedIn={isSignedIn}
            onReadBook={(book, initialPage) => setReaderState({ book, initialPage })}
            onReadOffline={(bookId, title) =>
              setReaderState({
                book: {
                  id: bookId,
                  title,
                  slug: bookId,
                  subtitle: '',
                  description: '',
                  categoryId: null,
                  authorId: null,
                  publisherId: null,
                  coverUrl: null,
                  previewImages: [],
                  language: 'Bangla',
                  pageCount: 0,
                  publishedDate: null,
                  isbn: null,
                  tags: [],
                  seoTitle: '',
                  seoDescription: '',
                  isFree: false,
                  originalPriceBdt: 0,
                  sellingPriceBdt: 0,
                  salePriceBdt: null,
                  saleStartsAt: null,
                  saleEndsAt: null,
                  effectivePrice: { isFree: false, originalPriceBdt: 0, effectivePriceBdt: 0, discountPercent: 0, onScheduledSale: false },
                  accessPolicy: 'online_only',
                  accessDurationDays: null,
                  status: 'published',
                  isFeatured: false,
                  isBestseller: false,
                  isTrending: false,
                  isEditorsChoice: false,
                  ratingAvg: 0,
                  ratingCount: 0,
                  salesCount: 0,
                  downloadsCount: 0,
                  viewsCount: 0,
                  hasFile: true,
                  createdAt: '',
                  updatedAt: '',
                },
                offlineMode: true,
              })
            }
            onDownloadBook={(book) => void handleDownloadBook(book)}
            onBrowseStore={() => setView('store')}
            onRequireSignIn={() => setActivePage('userpanel')}
          />
        )}

        {view === 'wishlist' && (
          <section className="space-y-6">
            <div className="space-y-1">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                Saved Wishlist
              </h1>
              <p className="text-sm text-stone-500 dark:text-stone-400">
                Books you bookmarked for later reading or purchase.
              </p>
            </div>
            {wishlistLoading ? (
              <BooksSkeleton count={4} />
            ) : wishlistBooks.length === 0 ? (
              <BooksEmpty
                title="Your wishlist is empty"
                description="Save books from the storefront to compare prices and revisit them anytime."
                action={
                  <button
                    type="button"
                    onClick={() => setView('store')}
                    className={BOOKS_BTN_PRIMARY}
                  >
                    Browse Store
                  </button>
                }
              />
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                {wishlistBooks.map((book) => (
                  <BookCard
                    key={book.id}
                    book={book}
                    onViewDetails={handleOpenBookDetail}
                    onBuyOrOpen={handleBuyOrOpen}
                    onToggleWishlist={handleToggleWishlist}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {view === 'admin' && isAdminUser && (
          <Suspense
            fallback={
              <div className="py-20 text-center text-sm text-stone-500 dark:text-stone-400">
                Loading Admin Console...
              </div>
            }
          >
            <AdminBooksDashboard
              onStoreChanged={() => {
                void loadMetadata();
                void loadCatalog();
              }}
            />
          </Suspense>
        )}

        <footer className="pt-8 border-t border-stone-200 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
          <span>
            {storeName} · Private digital delivery in BDT (৳)
          </span>
          <span>Developed by Faisal Ahmed.</span>
        </footer>
      </div>

      {/* Compact Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile Bookstore Navigation"
        className="md:hidden fixed bottom-[60px] inset-x-0 z-20 border-t border-stone-200 dark:border-white/10 bg-[#F8F6F1]/95 dark:bg-[#0B0D12]/95 backdrop-blur-md px-2 py-1.5"
      >
        <div className={`grid gap-1 ${isAdminUser ? 'grid-cols-5' : 'grid-cols-4'}`}>
          {[
            { id: 'store' as const, label: 'Store', icon: Store, active: view === 'store' && collection !== 'free' },
            { id: 'free' as const, label: 'Free', icon: BookOpen, active: view === 'store' && collection === 'free' },
            { id: 'library' as const, label: 'Library', icon: Library, active: view === 'library' },
            { id: 'wishlist' as const, label: 'Saved', icon: Heart, active: view === 'wishlist' },
            ...(isAdminUser
              ? [{ id: 'admin' as const, label: 'Admin', icon: Shield, active: view === 'admin' }]
              : []),
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.id === 'free') {
                    setCollection('free');
                    setPage(1);
                    setView('store');
                  } else if (tab.id === 'store') {
                    setCollection('');
                    setPage(1);
                    setView('store');
                  } else {
                    setView(tab.id);
                  }
                }}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer ${
                  tab.active
                    ? 'bg-stone-900 text-stone-50 dark:bg-amber-400 dark:text-[#14110A]'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Notification */}
      {actionToast && (
        <div
          role="status"
          className="fixed bottom-24 md:bottom-6 right-4 z-50 rounded-xl bg-stone-900 text-stone-50 dark:bg-amber-400 dark:text-[#14110A] px-4 py-2.5 text-xs font-semibold shadow-lg"
        >
          {actionToast}
        </div>
      )}

      {/* Lazy-Loaded Built-in PDF.js Reader Overlay */}
      {readerState && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center text-white text-sm">
              Opening secure reader...
            </div>
          }
        >
          <BookPdfReader
            book={readerState.book}
            initialPage={readerState.initialPage || 1}
            previewMode={readerState.previewMode}
            offlineMode={readerState.offlineMode}
            onClose={() => setReaderState(null)}
            onDownload={() => void handleDownloadBook(readerState.book)}
            onBuyFromPreview={(b) => {
              setReaderState(null);
              setSelectedBookSlug(b.slug || b.id);
              setView('detail');
            }}
          />
        </Suspense>
      )}
    </div>
  );
};
