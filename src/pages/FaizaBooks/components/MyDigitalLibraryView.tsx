import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Download, Heart, Receipt, Search } from 'lucide-react';
import { booksClient } from '../../../services/booksClient.ts';
import type { BookItem, BookLibraryEntry, BookOrderRecord } from '../../../types/books.ts';
import {
  BookCoverArt,
  BOOKS_BTN_PRIMARY,
  BOOKS_BTN_SECONDARY,
  BOOKS_INPUT,
  BOOKS_SURFACE,
  BooksEmpty,
  BooksSkeleton,
  formatBdt,
} from './booksUi.tsx';
import { OfflineLibrarySection, ReadingStatsPanel } from './FaizaBooksV2Sections.tsx';

interface MyDigitalLibraryViewProps {
  isSignedIn: boolean;
  onReadBook: (book: BookItem, initialPage?: number) => void;
  onReadOffline?: (bookId: string, title: string) => void;
  onDownloadBook: (book: BookItem) => void;
  onBrowseStore: () => void;
  onRequireSignIn: () => void;
}

type LibFilter = 'all' | 'purchased' | 'free' | 'continue' | 'favorites' | 'downloaded' | 'orders';

export const MyDigitalLibraryView: React.FC<MyDigitalLibraryViewProps> = ({
  isSignedIn,
  onReadBook,
  onReadOffline,
  onDownloadBook,
  onBrowseStore,
  onRequireSignIn,
}) => {
  const [entries, setEntries] = useState<BookLibraryEntry[]>([]);
  const [orders, setOrders] = useState<BookOrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<LibFilter>('all');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'recent' | 'title' | 'date'>('recent');

  const loadLibrary = async () => {
    if (!isSignedIn) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [libRes, ordRes] = await Promise.all([
        booksClient.getLibrary(),
        booksClient.getMyOrders(),
      ]);
      setEntries(libRes.entries);
      setOrders(ordRes.orders);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load your digital library.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLibrary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSignedIn]);

  const handleToggleFav = async (entry: BookLibraryEntry) => {
    try {
      const res = await booksClient.toggleFavorite(entry.book.id, !entry.isFavorite);
      setEntries((prev) =>
        prev.map((e) => (e.book.id === entry.book.id ? { ...e, isFavorite: res.isFavorite } : e))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update favorite status.');
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = entries.filter((e) => {
      if (filter === 'purchased' && e.source === 'free_claim') return false;
      if (filter === 'free' && e.source !== 'free_claim') return false;
      if (filter === 'continue' && !(e.currentPage > 1 || e.lastOpenedAt)) return false;
      if (filter === 'favorites' && !e.isFavorite) return false;
      if (filter === 'downloaded' && !e.downloadedAt) return false;
      if (q) {
        return (
          e.book.title.toLowerCase().includes(q) ||
          (e.book.authorName || '').toLowerCase().includes(q) ||
          (e.book.categoryName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });

    if (sortBy === 'title') list = [...list].sort((a, b) => a.book.title.localeCompare(b.book.title));
    else if (sortBy === 'date') list = [...list].sort((a, b) => b.grantedAt.localeCompare(a.grantedAt));
    else {
      list = [...list].sort((a, b) =>
        (b.lastOpenedAt || b.grantedAt).localeCompare(a.lastOpenedAt || a.grantedAt)
      );
    }
    return list;
  }, [entries, filter, query, sortBy]);

  if (!isSignedIn) {
    return (
      <BooksEmpty
        title="Sign in to open My Digital Library"
        description="Your purchased books, free claims, bookmarks, and reading progress stay private and synced to your account."
        action={
          <button type="button" onClick={onRequireSignIn} className={BOOKS_BTN_PRIMARY}>
            Sign In
          </button>
        }
      />
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-stone-900 dark:text-[#F6F2EA]">
            My Digital Library
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-1 tabular-nums">
            {entries.length} book{entries.length === 1 ? '' : 's'} unlocked · {orders.length} order{orders.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className={`${BOOKS_INPUT} pl-9 py-2 text-xs w-56`}
              placeholder="Search your library..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            className={`${BOOKS_INPUT} py-2 text-xs w-auto`}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'recent' | 'title' | 'date')}
          >
            <option value="recent">Recently Read</option>
            <option value="date">Purchase Date</option>
            <option value="title">Title (A–Z)</option>
          </select>
        </div>
      </div>

      {/* V2 Reading Streak, Heatmap & Offline Cache */}
      <ReadingStatsPanel isSignedIn={isSignedIn} />
      <OfflineLibrarySection onReadOffline={onReadOffline} />

      {/* Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: 'all', label: 'All Books' },
            { id: 'purchased', label: 'Purchased' },
            { id: 'free', label: 'Free Books' },
            { id: 'continue', label: 'Continue Reading' },
            { id: 'favorites', label: 'Favorites' },
            { id: 'downloaded', label: 'Downloaded' },
            { id: 'orders', label: 'Purchase History' },
          ] as Array<{ id: LibFilter; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              filter === tab.id
                ? 'bg-stone-900 text-white dark:bg-amber-400 dark:text-[#14110A]'
                : 'bg-stone-100 dark:bg-white/5 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-white/10'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-800 dark:text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <BooksSkeleton count={4} />
      ) : filter === 'orders' ? (
        orders.length === 0 ? (
          <BooksEmpty
            title="No orders yet"
            description="When you claim a free book or complete a purchase, your receipts appear here."
          />
        ) : (
          <div className="space-y-3">
            {orders.map((ord) => (
              <div key={ord.id} className={`${BOOKS_SURFACE} p-4 flex flex-wrap items-center justify-between gap-3`}>
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-semibold text-stone-900 dark:text-[#F6F2EA] flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    {ord.orderRef}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {ord.items.map((i) => i.titleSnapshot).join(', ')} · {new Date(ord.createdAt).toLocaleDateString()}
                  </p>
                  {ord.transactionId && (
                    <p className="text-[11px] text-stone-400 font-mono">TrxID: {ord.transactionId}</p>
                  )}
                </div>
                <div className="text-right tabular-nums">
                  <p className="text-sm font-semibold text-stone-900 dark:text-[#F6F2EA]">{formatBdt(ord.totalBdt)}</p>
                  <p
                    className={`text-xs font-medium uppercase ${
                      ord.paymentStatus === 'paid'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : ord.paymentStatus === 'pending' || ord.paymentStatus === 'processing'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {ord.paymentStatus}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )
      ) : filtered.length === 0 ? (
        <BooksEmpty
          title="No books match this view"
          description="Explore the FAIZA BOOKS catalog to claim free editions or unlock premium releases."
          action={
            <button type="button" onClick={onBrowseStore} className={BOOKS_BTN_PRIMARY}>
              Explore Bookstore
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((entry) => (
            <div key={entry.book.id} className={`${BOOKS_SURFACE} p-4 flex gap-4`}>
              <div className="w-24 aspect-[3/4] shrink-0 overflow-hidden rounded-lg bg-stone-100 dark:bg-[#161920]">
                <BookCoverArt
                  title={entry.book.title}
                  coverUrl={entry.book.coverUrl}
                  categoryName={entry.book.categoryName}
                />
              </div>
              <div className="flex flex-col flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-stone-900 dark:text-[#F6F2EA] line-clamp-2">
                    {entry.book.title}
                  </h3>
                  <button
                    type="button"
                    aria-label={entry.isFavorite ? 'Remove favorite' : 'Add favorite'}
                    onClick={() => void handleToggleFav(entry)}
                    className="p-1 text-stone-400 hover:text-rose-500 cursor-pointer shrink-0"
                  >
                    <Heart className={`w-4 h-4 ${entry.isFavorite ? 'fill-rose-500 text-rose-500' : ''}`} />
                  </button>
                </div>
                <p className="text-xs text-stone-500 dark:text-stone-400 truncate mt-0.5">
                  {entry.book.authorName || entry.book.categoryName || 'FAIZA BOOKS'}
                </p>
                <p className="text-[11px] text-stone-400 mt-1 tabular-nums">
                  {entry.isExpired
                    ? 'Access expired'
                    : entry.source === 'free_claim'
                      ? 'Free Edition'
                      : `Added ${new Date(entry.grantedAt).toLocaleDateString()}`}
                </p>

                <div className="mt-2 space-y-1">
                  <div className="flex justify-between text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
                    <span>Page {entry.currentPage}{entry.totalPages ? ` / ${entry.totalPages}` : ''}</span>
                    <span>{entry.progressPercent}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-stone-200 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber-600 dark:bg-amber-400"
                      style={{ width: `${entry.progressPercent}%` }}
                    />
                  </div>
                </div>

                <div className="mt-auto pt-3 flex flex-wrap gap-2">
                  {entry.book.canRead && !entry.isExpired && (
                    <button
                      type="button"
                      onClick={() => onReadBook(entry.book, entry.currentPage)}
                      className={`${BOOKS_BTN_PRIMARY} text-xs px-3 py-1.5`}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      {entry.currentPage > 1 ? 'Continue' : 'Read'}
                    </button>
                  )}
                  {entry.book.canDownload && !entry.isExpired && (
                    <button
                      type="button"
                      onClick={() => onDownloadBook(entry.book)}
                      className={`${BOOKS_BTN_SECONDARY} text-xs px-2.5 py-1.5`}
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
