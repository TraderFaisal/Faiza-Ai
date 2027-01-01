import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CreditCard,
  Download,
  FilePlus2,
  FolderTree,
  History,
  LayoutDashboard,
  Pencil,
  Receipt,
  RefreshCw,
  Settings,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { AdminBooksV2Panel } from './AdminBooksV2Panel.tsx';
import { AdminPaymentsTab } from '../../../components/Admin/AdminOpsTabs.tsx';
import { booksClient } from '../../../services/booksClient.ts';
import { isSessionRefreshRecommendedError } from '../../../utils/safeJson.ts';
import type {
  BookAccessPolicy,
  BookAdminUserSummary,
  BookAnalyticsOverview,
  BookAuditLogEntry,
  BookAuthorItem,
  BookCategoryItem,
  BookCouponItem,
  BookItem,
  BookOrderRecord,
  BookPublisherItem,
  BookStatus,
  BookStoreSettings,
} from '../../../types/books.ts';
import {
  BOOKS_BTN_PRIMARY,
  BOOKS_BTN_SECONDARY,
  BOOKS_INPUT,
  BOOKS_SURFACE,
  formatBdt,
} from './booksUi.tsx';

type AdminTab =
  | 'dashboard'
  | 'books'
  | 'upload'
  | 'categories'
  | 'authors'
  | 'orders'
  | 'payments'
  | 'coupons'
  | 'users'
  | 'v2_ops'
  | 'settings'
  | 'logs';

export const AdminBooksDashboard: React.FC<{ onStoreChanged: () => void }> = ({ onStoreChanged }) => {
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [analytics, setAnalytics] = useState<BookAnalyticsOverview | null>(null);
  const [bookList, setBookList] = useState<BookItem[]>([]);
  const [categories, setCategories] = useState<BookCategoryItem[]>([]);
  const [authors, setAuthors] = useState<BookAuthorItem[]>([]);
  const [publishers, setPublishers] = useState<BookPublisherItem[]>([]);
  const [orders, setOrders] = useState<BookOrderRecord[]>([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [payments, setPayments] = useState<
    Array<{
      id: string;
      orderRef: string;
      userEmail: string;
      gateway: string;
      mode: string;
      amountBdt: number;
      transactionId: string | null;
      status: string;
      verifiedOnServer: boolean;
      createdAt: string;
    }>
  >([]);
  const [coupons, setCoupons] = useState<BookCouponItem[]>([]);
  const [usersList, setUsersList] = useState<BookAdminUserSummary[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [settings, setSettings] = useState<BookStoreSettings>({
    storeName: 'FAIZA BOOKS',
    tagline: 'Curated Digital Bookstore for Bangladesh',
    supportEmail: '',
    supportPhone: '',
    watermarkEnabled: true,
    allowGuestPreview: true,
  });
  const [auditLogs, setAuditLogs] = useState<BookAuditLogEntry[]>([]);

  // Book upload / edit form state
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [bookForm, setBookForm] = useState({
    title: '',
    subtitle: '',
    description: '',
    categoryId: '',
    authorName: '',
    publisherName: '',
    language: 'Bangla',
    pageCount: 0,
    isbn: '',
    tags: '',
    isFree: false,
    originalPriceBdt: 500,
    sellingPriceBdt: 250,
    salePriceBdt: '',
    accessPolicy: 'read_and_download' as BookAccessPolicy,
    accessDurationDays: '',
    status: 'published' as BookStatus,
    isFeatured: false,
    isBestseller: false,
    isTrending: false,
    isEditorsChoice: false,
    previewEnabled: true,
    previewPageLimit: '',
    offlineAllowed: true,
    membershipIncluded: false,
    giftEnabled: true,
    scheduledPublishAt: '',
  });
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [uploadPct, setUploadPct] = useState(0);
  const [savingBook, setSavingBook] = useState(false);
  const [reuploadingId, setReuploadingId] = useState<string | null>(null);

  // Small form helpers
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newAuthorName, setNewAuthorName] = useState('');
  const [newPubName, setNewPubName] = useState('');
  const [newCoupon, setNewCoupon] = useState({ code: '', discountType: 'percent' as 'percent' | 'fixed', discountValue: 15, minOrderBdt: 0 });
  const [grantBookId, setGrantBookId] = useState('');

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  const loadTabData = async (target: AdminTab) => {
    setError(null);
    try {
      if (target === 'dashboard') {
        const res = await booksClient.adminGetAnalytics();
        setAnalytics(res.overview);
      } else if (target === 'books' || target === 'upload') {
        const [bRes, cRes, aRes, pRes] = await Promise.all([
          booksClient.adminListBooks(),
          booksClient.adminGetCategories(),
          booksClient.adminGetAuthors(),
          booksClient.adminGetPublishers(),
        ]);
        setBookList(bRes.books);
        setCategories(cRes.categories);
        setAuthors(aRes.authors);
        setPublishers(pRes.publishers);
        if (!grantBookId && bRes.books[0]) setGrantBookId(bRes.books[0].id);
      } else if (target === 'categories') {
        setCategories((await booksClient.adminGetCategories()).categories);
      } else if (target === 'authors') {
        const [a, p] = await Promise.all([booksClient.adminGetAuthors(), booksClient.adminGetPublishers()]);
        setAuthors(a.authors);
        setPublishers(p.publishers);
      } else if (target === 'orders') {
        setOrders((await booksClient.adminGetOrders(orderStatusFilter)).orders);
      } else if (target === 'payments') {
        const p = await booksClient.adminGetPayments();
        setPayments(p.payments);
      } else if (target === 'coupons') {
        setCoupons((await booksClient.adminGetCoupons()).coupons);
      } else if (target === 'users') {
        const [u, b] = await Promise.all([booksClient.adminGetUsers(userSearch), booksClient.adminListBooks()]);
        setUsersList(u.users);
        setBookList(b.books);
        if (!grantBookId && b.books[0]) setGrantBookId(b.books[0].id);
      } else if (target === 'v2_ops') {
        const bRes = await booksClient.adminListBooks();
        setBookList(bRes.books);
      } else if (target === 'settings') {
        const res = await booksClient.adminGetSettings();
        if (res.settings) setSettings(res.settings);
      } else if (target === 'logs') {
        setAuditLogs((await booksClient.adminGetAuditLogs()).logs);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin data.');
    }
  };

  useEffect(() => {
    void loadTabData(tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, orderStatusFilter]);

  const handleSaveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBook(true);
    setError(null);
    setUploadPct(0);
    try {
      const payload = {
        ...bookForm,
        originalPriceBdt: Number(bookForm.originalPriceBdt) || 0,
        sellingPriceBdt: bookForm.isFree ? 0 : Number(bookForm.sellingPriceBdt) || 0,
        salePriceBdt: bookForm.salePriceBdt ? Number(bookForm.salePriceBdt) : null,
        pageCount: Number(bookForm.pageCount) || 0,
        accessDurationDays: bookForm.accessDurationDays ? Number(bookForm.accessDurationDays) : null,
        previewPageLimit: bookForm.previewPageLimit === '' ? null : Number(bookForm.previewPageLimit),
        scheduledPublishAt: bookForm.scheduledPublishAt ? new Date(bookForm.scheduledPublishAt).toISOString() : null,
      };
      const res = editingBookId
        ? await booksClient.adminUpdateBook(editingBookId, payload)
        : await booksClient.adminCreateBook(payload);
      const bookId = res.book.id;

      if (coverFile) {
        await booksClient.adminUploadCover(bookId, coverFile, (pct) => setUploadPct(Math.round(pct * 0.3)));
      }
      if (pdfFile) {
        await booksClient.adminUploadFile(bookId, pdfFile, (pct) => setUploadPct(30 + Math.round(pct * 0.7)));
      }

      setEditingBookId(null);
      setPdfFile(null);
      setCoverFile(null);
      setBookForm({
        title: '',
        subtitle: '',
        description: '',
        categoryId: '',
        authorName: '',
        publisherName: '',
        language: 'Bangla',
        pageCount: 0,
        isbn: '',
        tags: '',
        isFree: false,
        originalPriceBdt: 500,
        sellingPriceBdt: 250,
        salePriceBdt: '',
        accessPolicy: 'read_and_download',
        accessDurationDays: '',
        status: 'published',
        isFeatured: false,
        isBestseller: false,
        isTrending: false,
        isEditorsChoice: false,
        previewEnabled: true,
        previewPageLimit: '',
        offlineAllowed: true,
        membershipIncluded: false,
        giftEnabled: true,
        scheduledPublishAt: '',
      });
      flash('Book saved successfully.');
      onStoreChanged();
      setTab('books');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save book.');
    } finally {
      setSavingBook(false);
      setUploadPct(0);
    }
  };

  const handleEditBook = (b: BookItem) => {
    setEditingBookId(b.id);
    setBookForm({
      title: b.title,
      subtitle: b.subtitle,
      description: b.description,
      categoryId: b.categoryId || '',
      authorName: b.authorName || '',
      publisherName: b.publisherName || '',
      language: b.language,
      pageCount: b.pageCount,
      isbn: b.isbn || '',
      tags: b.tags.join(', '),
      isFree: b.isFree,
      originalPriceBdt: b.originalPriceBdt,
      sellingPriceBdt: b.sellingPriceBdt,
      salePriceBdt: b.salePriceBdt !== null ? String(b.salePriceBdt) : '',
      accessPolicy: b.accessPolicy,
      accessDurationDays: b.accessDurationDays ? String(b.accessDurationDays) : '',
      status: b.status,
      isFeatured: b.isFeatured,
      isBestseller: b.isBestseller,
      isTrending: b.isTrending,
      isEditorsChoice: b.isEditorsChoice,
      previewEnabled: b.previewEnabled !== false,
      previewPageLimit: typeof b.previewPageLimit === 'number' ? String(b.previewPageLimit) : '',
      offlineAllowed: b.offlineAllowed !== false,
      membershipIncluded: Boolean(b.membershipIncluded),
      giftEnabled: b.giftEnabled !== false,
      scheduledPublishAt: b.scheduledPublishAt ? b.scheduledPublishAt.slice(0, 16) : '',
    });
    setTab('upload');
  };

  const handleExportCsv = async () => {
    try {
      const blob = await booksClient.adminExportOrdersCsv();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'faiza-books-orders.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV export failed.');
    }
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'books', label: 'Book Management', icon: BookOpen },
    { id: 'upload', label: editingBookId ? 'Edit Book' : 'Upload New Book', icon: FilePlus2 },
    { id: 'categories', label: 'Categories', icon: FolderTree },
    { id: 'authors', label: 'Authors & Publishers', icon: Users },
    { id: 'orders', label: 'Orders', icon: Receipt },
    { id: 'payments', label: 'Payments & Gateways', icon: CreditCard },
    { id: 'coupons', label: 'Coupons', icon: Tag },
    { id: 'users', label: 'Users & Access', icon: Users },
    { id: 'v2_ops', label: 'V2 Studio & Ops', icon: Sparkles },
    { id: 'settings', label: 'Store Settings', icon: Settings },
    { id: 'logs', label: 'Audit Logs', icon: History },
  ];

  const maxDaily = Math.max(
    1,
    ...(analytics?.dailySeries.map((d) => d.revenueBdt) || [1])
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-10">
      {/* Admin Sidebar */}
      <aside className={`${BOOKS_SURFACE} p-3 lg:col-span-3 h-fit space-y-1`}>
        <p className="px-3 py-2 text-xs font-semibold text-stone-500 dark:text-stone-400">
          Admin Console · /admin/books
        </p>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id !== 'upload') setEditingBookId(null);
                setTab(item.id);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-stone-900 text-white dark:bg-amber-400 dark:text-[#14110A]'
                  : 'text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/5'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </aside>

      {/* Main Content */}
      <section className="lg:col-span-9 space-y-5 min-w-0">
        {error && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-800 dark:text-rose-200 flex flex-wrap items-center justify-between gap-3">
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
                onClick={() => void loadTabData(tab)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-rose-500/40 hover:bg-rose-500/15 text-xs font-medium cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            </div>
          </div>
        )}
        {notice && (
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200">
            {notice}
          </div>
        )}

        {/* 1. DASHBOARD */}
        {tab === 'dashboard' && analytics && (
          <div className="space-y-5">
            <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-[#F6F2EA]">
              Store Overview
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 tabular-nums">
              {[
                { label: 'Total Books', value: analytics.totalBooks, sub: `${analytics.freeBooks} free · ${analytics.premiumBooks} paid` },
                { label: 'Total Revenue', value: formatBdt(analytics.totalRevenueBdt), sub: `Today ${formatBdt(analytics.todaySalesBdt)}` },
                { label: 'Monthly Sales', value: formatBdt(analytics.monthlySalesBdt), sub: `${analytics.successfulPayments} paid orders` },
                { label: 'Pending / Failed', value: `${analytics.pendingPayments} / ${analytics.failedPayments}`, sub: `${analytics.totalUsers} users total` },
              ].map((kpi) => (
                <div key={kpi.label} className={`${BOOKS_SURFACE} p-4`}>
                  <p className="text-xs text-stone-500 dark:text-stone-400">{kpi.label}</p>
                  <p className="text-2xl font-semibold text-stone-900 dark:text-[#F6F2EA] mt-1">{kpi.value}</p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">{kpi.sub}</p>
                </div>
              ))}
            </div>

            {/* 14-day Revenue SVG Bar Chart */}
            <div className={`${BOOKS_SURFACE} p-5 space-y-3`}>
              <h3 className="text-sm font-semibold text-stone-900 dark:text-[#F6F2EA] flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                Sales Revenue (Last 14 Days)
              </h3>
              {analytics.dailySeries.length === 0 ? (
                <p className="text-xs text-stone-500 py-8 text-center">
                  No paid orders recorded in the last 14 days yet. Real revenue appears here automatically once verified sales occur.
                </p>
              ) : (
                <div className="flex items-end gap-2 h-40 pt-4">
                  {analytics.dailySeries.map((d) => {
                    const pct = Math.max(6, Math.round((d.revenueBdt / maxDaily) * 100));
                    return (
                      <div key={d.date} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
                        <span className="text-[10px] text-stone-500 tabular-nums truncate">
                          {formatBdt(d.revenueBdt)}
                        </span>
                        <div className="w-full max-w-[36px] bg-stone-100 dark:bg-white/5 rounded-t h-24 flex items-end overflow-hidden">
                          <div
                            className="w-full bg-amber-600 dark:bg-amber-400 rounded-t"
                            style={{ height: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[10px] text-stone-400 tabular-nums">{d.date.slice(5)}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className={`${BOOKS_SURFACE} p-4 space-y-2`}>
                <h3 className="text-sm font-semibold text-stone-900 dark:text-[#F6F2EA]">Top Selling Books</h3>
                {analytics.topBooks.length === 0 ? (
                  <p className="text-xs text-stone-500 py-4">No books uploaded yet.</p>
                ) : (
                  analytics.topBooks.map((b) => (
                    <div key={b.bookId} className="flex justify-between text-xs py-1.5 border-b border-stone-200/60 dark:border-white/10 last:border-0">
                      <span className="truncate pr-2 text-stone-800 dark:text-stone-200">{b.title}</span>
                      <span className="tabular-nums text-stone-500 shrink-0">
                        {b.salesCount} sold · {formatBdt(b.revenueBdt)}
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className={`${BOOKS_SURFACE} p-4 space-y-2`}>
                <h3 className="text-sm font-semibold text-stone-900 dark:text-[#F6F2EA]">Recent Orders</h3>
                {analytics.recentOrders.length === 0 ? (
                  <p className="text-xs text-stone-500 py-4">No orders yet.</p>
                ) : (
                  analytics.recentOrders.slice(0, 6).map((o) => (
                    <div key={o.id} className="flex justify-between text-xs py-1.5 border-b border-stone-200/60 dark:border-white/10 last:border-0">
                      <span className="truncate pr-2 text-stone-800 dark:text-stone-200">
                        {o.orderRef} · {o.userEmail || 'Reader'}
                      </span>
                      <span className="tabular-nums shrink-0 font-medium">
                        {formatBdt(o.totalBdt)} ({o.paymentStatus})
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* 2. BOOK MANAGEMENT */}
        {tab === 'books' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-[#F6F2EA]">
                Book Management ({bookList.length})
              </h2>
              <button
                type="button"
                onClick={() => {
                  setEditingBookId(null);
                  setTab('upload');
                }}
                className={BOOKS_BTN_PRIMARY + ' text-xs'}
              >
                <FilePlus2 className="w-4 h-4" />
                Add Book
              </button>
            </div>
            <div className={`${BOOKS_SURFACE} overflow-x-auto`}>
              <table className="w-full text-xs text-left">
                <thead className="border-b border-stone-200 dark:border-white/10 text-stone-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Title</th>
                    <th className="px-4 py-3 font-medium">Price</th>
                    <th className="px-4 py-3 font-medium">File</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Sales</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200/60 dark:divide-white/10">
                  {bookList.map((b) => (
                    <tr key={b.id}>
                      <td className="px-4 py-3 font-medium text-stone-900 dark:text-[#F6F2EA]">
                        {b.title}
                        <span className="block text-[11px] font-normal text-stone-500">{b.categoryName || 'Uncategorized'}</span>
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {b.effectivePrice.isFree ? 'Free' : formatBdt(b.effectivePrice.effectivePriceBdt)}
                      </td>
                      <td className="px-4 py-3">
                        {b.hasFile ? (
                          b.fileAvailable === false ? (
                            <div className="flex flex-col items-start gap-1.5">
                              <span
                                className="inline-flex items-center gap-1 rounded bg-rose-500/15 text-rose-600 dark:text-rose-300 px-2 py-0.5 text-[11px] font-medium"
                                title={b.fileOriginalName ? `Missing file: ${b.fileOriginalName}` : 'File missing on server storage'}
                              >
                                <AlertTriangle className="w-3 h-3" />
                                Missing on Server
                              </span>
                              <label className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 px-2 py-0.5 text-[11px] font-medium cursor-pointer">
                                <Upload className="w-3 h-3" />
                                {reuploadingId === b.id ? 'Uploading...' : 'Re-upload PDF'}
                                <input
                                  type="file"
                                  accept=".pdf,.epub,application/pdf,application/epub+zip"
                                  className="hidden"
                                  disabled={reuploadingId === b.id}
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    e.target.value = '';
                                    if (!file) return;
                                    setReuploadingId(b.id);
                                    setError(null);
                                    try {
                                      await booksClient.adminUploadFile(b.id, file);
                                      flash(`Re-uploaded "${file.name}" for ${b.title}. Existing purchases are preserved.`);
                                      await loadTabData('books');
                                      onStoreChanged();
                                    } catch (err) {
                                      setError(err instanceof Error ? err.message : 'PDF re-upload failed.');
                                    } finally {
                                      setReuploadingId(null);
                                    }
                                  }}
                                />
                              </label>
                            </div>
                          ) : (
                            <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                              {b.fileFormat?.toUpperCase()} ready
                            </span>
                          )
                        ) : (
                          <span className="text-stone-400">No file</span>
                        )}
                      </td>
                      <td className="px-4 py-3 capitalize">{b.status}</td>
                      <td className="px-4 py-3 tabular-nums">{b.salesCount}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleEditBook(b)}
                          className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-white/10 cursor-pointer"
                          aria-label="Edit book"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await booksClient.adminDeleteBook(b.id);
                              flash('Book deleted.');
                              await loadTabData('books');
                              onStoreChanged();
                            } catch (err) {
                              setError(err instanceof Error ? err.message : 'Delete failed.');
                            }
                          }}
                          className="p-1.5 rounded hover:bg-rose-500/10 text-rose-500 cursor-pointer"
                          aria-label="Delete book"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3. UPLOAD / EDIT BOOK */}
        {tab === 'upload' && (
          <form onSubmit={(e) => void handleSaveBook(e)} className={`${BOOKS_SURFACE} p-6 space-y-4`}>
            <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-[#F6F2EA]">
              {editingBookId ? 'Edit Book & Replace Files' : 'Upload New Book'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <input
                className={BOOKS_INPUT}
                placeholder="Book Title *"
                required
                value={bookForm.title}
                onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })}
              />
              <input
                className={BOOKS_INPUT}
                placeholder="Subtitle"
                value={bookForm.subtitle}
                onChange={(e) => setBookForm({ ...bookForm, subtitle: e.target.value })}
              />
              <select
                className={BOOKS_INPUT}
                value={bookForm.categoryId}
                onChange={(e) => setBookForm({ ...bookForm, categoryId: e.target.value })}
              >
                <option value="">Select Category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <input
                className={BOOKS_INPUT}
                placeholder="Author Name"
                value={bookForm.authorName}
                onChange={(e) => setBookForm({ ...bookForm, authorName: e.target.value })}
              />
              <input
                className={BOOKS_INPUT}
                placeholder="Publisher Name"
                value={bookForm.publisherName}
                onChange={(e) => setBookForm({ ...bookForm, publisherName: e.target.value })}
              />
              <input
                className={BOOKS_INPUT}
                placeholder="Language (Bangla / English)"
                value={bookForm.language}
                onChange={(e) => setBookForm({ ...bookForm, language: e.target.value })}
              />
              <input
                type="number"
                className={BOOKS_INPUT}
                placeholder="Original Price (BDT)"
                value={bookForm.originalPriceBdt}
                onChange={(e) => setBookForm({ ...bookForm, originalPriceBdt: Number(e.target.value) })}
              />
              <input
                type="number"
                disabled={bookForm.isFree}
                className={BOOKS_INPUT}
                placeholder="Selling Price (BDT)"
                value={bookForm.sellingPriceBdt}
                onChange={(e) => setBookForm({ ...bookForm, sellingPriceBdt: Number(e.target.value) })}
              />
              <input
                type="number"
                disabled={bookForm.isFree}
                className={BOOKS_INPUT}
                placeholder="Special Sale Price (optional)"
                value={bookForm.salePriceBdt}
                onChange={(e) => setBookForm({ ...bookForm, salePriceBdt: e.target.value })}
              />
              <select
                className={BOOKS_INPUT}
                value={bookForm.accessPolicy}
                onChange={(e) => setBookForm({ ...bookForm, accessPolicy: e.target.value as BookAccessPolicy })}
              >
                <option value="read_and_download">Reading & Download</option>
                <option value="online_only">Online Reading Only</option>
                <option value="download_only">Download Only</option>
                <option value="free_reading">Free Reading</option>
                <option value="free_download">Free Reading & Download</option>
                <option value="premium_reading">Premium Reading Only</option>
                <option value="premium_download">Premium Reading & Download</option>
              </select>
              <select
                className={BOOKS_INPUT}
                value={bookForm.status}
                onChange={(e) => setBookForm({ ...bookForm, status: e.target.value as BookStatus })}
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="unpublished">Unpublished</option>
                <option value="scheduled">Scheduled</option>
                <option value="archived">Archived</option>
              </select>
              <input
                type="number"
                className={BOOKS_INPUT}
                placeholder="Total Pages"
                value={bookForm.pageCount || ''}
                onChange={(e) => setBookForm({ ...bookForm, pageCount: Number(e.target.value) || 0 })}
              />
            </div>

            <textarea
              rows={4}
              className={BOOKS_INPUT}
              placeholder="Book description..."
              value={bookForm.description}
              onChange={(e) => setBookForm({ ...bookForm, description: e.target.value })}
            />

            <div className="flex flex-wrap gap-4 text-xs">
              {[
                { key: 'isFree', label: 'Free Book' },
                { key: 'isFeatured', label: 'Featured' },
                { key: 'isBestseller', label: 'Bestseller' },
                { key: 'isTrending', label: 'Trending' },
                { key: 'isEditorsChoice', label: "Editor's Choice" },
                { key: 'previewEnabled', label: 'Allow Preview' },
                { key: 'offlineAllowed', label: 'Allow Offline' },
                { key: 'membershipIncluded', label: 'Include in Book Pass' },
                { key: 'giftEnabled', label: 'Allow Gifting' },
              ].map((flag) => (
                <label key={flag.key} className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(bookForm[flag.key as keyof typeof bookForm])}
                    onChange={(e) => setBookForm({ ...bookForm, [flag.key]: e.target.checked })}
                    className="accent-amber-500 w-4 h-4"
                  />
                  <span>{flag.label}</span>
                </label>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="space-y-1 text-xs block">
                <span className="text-stone-600 dark:text-stone-400">Preview Page Limit Override (blank = global default 2)</span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  placeholder="Default (2)"
                  className={BOOKS_INPUT}
                  value={bookForm.previewPageLimit}
                  onChange={(e) => setBookForm({ ...bookForm, previewPageLimit: e.target.value })}
                />
              </label>
              <label className="space-y-1 text-xs block">
                <span className="text-stone-600 dark:text-stone-400">Scheduled Publish Time (optional)</span>
                <input
                  type="datetime-local"
                  className={BOOKS_INPUT}
                  value={bookForm.scheduledPublishAt}
                  onChange={(e) => setBookForm({ ...bookForm, scheduledPublishAt: e.target.value })}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-stone-200 dark:border-white/10">
              <label className="space-y-1.5 text-xs block">
                <span className="font-medium text-stone-700 dark:text-stone-300">Cover Image (JPG/PNG/WebP)</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                  className={BOOKS_INPUT}
                />
              </label>
              <label className="space-y-1.5 text-xs block">
                <span className="font-medium text-stone-700 dark:text-stone-300">Private Book File (PDF / EPUB, max 80 MB)</span>
                <input
                  type="file"
                  accept="application/pdf,.pdf,.epub"
                  onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                  className={BOOKS_INPUT}
                />
              </label>
            </div>

            {savingBook && uploadPct > 0 && (
              <div className="space-y-1">
                <div className="h-2 rounded-full bg-stone-200 dark:bg-white/10 overflow-hidden">
                  <div className="h-full bg-amber-600 dark:bg-amber-400 transition-all" style={{ width: `${uploadPct}%` }} />
                </div>
                <p className="text-[11px] text-stone-500 tabular-nums">Uploading {uploadPct}%...</p>
              </div>
            )}

            <button type="submit" disabled={savingBook} className={BOOKS_BTN_PRIMARY}>
              <Upload className="w-4 h-4" />
              {savingBook ? 'Saving...' : editingBookId ? 'Update Book' : 'Create & Upload Book'}
            </button>
          </form>
        )}

        {/* 4. CATEGORIES */}
        {tab === 'categories' && (
          <div className="space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-[#F6F2EA]">Categories</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newCatName.trim()) return;
                try {
                  await booksClient.adminCreateCategory({ name: newCatName.trim(), description: newCatDesc.trim() });
                  setNewCatName('');
                  setNewCatDesc('');
                  await loadTabData('categories');
                  onStoreChanged();
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Failed to create category.');
                }
              }}
              className="flex flex-wrap gap-2"
            >
              <input className={`${BOOKS_INPUT} max-w-xs`} placeholder="Category name" value={newCatName} onChange={(e) => setNewCatName(e.target.value)} />
              <input className={`${BOOKS_INPUT} flex-1 min-w-[180px]`} placeholder="Short description" value={newCatDesc} onChange={(e) => setNewCatDesc(e.target.value)} />
              <button type="submit" className={BOOKS_BTN_PRIMARY}>Add Category</button>
            </form>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {categories.map((c) => (
                <div key={c.id} className={`${BOOKS_SURFACE} p-3.5 flex items-center justify-between gap-2`}>
                  <div>
                    <p className="text-sm font-medium text-stone-900 dark:text-[#F6F2EA]">{c.name}</p>
                    <p className="text-xs text-stone-500">{c.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await booksClient.adminDeleteCategory(c.id);
                        await loadTabData('categories');
                        onStoreChanged();
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Failed to delete category.');
                      }
                    }}
                    className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 5. AUTHORS & PUBLISHERS */}
        {tab === 'authors' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className={`${BOOKS_SURFACE} p-4 space-y-3`}>
              <h3 className="font-semibold text-sm">Authors ({authors.length})</h3>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newAuthorName.trim()) return;
                  try {
                    await booksClient.adminCreateAuthor({ name: newAuthorName.trim() });
                    setNewAuthorName('');
                    await loadTabData('authors');
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Failed to create author.');
                  }
                }}
                className="flex gap-2"
              >
                <input className={BOOKS_INPUT} placeholder="New author" value={newAuthorName} onChange={(e) => setNewAuthorName(e.target.value)} />
                <button type="submit" className={BOOKS_BTN_SECONDARY}>Add</button>
              </form>
              {authors.map((a) => (
                <div key={a.id} className="flex justify-between text-xs py-1.5 border-b border-stone-200/60 dark:border-white/10">
                  <span>{a.name}</span>
                  <button type="button" onClick={async () => { try { await booksClient.adminDeleteAuthor(a.id); await loadTabData('authors'); } catch (err) { setError(err instanceof Error ? err.message : 'Failed to delete author.'); } }} className="text-rose-500 cursor-pointer">Delete</button>
                </div>
              ))}
            </div>

            <div className={`${BOOKS_SURFACE} p-4 space-y-3`}>
              <h3 className="font-semibold text-sm">Publishers ({publishers.length})</h3>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newPubName.trim()) return;
                  try {
                    await booksClient.adminCreatePublisher({ name: newPubName.trim() });
                    setNewPubName('');
                    await loadTabData('authors');
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Failed to create publisher.');
                  }
                }}
                className="flex gap-2"
              >
                <input className={BOOKS_INPUT} placeholder="New publisher" value={newPubName} onChange={(e) => setNewPubName(e.target.value)} />
                <button type="submit" className={BOOKS_BTN_SECONDARY}>Add</button>
              </form>
              {publishers.map((p) => (
                <div key={p.id} className="flex justify-between text-xs py-1.5 border-b border-stone-200/60 dark:border-white/10">
                  <span>{p.name}</span>
                  <button type="button" onClick={async () => { try { await booksClient.adminDeletePublisher(p.id); await loadTabData('authors'); } catch (err) { setError(err instanceof Error ? err.message : 'Failed to delete publisher.'); } }} className="text-rose-500 cursor-pointer">Delete</button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 6. ORDERS */}
        {tab === 'orders' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-[#F6F2EA]">Orders</h2>
              <div className="flex gap-2">
                <select className={`${BOOKS_INPUT} py-1.5 text-xs w-auto`} value={orderStatusFilter} onChange={(e) => setOrderStatusFilter(e.target.value)}>
                  <option value="all">All Status</option>
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                  <option value="failed">Failed</option>
                  <option value="refunded">Refunded</option>
                </select>
                <button type="button" onClick={() => void handleExportCsv()} className={BOOKS_BTN_SECONDARY + ' text-xs'}>
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
              </div>
            </div>
            <div className="space-y-3">
              {orders.length === 0 ? (
                <p className="text-xs text-stone-500 py-8 text-center">No orders found for this filter.</p>
              ) : (
                orders.map((o) => (
                  <div key={o.id} className={`${BOOKS_SURFACE} p-4 flex flex-wrap items-center justify-between gap-3`}>
                    <div className="space-y-1 text-xs">
                      <p className="font-semibold text-sm text-stone-900 dark:text-[#F6F2EA]">
                        {o.orderRef} · {formatBdt(o.totalBdt)} ({o.paymentStatus.toUpperCase()})
                      </p>
                      <p className="text-stone-500">
                        {o.userEmail} · {o.paymentMethod} {o.transactionId ? `· TrxID: ${o.transactionId}` : ''} {o.senderNumber ? `· From ${o.senderNumber}` : ''}
                      </p>
                      <p className="text-stone-600 dark:text-stone-300">{o.items.map((i) => i.titleSnapshot).join(', ')}</p>
                    </div>
                    <div className="flex gap-2">
                      {(o.paymentStatus === 'pending' || o.paymentStatus === 'processing') && (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await booksClient.adminUpdateOrder(o.id, 'approve');
                                flash(`Order ${o.orderRef} approved & access granted.`);
                                await loadTabData('orders');
                              } catch (err) {
                                setError(err instanceof Error ? err.message : 'Failed to approve order.');
                              }
                            }}
                            className={BOOKS_BTN_PRIMARY + ' text-xs px-3 py-1.5'}
                          >
                            Verify & Approve
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await booksClient.adminUpdateOrder(o.id, 'reject');
                                flash(`Order ${o.orderRef} rejected.`);
                                await loadTabData('orders');
                              } catch (err) {
                                setError(err instanceof Error ? err.message : 'Failed to reject order.');
                              }
                            }}
                            className={BOOKS_BTN_SECONDARY + ' text-xs px-3 py-1.5 text-rose-600'}
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {o.paymentStatus === 'paid' && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await booksClient.adminUpdateOrder(o.id, 'refund');
                              flash(`Order ${o.orderRef} refunded & access revoked.`);
                              await loadTabData('orders');
                            } catch (err) {
                              setError(err instanceof Error ? err.message : 'Failed to refund order.');
                            }
                          }}
                          className={BOOKS_BTN_SECONDARY + ' text-xs px-3 py-1.5'}
                        >
                          Refund
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 7. CENTRAL PAYMENTS & VERIFICATION (Single Source of Truth) */}
        {tab === 'payments' && (
          <div className="space-y-5">
            <div className={`${BOOKS_SURFACE} p-4 flex flex-wrap items-center justify-between gap-3`}>
              <div>
                <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-[#F6F2EA]">
                  Central Payment Settings &amp; Verification
                </h2>
                <p className="text-xs text-stone-600 dark:text-stone-400 mt-0.5">
                  FAIZA BOOKS shares the exact same merchant accounts, checkout modal, and verification pipeline as FAIZA AI Plans.
                  Updates below apply across the entire platform in real time.
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#070A14] border border-white/10 p-4 text-white">
              <AdminPaymentsTab
                defaultProductFilter="BOOK"
                onChanged={() => {
                  void loadTabData('payments');
                  onStoreChanged();
                }}
              />
            </div>

            {payments.length > 0 && (
              <div className={`${BOOKS_SURFACE} overflow-x-auto`}>
                <div className="px-4 py-3 border-b border-stone-200 dark:border-white/10">
                  <h3 className="text-sm font-semibold text-stone-900 dark:text-[#F6F2EA]">
                    Historical Bookstore Payment Log
                  </h3>
                  <p className="text-[11px] text-stone-500">
                    Read-only audit mirror of bookstore order payments preserved for backward compatibility.
                  </p>
                </div>
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-stone-200 dark:border-white/10 text-stone-500">
                    <tr>
                      <th className="px-4 py-2.5">Order</th>
                      <th className="px-4 py-2.5">Method / Mode</th>
                      <th className="px-4 py-2.5">Amount</th>
                      <th className="px-4 py-2.5">TrxID</th>
                      <th className="px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200/60 dark:divide-white/10">
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-2.5">{p.orderRef}</td>
                        <td className="px-4 py-2.5">{p.gateway} ({p.mode})</td>
                        <td className="px-4 py-2.5 tabular-nums">{formatBdt(p.amountBdt)}</td>
                        <td className="px-4 py-2.5 font-mono">{p.transactionId || '–'}</td>
                        <td className="px-4 py-2.5 capitalize">{p.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* 8. COUPONS */}
        {tab === 'coupons' && (
          <div className="space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-[#F6F2EA]">Coupons & Discounts</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newCoupon.code.trim()) return;
                try {
                  await booksClient.adminCreateCoupon(newCoupon);
                  setNewCoupon({ code: '', discountType: 'percent', discountValue: 15, minOrderBdt: 0 });
                  await loadTabData('coupons');
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Failed to create coupon.');
                }
              }}
              className="flex flex-wrap gap-2"
            >
              <input className={`${BOOKS_INPUT} w-40`} placeholder="CODE" value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })} />
              <select className={`${BOOKS_INPUT} w-32`} value={newCoupon.discountType} onChange={(e) => setNewCoupon({ ...newCoupon, discountType: e.target.value === 'fixed' ? 'fixed' : 'percent' })}>
                <option value="percent">% Off</option>
                <option value="fixed">৳ Off</option>
              </select>
              <input type="number" className={`${BOOKS_INPUT} w-28`} value={newCoupon.discountValue} onChange={(e) => setNewCoupon({ ...newCoupon, discountValue: Number(e.target.value) })} />
              <button type="submit" className={BOOKS_BTN_PRIMARY}>Create Coupon</button>
            </form>
            <div className="space-y-2">
              {coupons.map((c) => (
                <div key={c.id} className={`${BOOKS_SURFACE} p-3.5 flex items-center justify-between text-xs`}>
                  <span>
                    <strong className="font-mono">{c.code}</strong> · {c.discountType === 'percent' ? `${c.discountValue}% off` : `${formatBdt(c.discountValue)} off`} · Used {c.usedCount} times
                  </span>
                  <button type="button" onClick={async () => { try { await booksClient.adminDeleteCoupon(c.id); await loadTabData('coupons'); } catch (err) { setError(err instanceof Error ? err.message : 'Failed to delete coupon.'); } }} className="text-rose-500 cursor-pointer">Delete</button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 9. USERS */}
        {tab === 'users' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2 justify-between items-center">
              <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-[#F6F2EA]">Users & Entitlements</h2>
              <div className="flex gap-2">
                <input className={`${BOOKS_INPUT} py-1.5 text-xs w-48`} placeholder="Search email..." value={userSearch} onChange={(e) => setUserSearch(e.target.value)} />
                <button type="button" onClick={() => void loadTabData('users')} className={BOOKS_BTN_SECONDARY + ' text-xs'}>Search</button>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-stone-500">Quick grant/revoke book:</span>
              <select className={`${BOOKS_INPUT} py-1.5 text-xs w-64`} value={grantBookId} onChange={(e) => setGrantBookId(e.target.value)}>
                {bookList.map((b) => (
                  <option key={b.id} value={b.id}>{b.title}</option>
                ))}
              </select>
            </div>
            <div className={`${BOOKS_SURFACE} overflow-x-auto`}>
              <table className="w-full text-xs text-left">
                <thead className="border-b border-stone-200 dark:border-white/10 text-stone-500">
                  <tr>
                    <th className="px-4 py-2.5">User</th>
                    <th className="px-4 py-2.5">Orders</th>
                    <th className="px-4 py-2.5">Spent</th>
                    <th className="px-4 py-2.5">Owned</th>
                    <th className="px-4 py-2.5 text-right">Access</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200/60 dark:divide-white/10">
                  {usersList.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-2.5">{u.email}</td>
                      <td className="px-4 py-2.5 tabular-nums">{u.ordersCount}</td>
                      <td className="px-4 py-2.5 tabular-nums">{formatBdt(u.totalSpentBdt)}</td>
                      <td className="px-4 py-2.5 tabular-nums">{u.ownedBooksCount}</td>
                      <td className="px-4 py-2.5 text-right space-x-2">
                        <button
                          type="button"
                          disabled={!grantBookId}
                          onClick={async () => {
                            try {
                              await booksClient.adminGrantBookAccess(u.id, grantBookId);
                              flash(`Granted access to ${u.email}.`);
                              await loadTabData('users');
                            } catch (err) {
                              setError(err instanceof Error ? err.message : 'Failed to grant access.');
                            }
                          }}
                          className="text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                        >
                          Grant
                        </button>
                        <button
                          type="button"
                          disabled={!grantBookId}
                          onClick={async () => {
                            try {
                              await booksClient.adminRevokeBookAccess(u.id, grantBookId);
                              flash(`Revoked access for ${u.email}.`);
                              await loadTabData('users');
                            } catch (err) {
                              setError(err instanceof Error ? err.message : 'Failed to revoke access.');
                            }
                          }}
                          className="text-rose-500 hover:underline cursor-pointer"
                        >
                          Revoke
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* V2 STUDIO & OPS */}
        {tab === 'v2_ops' && (
          <div className="space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-[#F6F2EA]">
              V2 Studio & Operations
            </h2>
            <AdminBooksV2Panel allBooks={bookList} onStoreChanged={onStoreChanged} />
          </div>
        )}

        {/* 10. SETTINGS */}
        {tab === 'settings' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await booksClient.adminSaveSettings(settings);
                flash('Store settings updated.');
                onStoreChanged();
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Failed to save store settings.');
              }
            }}
            className={`${BOOKS_SURFACE} p-6 space-y-4 max-w-2xl`}
          >
            <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-[#F6F2EA]">Store Settings</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input className={BOOKS_INPUT} placeholder="Store Name" value={settings.storeName} onChange={(e) => setSettings({ ...settings, storeName: e.target.value })} />
              <input className={BOOKS_INPUT} placeholder="Support Phone" value={settings.supportPhone} onChange={(e) => setSettings({ ...settings, supportPhone: e.target.value })} />
            </div>
            <input className={BOOKS_INPUT} placeholder="Tagline" value={settings.tagline} onChange={(e) => setSettings({ ...settings, tagline: e.target.value })} />
            <input className={BOOKS_INPUT} placeholder="Support Email" value={settings.supportEmail} onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })} />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-stone-200 dark:border-white/10">
              <label className="text-xs space-y-1">
                <span className="text-stone-500">Global Preview Pages</span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  className={BOOKS_INPUT}
                  value={settings.globalPreviewPageLimit ?? 2}
                  onChange={(e) => setSettings({ ...settings, globalPreviewPageLimit: Number(e.target.value) })}
                />
              </label>
              <label className="text-xs space-y-1">
                <span className="text-stone-500">Backup Schedule</span>
                <select
                  className={BOOKS_INPUT}
                  value={settings.backupSchedule || 'manual'}
                  onChange={(e) => setSettings({ ...settings, backupSchedule: e.target.value as BookStoreSettings['backupSchedule'] })}
                >
                  <option value="manual">Manual only</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </label>
              <label className="text-xs space-y-1">
                <span className="text-stone-500">Retention (days)</span>
                <input
                  type="number"
                  min={7}
                  max={365}
                  className={BOOKS_INPUT}
                  value={settings.backupRetentionDays ?? 30}
                  onChange={(e) => setSettings({ ...settings, backupRetentionDays: Number(e.target.value) })}
                />
              </label>
            </div>

            <textarea
              rows={2}
              className={BOOKS_INPUT}
              placeholder="Manual Send Money Payment Guide (shown at checkout)"
              value={settings.manualPaymentGuide || ''}
              onChange={(e) => setSettings({ ...settings, manualPaymentGuide: e.target.value })}
            />
            <textarea
              rows={2}
              className={BOOKS_INPUT}
              placeholder="Refund Policy Summary"
              value={settings.refundPolicyText || ''}
              onChange={(e) => setSettings({ ...settings, refundPolicyText: e.target.value })}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={settings.watermarkEnabled} onChange={(e) => setSettings({ ...settings, watermarkEnabled: e.target.checked })} className="accent-amber-500" />
                Buyer watermark in PDF reader
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={settings.manualPaymentsOnly !== false} onChange={(e) => setSettings({ ...settings, manualPaymentsOnly: e.target.checked })} className="accent-amber-500" />
                Manual Send Money Only (recommended)
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={settings.recommendationsEnabled !== false} onChange={(e) => setSettings({ ...settings, recommendationsEnabled: e.target.checked })} className="accent-amber-500" />
                AI Book Recommendations
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={settings.priceDropAlertsEnabled !== false} onChange={(e) => setSettings({ ...settings, priceDropAlertsEnabled: e.target.checked })} className="accent-amber-500" />
                Wishlist Price-Drop Alerts
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={settings.readingGoalsEnabled !== false} onChange={(e) => setSettings({ ...settings, readingGoalsEnabled: e.target.checked })} className="accent-amber-500" />
                Reading Streaks & Goals
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={settings.offlineReadingEnabled !== false} onChange={(e) => setSettings({ ...settings, offlineReadingEnabled: e.target.checked })} className="accent-amber-500" />
                Offline Browser Caching
              </label>
            </div>
            <button type="submit" className={BOOKS_BTN_PRIMARY}>Save Settings</button>
          </form>
        )}

        {/* 11. AUDIT LOGS */}
        {tab === 'logs' && (
          <div className={`${BOOKS_SURFACE} p-4 space-y-2`}>
            <h2 className="font-serif text-xl font-semibold text-stone-900 dark:text-[#F6F2EA] mb-2">Admin Activity Logs</h2>
            {auditLogs.length === 0 ? (
              <p className="text-xs text-stone-500 py-6 text-center">No audit entries yet.</p>
            ) : (
              auditLogs.map((l) => (
                <div key={l.id} className="text-xs py-2 border-b border-stone-200/60 dark:border-white/10 flex justify-between gap-3">
                  <span>
                    <strong>{l.action}</strong> on {l.targetType} by {l.adminEmail}
                  </span>
                  <span className="text-stone-400 tabular-nums shrink-0">{new Date(l.createdAt).toLocaleString()}</span>
                </div>
              ))
            )}
          </div>
        )}
      </section>
    </div>
  );
};
