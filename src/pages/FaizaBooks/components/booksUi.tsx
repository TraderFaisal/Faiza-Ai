import React, { useState } from 'react';
import { BookOpen, Heart, Star } from 'lucide-react';
import { resolveApiUrl } from '../../../utils/nativeRuntime.ts';
import type { BookItem } from '../../../types/books.ts';

import heroImg from '../../../assets/images/faiza_books_hero_1798723170948.jpg';
import coverIslamic from '../../../assets/images/book_cover_islamic_1798723171203.jpg';
import coverLiterature from '../../../assets/images/book_cover_literature_1798723171385.jpg';
import coverBusiness from '../../../assets/images/book_cover_business_1798723173018.jpg';
import coverPsychology from '../../../assets/images/book_cover_psychology_1798723172814.jpg';
import coverScience from '../../../assets/images/book_cover_science_1798723173262.jpg';

export const BOOKS_HERO_IMG = heroImg;

const FALLBACK_COVERS: Record<string, string> = {
  islamic: coverIslamic,
  novel: coverLiterature,
  poetry: coverLiterature,
  romance: coverLiterature,
  business: coverBusiness,
  entrepreneur: coverBusiness,
  psychology: coverPsychology,
  self: coverPsychology,
  science: coverScience,
  history: coverIslamic,
};

export function resolveFallbackCover(categoryName?: string | null): string {
  const key = (categoryName || '').toLowerCase();
  for (const [needle, src] of Object.entries(FALLBACK_COVERS)) {
    if (key.includes(needle)) return src;
  }
  return coverBusiness;
}

export function formatBdt(amount: number): string {
  return `৳${Math.max(0, Math.round(amount || 0)).toLocaleString('en-US')}`;
}

export const BOOKS_SURFACE =
  'border border-stone-200 dark:border-white/10 bg-white dark:bg-[#111318] rounded-xl';
export const BOOKS_INPUT =
  'w-full rounded-lg border border-stone-300 dark:border-white/15 bg-stone-50 dark:bg-[#0A0C10] px-3.5 py-2.5 text-sm text-stone-900 dark:text-[#F4F1EA] placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-none focus:border-amber-600 dark:focus:border-amber-400 transition-colors';
export const BOOKS_BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-stone-900 hover:bg-stone-800 dark:bg-amber-400 dark:hover:bg-amber-300 text-stone-50 dark:text-[#14110A] font-semibold text-sm px-4 py-2.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer';
export const BOOKS_BTN_SECONDARY =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-stone-300 dark:border-white/15 bg-white dark:bg-white/[0.04] hover:bg-stone-100 dark:hover:bg-white/[0.09] text-stone-800 dark:text-[#EAE5DA] font-medium text-sm px-3.5 py-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer';

export const BookCoverArt: React.FC<{
  title: string;
  coverUrl?: string | null;
  categoryName?: string | null;
  className?: string;
}> = ({ title, coverUrl, categoryName, className = '' }) => {
  const [failed, setFailed] = useState(false);
  const src = coverUrl
    ? coverUrl.startsWith('/api/')
      ? resolveApiUrl(coverUrl)
      : coverUrl
    : resolveFallbackCover(categoryName);

  if (failed) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-stone-800 to-stone-950 text-stone-100 ${className}`}
      >
        <BookOpen className="w-7 h-7 opacity-60 mb-2" />
        <span className="text-xs font-medium line-clamp-3 leading-snug">{title}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={title}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover w-full h-full ${className}`}
    />
  );
};

export const BookCard: React.FC<{
  book: BookItem;
  onViewDetails: (book: BookItem) => void;
  onBuyOrOpen: (book: BookItem) => void;
  onToggleWishlist?: (book: BookItem) => void;
}> = ({ book, onViewDetails, onBuyOrOpen, onToggleWishlist }) => {
  const { effectivePrice } = book;
  const tagText = book.isBestseller
    ? 'Bestseller'
    : effectivePrice.isFree
      ? 'Free'
      : effectivePrice.discountPercent > 0
        ? `-${effectivePrice.discountPercent}%`
        : book.isFeatured
          ? 'Featured'
          : null;

  return (
    <article className="group flex flex-col h-full transition-transform duration-200 hover:-translate-y-0.5">
      <div
        onClick={() => onViewDetails(book)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onViewDetails(book);
        }}
        className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-stone-100 dark:bg-[#161920] cursor-pointer"
      >
        <BookCoverArt
          title={book.title}
          coverUrl={book.coverUrl}
          categoryName={book.categoryName}
          className="transition-transform duration-300 group-hover:scale-[1.03]"
        />
        {tagText && (
          <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-stone-950/80 text-stone-50 text-[11px] font-medium backdrop-blur-sm">
            {tagText}
          </span>
        )}
        {onToggleWishlist && (
          <button
            type="button"
            aria-label={book.wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist(book);
            }}
            className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/85 dark:bg-stone-950/75 text-stone-700 dark:text-stone-200 flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
          >
            <Heart
              className={`w-4 h-4 ${
                book.wishlisted ? 'fill-rose-500 text-rose-500' : ''
              }`}
            />
          </button>
        )}
      </div>

      <div className="flex flex-col flex-1 pt-3 gap-1">
        <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
          {book.categoryName || 'Curated'}
          {book.authorName ? ` · ${book.authorName}` : ''}
        </p>

        <h3
          onClick={() => onViewDetails(book)}
          className="text-[15px] font-semibold leading-snug text-stone-900 dark:text-[#F4F1EA] line-clamp-2 cursor-pointer hover:text-amber-700 dark:hover:text-amber-300 transition-colors"
        >
          {book.title}
        </h3>

        <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400 tabular-nums mt-0.5">
          {book.ratingCount > 0 && (
            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
              <Star className="w-3.5 h-3.5 fill-current" />
              {book.ratingAvg.toFixed(1)}
            </span>
          )}
          {book.pageCount > 0 && <span>{book.pageCount} pages</span>}
          {!book.hasFile && <span className="text-stone-400">Preview only</span>}
        </div>

        <div className="mt-auto pt-3 flex items-center justify-between gap-2 border-t border-stone-200/80 dark:border-white/10">
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-[15px] font-semibold text-stone-900 dark:text-[#F4F1EA]">
              {effectivePrice.isFree ? 'Free' : formatBdt(effectivePrice.effectivePriceBdt)}
            </span>
            {!effectivePrice.isFree && effectivePrice.originalPriceBdt > effectivePrice.effectivePriceBdt && (
              <span className="text-xs line-through text-stone-400 dark:text-stone-500">
                {formatBdt(effectivePrice.originalPriceBdt)}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => onBuyOrOpen(book)}
            className="text-xs font-semibold text-amber-800 dark:text-amber-300 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            {book.owned ? 'Read Now' : effectivePrice.isFree ? 'Get Free' : 'Buy Now'}
          </button>
        </div>
      </div>
    </article>
  );
};

export const BooksSkeleton: React.FC<{ count?: number }> = ({ count = 8 }) => (
  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 animate-pulse">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="space-y-3">
        <div className="aspect-[3/4] rounded-xl bg-stone-200 dark:bg-white/[0.06]" />
        <div className="h-3 w-20 rounded bg-stone-200 dark:bg-white/[0.06]" />
        <div className="h-4 w-3/4 rounded bg-stone-200 dark:bg-white/[0.06]" />
        <div className="h-4 w-1/3 rounded bg-stone-200 dark:bg-white/[0.06]" />
      </div>
    ))}
  </div>
);

export const BooksEmpty: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="rounded-xl border border-dashed border-stone-300 dark:border-white/15 py-14 px-6 text-center flex flex-col items-center">
    <BookOpen className="w-8 h-8 text-stone-400 mb-3" />
    <h3 className="text-base font-semibold text-stone-900 dark:text-[#F4F1EA]">{title}</h3>
    <p className="text-sm text-stone-500 dark:text-stone-400 mt-1 max-w-md leading-relaxed">
      {description}
    </p>
    {action && <div className="mt-5">{action}</div>}
  </div>
);
