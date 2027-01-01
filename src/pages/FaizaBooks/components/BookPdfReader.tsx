import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertTriangle,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  CloudOff,
  Download,
  Lock,
  Maximize2,
  Minimize2,
  Moon,
  PanelLeft,
  Quote,
  RefreshCw,
  Search,
  Sun,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { booksClient } from '../../../services/booksClient.ts';
import { booksV2Client } from '../../../services/booksV2Client.ts';
import { extractHttpErrorDetail, fetchWithRetry, safeParseJsonResponse } from '../../../utils/safeJson.ts';
import {
  getOfflineBook,
  getOrCreateReaderDeviceId,
  OFFLINE_SECURITY_DISCLAIMER,
  queueOfflineProgress,
  saveOfflineBook,
} from '../../../services/books/offlineLibrary.ts';
import { resolveApiUrl } from '../../../utils/nativeRuntime.ts';
import type { BookItem } from '../../../types/books.ts';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

interface BookPdfReaderProps {
  book: BookItem;
  initialPage?: number;
  initialBookmarks?: number[];
  initialTheme?: 'light' | 'dark' | 'sepia';
  previewMode?: boolean;
  offlineMode?: boolean;
  onClose: () => void;
  onDownload?: () => void;
  onBuyFromPreview?: (book: BookItem) => void;
}

export const BookPdfReader: React.FC<BookPdfReaderProps> = ({
  book,
  initialPage = 1,
  initialBookmarks = [],
  initialTheme = 'dark',
  previewMode = false,
  offlineMode = false,
  onClose,
  onDownload,
  onBuyFromPreview,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fileMissing, setFileMissing] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [numPages, setNumPages] = useState(0);
  const [page, setPage] = useState(Math.max(1, initialPage));
  const [scale, setScale] = useState(1.2);
  const [fitWidth, setFitWidth] = useState(true);
  const [theme, setTheme] = useState<'light' | 'dark' | 'sepia'>(initialTheme);
  const [fullscreen, setFullscreen] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false);
  const [bookmarks, setBookmarks] = useState<number[]>(initialBookmarks);
  const [watermark, setWatermark] = useState<{
    buyerName: string;
    buyerEmail: string;
    reference: string;
    date: string;
  } | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchMatches, setSearchMatches] = useState<number[]>([]);
  const [searching, setSearching] = useState(false);
  const [thumbUrls, setThumbUrls] = useState<Record<number, string>>({});

  // V2 Reader tools: Quote modal, Offline save, Activity tracking
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quoteText, setQuoteText] = useState('');
  const [quoteNote, setQuoteNote] = useState('');
  const [quoteSaving, setQuoteSaving] = useState(false);
  const [readerToast, setReaderToast] = useState<string | null>(null);
  const [savingOffline, setSavingOffline] = useState(false);
  const [previewTotalPages, setPreviewTotalPages] = useState<number>(book.pageCount || 0);
  const pagesTurnedRef = useRef(0);
  const lastPageRef = useRef(Math.max(1, initialPage));

  const showToast = useCallback((msg: string) => {
    setReaderToast(msg);
    window.setTimeout(() => setReaderToast((p) => (p === msg ? null : p)), 3200);
  }, []);

  // Load PDF (preview slice, offline IndexedDB copy, or signed private stream)
  useEffect(() => {
    let cancelled = false;
    let activeTask: pdfjsLib.PDFDocumentLoadingTask | null = null;
    const loadPdf = async () => {
      setLoading(true);
      setError(null);
      setFileMissing(false);
      try {
        let loadingTask: pdfjsLib.PDFDocumentLoadingTask;

        if (previewMode) {
          const res = await fetchWithRetry(booksV2Client.getPreviewPdfUrl(book.id));
          if (!res.ok) {
            const detail = await extractHttpErrorDetail(res, 'Book Preview PDF');
            const err = new Error(detail.message || 'Preview is unavailable for this book.') as Error & {
              code?: string;
              status?: number;
            };
            err.code = detail.code;
            err.status = res.status;
            throw err;
          }
          const ct = (res.headers.get('content-type') || '').toLowerCase();
          if (ct.includes('text/html') || ct.includes('application/xhtml')) {
            await safeParseJsonResponse(res, 'Book Preview PDF');
          }
          const totalHeader = Number(res.headers.get('X-Preview-Total-Pages') || 0);
          if (totalHeader > 0) setPreviewTotalPages(totalHeader);
          const buf = await res.arrayBuffer();
          loadingTask = pdfjsLib.getDocument({ data: buf });
        } else if (offlineMode) {
          const cached = await getOfflineBook(book.id);
          if (!cached) {
            throw new Error('Offline copy not found or expired. Re-open while online to save it again.');
          }
          loadingTask = pdfjsLib.getDocument({ data: cached.pdfBytes.slice(0) });
        } else {
          const tokenRes = await booksClient.issueAccessToken(book.id, 'read');
          if (tokenRes.format !== 'pdf') {
            throw new Error('This file is in EPUB format. Use the Download button to open it in your EPUB reader.');
          }
          setWatermark(tokenRes.watermark);
          loadingTask = pdfjsLib.getDocument({
            url: resolveApiUrl(tokenRes.streamUrl),
            withCredentials: false,
            rangeChunkSize: 65536,
            disableRange: false,
          });
        }

        activeTask = loadingTask;
        const pdf = await loadingTask.promise;
        if (cancelled) {
          void loadingTask.destroy();
          return;
        }
        pdfDocRef.current = pdf;
        setNumPages(pdf.numPages);
        setPage((prev) => Math.min(pdf.numPages, Math.max(1, prev)));
      } catch (err) {
        if (!cancelled) {
          const typedErr = err as Error & { code?: string; status?: number; name?: string };
          const rawMsg = typedErr instanceof Error ? typedErr.message : 'Unable to open PDF reader.';
          const isMissing =
            typedErr?.code === 'BOOK_FILE_MISSING' ||
            typedErr?.status === 404 ||
            typedErr?.name === 'MissingPDFException' ||
            /\(404\)|missing on server/i.test(rawMsg);
          const isExpired =
            typedErr?.status === 403 || /\(403\)|link invalid or expired/i.test(rawMsg);

          if (isMissing) {
            setFileMissing(true);
            setError(
              "This book's PDF file is temporarily unavailable on server storage. Your purchase is safe — please ask the administrator to re-upload the file."
            );
          } else if (isExpired) {
            setError('Your secure reading link expired. Click Refresh Link & Retry to reopen this book.');
          } else {
            setError(rawMsg);
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void loadPdf();
    return () => {
      cancelled = true;
      try {
        renderTaskRef.current?.cancel();
      } catch {
        // ignore
      }
      if (activeTask) {
        void activeTask.destroy();
        activeTask = null;
      }
      pdfDocRef.current = null;
    };
  }, [book.id, offlineMode, previewMode, reloadNonce]);

  // Render active page
  const renderPage = useCallback(async () => {
    const pdf = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!pdf || !canvas || page < 1 || page > pdf.numPages) return;

    try {
      renderTaskRef.current?.cancel();
    } catch {
      // ignore
    }

    const pdfPage = await pdf.getPage(page);
    const unscaled = pdfPage.getViewport({ scale: 1 });
    let effectiveScale = scale;
    if (fitWidth && containerRef.current) {
      const availWidth = Math.max(280, containerRef.current.clientWidth - (showSidebar ? 260 : 48));
      effectiveScale = Math.min(2.2, Math.max(0.55, availWidth / unscaled.width));
    }

    const viewport = pdfPage.getViewport({ scale: effectiveScale });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(viewport.width * dpr);
    canvas.height = Math.floor(viewport.height * dpr);
    canvas.style.width = `${Math.floor(viewport.width)}px`;
    canvas.style.height = `${Math.floor(viewport.height)}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const task = pdfPage.render({ canvasContext: ctx, viewport, canvas });
    renderTaskRef.current = task;
    try {
      await task.promise;
    } catch {
      // cancelled during quick page flips
    }
  }, [fitWidth, page, scale, showSidebar]);

  useEffect(() => {
    void renderPage();
  }, [renderPage, numPages]);

  // Generate lightweight thumbnails lazily when sidebar opens (first 24 pages)
  useEffect(() => {
    if (!showSidebar || !pdfDocRef.current) return;
    let cancelled = false;
    const pdf = pdfDocRef.current;
    const buildThumbs = async () => {
      const limit = Math.min(pdf.numPages, 24);
      for (let i = 1; i <= limit; i += 1) {
        if (cancelled) return;
        if (thumbUrls[i]) continue;
        try {
          const p = await pdf.getPage(i);
          const vp = p.getViewport({ scale: 0.22 });
          const c = document.createElement('canvas');
          c.width = Math.floor(vp.width);
          c.height = Math.floor(vp.height);
          const ctx = c.getContext('2d');
          if (!ctx) continue;
          await p.render({ canvasContext: ctx, viewport: vp, canvas: c }).promise;
          const url = c.toDataURL('image/jpeg', 0.65);
          if (!cancelled) {
            setThumbUrls((prev) => ({ ...prev, [i]: url }));
          }
        } catch {
          // ignore thumb failure
        }
      }
    };
    void buildThumbs();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showSidebar, numPages]);

  // Track page turns
  useEffect(() => {
    if (page !== lastPageRef.current) {
      pagesTurnedRef.current += 1;
      lastPageRef.current = page;
    }
  }, [page]);

  // Debounced reading progress save with offline queue fallback (skipped in previewMode)
  useEffect(() => {
    if (previewMode || !numPages || numPages <= 0) return;
    const timer = window.setTimeout(() => {
      const pct = Math.min(100, Math.round((page / numPages) * 100));
      booksClient
        .saveProgress(book.id, {
          currentPage: page,
          totalPages: numPages,
          bookmarks,
          readerTheme: theme,
        })
        .catch(() => {
          void queueOfflineProgress({
            bookId: book.id,
            currentPage: page,
            totalPages: numPages,
            progressPercent: pct,
            bookmarks,
            readerTheme: theme,
            clientUpdatedAt: new Date().toISOString(),
          });
        });
    }, 900);
    return () => window.clearTimeout(timer);
  }, [book.id, bookmarks, numPages, page, previewMode, theme]);

  // Meaningful reading heartbeat every 30s for streak & goals (only when tab visible)
  useEffect(() => {
    if (previewMode || offlineMode || !numPages) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      const turned = pagesTurnedRef.current;
      pagesTurnedRef.current = 0;
      void booksV2Client
        .recordReadingActivity({ bookId: book.id, secondsDelta: 30, pagesDelta: turned })
        .catch(() => undefined);
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [book.id, numPages, offlineMode, previewMode]);

  const handleSaveOffline = async () => {
    if (previewMode) return;
    setSavingOffline(true);
    try {
      const authRes = await booksV2Client.authorizeOffline(book.id, getOrCreateReaderDeviceId());
      if (!authRes.allowed || !authRes.streamUrl) {
        throw new Error('Offline reading is not allowed for this book.');
      }
      const res = await fetchWithRetry(resolveApiUrl(authRes.streamUrl));
      if (!res.ok) {
        const detail = await extractHttpErrorDetail(res, 'Offline Book Download');
        throw new Error(detail.message || 'Could not download book bytes for offline use.');
      }
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (ct.includes('text/html') || ct.includes('application/xhtml')) {
        await safeParseJsonResponse(res, 'Offline Book Download');
      }
      const pdfBytes = await res.arrayBuffer();
      await saveOfflineBook({
        bookId: book.id,
        title: book.title,
        authorName: book.authorName || '',
        coverUrl: book.coverUrl,
        pdfBytes,
        savedAt: new Date().toISOString(),
        expiresAt: authRes.expiresAt || null,
        sizeBytes: pdfBytes.byteLength,
      });
      showToast('Saved for offline reading inside your browser.');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Unable to save offline copy.');
    } finally {
      setSavingOffline(false);
    }
  };

  const handleSaveQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteText.trim()) return;
    setQuoteSaving(true);
    try {
      await booksV2Client.createQuote({
        bookId: book.id,
        bookTitle: book.title,
        authorName: book.authorName || '',
        pageNumber: page,
        quoteText: quoteText.trim(),
        personalNote: quoteNote.trim(),
        themeKey: theme === 'sepia' ? 'parchment' : 'obsidian',
      });
      setQuoteText('');
      setQuoteNote('');
      setQuoteOpen(false);
      showToast('Quote saved to My Favorite Quotes.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sign in to save quotes.');
    } finally {
      setQuoteSaving(false);
    }
  };

  const handleToggleBookmark = () => {
    setBookmarks((prev) =>
      prev.includes(page) ? prev.filter((p) => p !== page) : [...prev, page].sort((a, b) => a - b)
    );
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    const pdf = pdfDocRef.current;
    if (!q || !pdf) return;
    setSearching(true);
    try {
      const hits: number[] = [];
      for (let i = 1; i <= pdf.numPages; i += 1) {
        const p = await pdf.getPage(i);
        const content = await p.getTextContent();
        const text = content.items
          .map((it) => ('str' in it ? it.str : ''))
          .join(' ')
          .toLowerCase();
        if (text.includes(q)) hits.push(i);
      }
      setSearchMatches(hits);
      if (hits.length > 0) setPage(hits[0]);
    } finally {
      setSearching(false);
    }
  };

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement && containerRef.current) {
      await containerRef.current.requestFullscreen?.();
      setFullscreen(true);
    } else if (document.fullscreenElement) {
      await document.exitFullscreen?.();
      setFullscreen(false);
    }
  };

  const themeClasses =
    theme === 'light'
      ? 'bg-stone-100 text-stone-900'
      : theme === 'sepia'
        ? 'bg-[#F3E9D6] text-[#3B2E1E]'
        : 'bg-[#0B0D11] text-stone-100';

  const toolbarClasses =
    theme === 'light'
      ? 'bg-white border-stone-200 text-stone-800'
      : theme === 'sepia'
        ? 'bg-[#EAE0C8] border-[#D3C4A4] text-[#3B2E1E]'
        : 'bg-[#12151C] border-white/10 text-stone-100';

  const progressPct = numPages > 0 ? Math.round((page / numPages) * 100) : 0;

  return (
    <div ref={containerRef} className={`fixed inset-0 z-50 flex flex-col ${themeClasses}`}>
      {/* Top Toolbar */}
      <header className={`flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 border-b ${toolbarClasses}`}>
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reader"
            className="p-2 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowSidebar((v) => !v)}
            aria-label="Toggle thumbnails"
            className="p-2 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer shrink-0"
          >
            <PanelLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-semibold truncate">{book.title}</span>
          {previewMode && (
            <span className="hidden sm:inline-flex items-center gap-1 rounded bg-amber-500/20 text-amber-500 px-2 py-0.5 text-[10px] font-semibold shrink-0">
              Preview ({numPages || '–'} of {previewTotalPages || '–'} pages)
            </span>
          )}
          {offlineMode && (
            <span className="hidden sm:inline-flex items-center gap-1 rounded bg-emerald-500/20 text-emerald-500 px-2 py-0.5 text-[10px] font-semibold shrink-0">
              Offline Copy
            </span>
          )}
        </div>

        {/* Page Controls */}
        <div className="flex items-center gap-1.5 text-xs tabular-nums shrink-0">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="p-1.5 rounded-lg hover:bg-black/10 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <input
            type="number"
            min={1}
            max={Math.max(1, numPages)}
            value={page}
            onChange={(e) => {
              const n = Math.round(Number(e.target.value));
              if (n >= 1 && n <= numPages) setPage(n);
            }}
            className="w-12 text-center rounded border border-current/20 bg-transparent py-1 text-xs"
          />
          <span className="opacity-70">/ {numPages || '–'}</span>
          <button
            type="button"
            disabled={page >= numPages}
            onClick={() => setPage((p) => Math.min(numPages, p + 1))}
            className="p-1.5 rounded-lg hover:bg-black/10 disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Tools */}
        <div className="hidden md:flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setFitWidth(false);
              setScale((s) => Math.max(0.6, Number((s - 0.15).toFixed(2))));
            }}
            className="p-2 rounded-lg hover:bg-black/10 cursor-pointer"
            aria-label="Zoom out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setFitWidth((v) => !v)}
            className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer ${
              fitWidth ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300' : 'hover:bg-black/10'
            }`}
          >
            Fit
          </button>
          <button
            type="button"
            onClick={() => {
              setFitWidth(false);
              setScale((s) => Math.min(2.4, Number((s + 0.15).toFixed(2))));
            }}
            className="p-2 rounded-lg hover:bg-black/10 cursor-pointer"
            aria-label="Zoom in"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleToggleBookmark}
            aria-label="Bookmark page"
            className="p-2 rounded-lg hover:bg-black/10 cursor-pointer"
          >
            <Bookmark className={`w-4 h-4 ${bookmarks.includes(page) ? 'fill-amber-500 text-amber-500' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'sepia' : t === 'sepia' ? 'light' : 'dark'))}
            aria-label="Switch reading theme"
            className="p-2 rounded-lg hover:bg-black/10 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label="Toggle fullscreen"
            className="p-2 rounded-lg hover:bg-black/10 cursor-pointer"
          >
            {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          {!previewMode && (
            <button
              type="button"
              onClick={() => setQuoteOpen(true)}
              aria-label="Save quote"
              title="Save quote from this page"
              className="p-2 rounded-lg hover:bg-black/10 cursor-pointer"
            >
              <Quote className="w-4 h-4" />
            </button>
          )}
          {!previewMode && !offlineMode && book.offlineAllowed !== false && (
            <button
              type="button"
              disabled={savingOffline}
              onClick={() => void handleSaveOffline()}
              aria-label="Save for offline reading"
              title={OFFLINE_SECURITY_DISCLAIMER}
              className="p-2 rounded-lg hover:bg-black/10 cursor-pointer disabled:opacity-50"
            >
              <CloudOff className="w-4 h-4" />
            </button>
          )}
          {!previewMode && book.canDownload && onDownload && (
            <button
              type="button"
              onClick={onDownload}
              aria-label="Download PDF"
              className="p-2 rounded-lg hover:bg-black/10 cursor-pointer"
            >
              <Download className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Progress Hairline */}
      <div className="h-0.5 w-full bg-black/10 dark:bg-white/10">
        <div
          className="h-full bg-amber-600 dark:bg-amber-400 transition-all"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Mobile Reader Controls */}
      <div className={`flex md:hidden items-center gap-1 px-2 py-1.5 overflow-x-auto border-b shrink-0 ${toolbarClasses}`}>
        <button
          type="button"
          onClick={() => {
            setFitWidth(false);
            setScale((s) => Math.max(0.6, Number((s - 0.15).toFixed(2))));
          }}
          className="p-2 rounded-lg hover:bg-black/10 shrink-0 cursor-pointer"
          aria-label="Zoom out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setFitWidth((v) => !v)}
          className={`px-2 py-1 rounded text-[11px] font-medium shrink-0 cursor-pointer ${
            fitWidth ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300' : 'hover:bg-black/10'
          }`}
        >
          Fit
        </button>
        <button
          type="button"
          onClick={() => {
            setFitWidth(false);
            setScale((s) => Math.min(2.4, Number((s + 0.15).toFixed(2))));
          }}
          className="p-2 rounded-lg hover:bg-black/10 shrink-0 cursor-pointer"
          aria-label="Zoom in"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleToggleBookmark}
          aria-label="Bookmark page"
          className="p-2 rounded-lg hover:bg-black/10 shrink-0 cursor-pointer"
        >
          <Bookmark className={`w-4 h-4 ${bookmarks.includes(page) ? 'fill-amber-500 text-amber-500' : ''}`} />
        </button>
        <button
          type="button"
          onClick={() => setTheme((t) => (t === 'dark' ? 'sepia' : t === 'sepia' ? 'light' : 'dark'))}
          aria-label="Switch reading theme"
          className="p-2 rounded-lg hover:bg-black/10 shrink-0 cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
        {!previewMode && (
          <button
            type="button"
            onClick={() => setQuoteOpen(true)}
            aria-label="Save quote"
            className="p-2 rounded-lg hover:bg-black/10 shrink-0 cursor-pointer"
          >
            <Quote className="w-4 h-4" />
          </button>
        )}
        {!previewMode && !offlineMode && book.offlineAllowed !== false && (
          <button
            type="button"
            disabled={savingOffline}
            onClick={() => void handleSaveOffline()}
            aria-label="Save for offline reading"
            className="p-2 rounded-lg hover:bg-black/10 shrink-0 cursor-pointer disabled:opacity-50"
          >
            <CloudOff className="w-4 h-4" />
          </button>
        )}
        {!previewMode && book.canDownload && onDownload && (
          <button
            type="button"
            onClick={onDownload}
            aria-label="Download PDF"
            className="p-2 rounded-lg hover:bg-black/10 shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Body */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {showSidebar && (
          <aside className={`w-56 shrink-0 border-r p-3 overflow-y-auto space-y-4 ${toolbarClasses}`}>
            <form onSubmit={(e) => void handleSearch(e)} className="space-y-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 opacity-60 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search PDF..."
                  className="w-full rounded-lg border border-current/20 bg-transparent pl-8 pr-2 py-1.5 text-xs focus:outline-none"
                />
              </div>
              {searching && <p className="text-[11px] opacity-70">Searching pages...</p>}
              {searchMatches.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {searchMatches.slice(0, 12).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPage(m)}
                      className="px-2 py-0.5 rounded bg-amber-500/20 text-[11px] tabular-nums cursor-pointer"
                    >
                      p.{m}
                    </button>
                  ))}
                </div>
              )}
            </form>

            {bookmarks.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold opacity-70">Bookmarks</p>
                <div className="flex flex-wrap gap-1">
                  {bookmarks.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setPage(b)}
                      className="px-2 py-0.5 rounded border border-current/20 text-[11px] tabular-nums cursor-pointer"
                    >
                      p.{b}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-[11px] font-semibold opacity-70">Pages</p>
              <div className="grid grid-cols-2 gap-2">
                {Array.from({ length: Math.min(numPages, 24) }).map((_, idx) => {
                  const pNum = idx + 1;
                  return (
                    <button
                      key={pNum}
                      type="button"
                      onClick={() => setPage(pNum)}
                      className={`rounded border p-1 text-center cursor-pointer ${
                        page === pNum ? 'border-amber-500' : 'border-current/15'
                      }`}
                    >
                      {thumbUrls[pNum] ? (
                        <img src={thumbUrls[pNum]} alt={`Page ${pNum}`} className="w-full rounded-sm" />
                      ) : (
                        <div className="aspect-[3/4] bg-black/10 rounded-sm flex items-center justify-center text-[10px] opacity-60">
                          {pNum}
                        </div>
                      )}
                      <span className="text-[10px] opacity-75 tabular-nums">{pNum}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        )}

        <main className="flex-1 overflow-auto flex flex-col items-center p-4 sm:p-6">
          {loading ? (
            <div className="my-auto text-sm opacity-75 animate-pulse">Loading secure PDF document...</div>
          ) : error ? (
            <div className="my-auto max-w-md rounded-2xl border border-current/15 bg-black/15 p-6 text-center space-y-4">
              <div className="mx-auto w-11 h-11 rounded-full bg-amber-500/15 text-amber-500 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-sm font-semibold">
                  {fileMissing ? 'Book PDF Unavailable' : 'Unable to Open PDF'}
                </h3>
                <p className="text-xs opacity-80 leading-relaxed">{error}</p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setReloadNonce((n) => n + 1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-xs cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {fileMissing ? 'Retry' : 'Refresh Link & Retry'}
                </button>
                {!fileMissing && book.canDownload && onDownload && (
                  <button
                    type="button"
                    onClick={onDownload}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-current/25 hover:bg-white/10 font-semibold text-xs cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download File Instead
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="relative shadow-2xl rounded-sm overflow-hidden">
              <canvas ref={canvasRef} className={theme === 'dark' ? 'brightness-[0.94] contrast-[1.03]' : ''} />
              {watermark && (
                <div className="pointer-events-none select-none absolute bottom-2 right-3 text-[10px] opacity-35 text-stone-700 bg-white/70 px-2 py-0.5 rounded">
                  Licensed to {watermark.buyerName} · Ref {watermark.reference} · {watermark.date}
                </div>
              )}
            </div>
          )}

          {previewMode && !loading && !error && numPages > 0 && page >= numPages && (
            <div className="mt-6 max-w-lg w-full rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5 text-center space-y-3">
              <div className="flex items-center justify-center gap-2 text-amber-500 font-semibold text-sm">
                <Lock className="w-4 h-4" />
                <span>End of Free Preview ({numPages} of {previewTotalPages || '?'} pages shown)</span>
              </div>
              <p className="text-xs opacity-80 leading-relaxed">
                Purchase this edition to unlock the complete book in your private digital library. Only the preview pages above were sent to your browser.
              </p>
              {onBuyFromPreview && (
                <button
                  type="button"
                  onClick={() => onBuyFromPreview(book)}
                  className="px-5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#14110A] font-semibold text-xs cursor-pointer"
                >
                  Buy Full Edition
                </button>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Save Quote Modal */}
      {quoteOpen && (
        <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleSaveQuote(e)}
            className="w-full max-w-md rounded-2xl border border-white/15 bg-[#12151C] text-stone-100 p-5 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Save Quote · Page {page}</h3>
              <button type="button" onClick={() => setQuoteOpen(false)} className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={4}
              required
              placeholder="Paste or type your favorite passage from this page..."
              value={quoteText}
              onChange={(e) => setQuoteText(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-black/40 p-3 text-sm text-white focus:outline-none focus:border-amber-400"
            />
            <input
              placeholder="Personal note (optional)"
              value={quoteNote}
              onChange={(e) => setQuoteNote(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setQuoteOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-white/15 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={quoteSaving}
                className="px-4 py-1.5 rounded-lg bg-amber-400 text-[#14110A] font-semibold text-xs cursor-pointer disabled:opacity-50"
              >
                {quoteSaving ? 'Saving...' : 'Save Quote'}
              </button>
            </div>
          </form>
        </div>
      )}

      {readerToast && (
        <div className="fixed bottom-5 right-5 z-[60] rounded-lg bg-amber-400 text-[#14110A] px-4 py-2 text-xs font-semibold shadow-xl">
          {readerToast}
        </div>
      )}
    </div>
  );
};
