import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Flame,
  Gift,
  Globe,
  History,
  Image,
  Layers,
  LayoutTemplate,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { booksV2Client } from '../../../services/booksV2Client.ts';
import type {
  BookBackupRecordItem,
  BookBannerItem,
  BookBulkImportJobItem,
  BookBundleItem,
  BookFlashSaleCampaign,
  BookGiftItem,
  BookHomepageSectionItem,
  BookItem,
  BookRefundRequestItem,
  BookSeoSettingsItem,
  BookSubscriptionItem,
  BookSubscriptionPlanItem,
  BookVersionItem,
} from '../../../types/books.ts';
import {
  BOOKS_BTN_PRIMARY,
  BOOKS_BTN_SECONDARY,
  BOOKS_INPUT,
  BOOKS_SURFACE,
  formatBdt,
} from './booksUi.tsx';

type V2AdminSection =
  | 'flash_sales'
  | 'refunds'
  | 'versions'
  | 'bulk_import'
  | 'backups'
  | 'homepage'
  | 'banners'
  | 'seo'
  | 'recommendations'
  | 'alerts'
  | 'memberships'
  | 'gifts'
  | 'bundles'
  | 'reports';

export const AdminBooksV2Panel: React.FC<{
  allBooks: BookItem[];
  onStoreChanged: () => void;
}> = ({ allBooks, onStoreChanged }) => {
  const [sec, setSec] = useState<V2AdminSection>('flash_sales');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // State per section
  const [flashSales, setFlashSales] = useState<BookFlashSaleCampaign[]>([]);
  const [fsTitle, setFsTitle] = useState('');
  const [fsType, setFsType] = useState<'flash_sale' | 'daily_deal'>('flash_sale');
  const [fsStart, setFsStart] = useState(() => new Date().toISOString().slice(0, 16));
  const [fsEnd, setFsEnd] = useState(() => new Date(Date.now() + 86400_000 * 2).toISOString().slice(0, 16));
  const [fsBookId, setFsBookId] = useState('');
  const [fsDiscount, setFsDiscount] = useState(25);

  const [refunds, setRefunds] = useState<BookRefundRequestItem[]>([]);

  const [verBookId, setVerBookId] = useState('');
  const [versions, setVersions] = useState<BookVersionItem[]>([]);
  const [verFile, setVerFile] = useState<File | null>(null);
  const [verNote, setVerNote] = useState('');

  const [bulkJobs, setBulkJobs] = useState<BookBulkImportJobItem[]>([]);
  const [bulkFile, setBulkFile] = useState<File | null>(null);
  const [uploadingBulk, setUploadingBulk] = useState(false);

  const [backups, setBackups] = useState<BookBackupRecordItem[]>([]);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);

  const [hpSections, setHpSections] = useState<BookHomepageSectionItem[]>([]);
  const [banners, setBanners] = useState<BookBannerItem[]>([]);
  const [banTitle, setBanTitle] = useState('');
  const [banSub, setBanSub] = useState('');
  const [banUrl, setBanUrl] = useState('');
  const [banCol, setBanCol] = useState('');
  const [banFile, setBanFile] = useState<File | null>(null);

  const [seo, setSeo] = useState<BookSeoSettingsItem>({
    metaTitle: 'FAIZA BOOKS',
    metaDescription: '',
    metaKeywords: '',
    ogImageUrl: '',
    canonicalBaseUrl: '',
    robotsTxt: '',
  });

  const [recConfigs, setRecConfigs] = useState<
    Array<{ sectionKey: string; title: string; sourceType: string; isEnabled: boolean; sortOrder: number; pinnedBookIdsJson: string[] }>
  >([]);

  const [alertLogs, setAlertLogs] = useState<
    Array<{ id: string; bookTitle: string | null; userEmail: string | null; alertType: string; oldPriceBdt: number; newPriceBdt: number; channel: string; deliveryStatus: string; createdAt: string }>
  >([]);

  const [memPlans, setMemPlans] = useState<BookSubscriptionPlanItem[]>([]);
  const [memSubs, setMemSubs] = useState<BookSubscriptionItem[]>([]);

  const [gifts, setGifts] = useState<BookGiftItem[]>([]);

  const [bundles, setBundles] = useState<Array<BookBundleItem & { bookIds: string[] }>>([]);
  const [bunTitle, setBunTitle] = useState('');
  const [bunDesc, setBunDesc] = useState('');
  const [bunPrice, setBunPrice] = useState(299);
  const [bunBookIds, setBunBookIds] = useState<string[]>([]);
  const [bunReduceOwned, setBunReduceOwned] = useState(true);

  const flashOk = (m: string) => {
    setErr(null);
    setMsg(m);
    window.setTimeout(() => setMsg((p) => (p === m ? null : p)), 4000);
  };

  const loadSection = useCallback(async (target: V2AdminSection) => {
    setErr(null);
    try {
      if (target === 'flash_sales') {
        const r = await booksV2Client.admin.getFlashSales();
        setFlashSales(r.campaigns || []);
      } else if (target === 'refunds') {
        const r = await booksV2Client.admin.getRefunds();
        setRefunds(r.refunds || []);
      } else if (target === 'versions') {
        const bid = verBookId || allBooks[0]?.id || '';
        if (bid) {
          setVerBookId(bid);
          const r = await booksV2Client.admin.getBookVersions(bid);
          setVersions(r.versions || []);
        }
      } else if (target === 'bulk_import') {
        const r = await booksV2Client.admin.getBulkImports();
        setBulkJobs(r.jobs || []);
      } else if (target === 'backups') {
        const r = await booksV2Client.admin.getBackups();
        setBackups(r.backups || []);
      } else if (target === 'homepage') {
        const r = await booksV2Client.admin.getHomepageSections();
        setHpSections(r.sections || []);
      } else if (target === 'banners') {
        const r = await booksV2Client.admin.getBanners();
        setBanners(r.banners || []);
      } else if (target === 'seo') {
        const r = await booksV2Client.admin.getSeo();
        if (r.seo) setSeo(r.seo);
      } else if (target === 'recommendations') {
        const r = await booksV2Client.admin.getRecommendations();
        setRecConfigs(r.configs || []);
      } else if (target === 'alerts') {
        const r = await booksV2Client.admin.getPriceAlerts();
        setAlertLogs(r.logs || []);
      } else if (target === 'memberships') {
        const r = await booksV2Client.admin.getMemberships();
        setMemPlans(r.plans || []);
        setMemSubs(r.subscriptions || []);
      } else if (target === 'gifts') {
        const r = await booksV2Client.admin.getGifts();
        setGifts(r.gifts || []);
      } else if (target === 'bundles') {
        const r = await booksV2Client.admin.getBundles();
        setBundles(r.bundles || []);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load section.');
    }
  }, [allBooks, verBookId]);

  useEffect(() => {
    void loadSection(sec);
  }, [sec, loadSection]);

  const nav: Array<{ id: V2AdminSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'flash_sales', label: 'Flash Sales', icon: Flame },
    { id: 'bundles', label: 'Bundles', icon: Layers },
    { id: 'memberships', label: 'Book Pass', icon: ShieldCheck },
    { id: 'refunds', label: 'Refunds', icon: RotateCcw },
    { id: 'gifts', label: 'Gifts', icon: Gift },
    { id: 'versions', label: 'PDF Versions', icon: History },
    { id: 'bulk_import', label: 'Bulk Import', icon: Upload },
    { id: 'homepage', label: 'Homepage', icon: LayoutTemplate },
    { id: 'banners', label: 'Banners', icon: Image },
    { id: 'recommendations', label: 'AI Recs', icon: Sparkles },
    { id: 'alerts', label: 'Price Alerts', icon: RefreshCw },
    { id: 'seo', label: 'SEO', icon: Globe },
    { id: 'backups', label: 'Backups', icon: Archive },
    { id: 'reports', label: 'CSV Reports', icon: FileSpreadsheet },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-1.5 pb-3 border-b border-stone-200 dark:border-white/10">
        {nav.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSec(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                sec === item.id
                  ? 'bg-stone-900 text-stone-50 dark:bg-amber-400 dark:text-[#14110A] font-semibold'
                  : 'bg-stone-100 dark:bg-white/5 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-white/10'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {msg && <div className="rounded-lg bg-emerald-500/15 border border-emerald-500/40 px-4 py-2 text-xs text-emerald-800 dark:text-emerald-200">{msg}</div>}
      {err && <div className="rounded-lg bg-rose-500/15 border border-rose-500/40 px-4 py-2 text-xs text-rose-800 dark:text-rose-200">{err}</div>}

      {/* FLASH SALES */}
      {sec === 'flash_sales' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!fsBookId) return setErr('Select a book for the campaign.');
              void booksV2Client.admin
                .createFlashSale({
                  title: fsTitle,
                  campaignType: fsType,
                  startsAt: new Date(fsStart).toISOString(),
                  endsAt: new Date(fsEnd).toISOString(),
                  items: [{ bookId: fsBookId, discountPercent: fsDiscount }],
                })
                .then(() => {
                  setFsTitle('');
                  flashOk('Campaign created.');
                  onStoreChanged();
                  return loadSection('flash_sales');
                })
                .catch((x: Error) => setErr(x.message));
            }}
            className={`${BOOKS_SURFACE} p-4 space-y-3`}
          >
            <h3 className="text-sm font-bold">Create Flash Sale / Daily Deal</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input required className={BOOKS_INPUT} placeholder="Campaign title" value={fsTitle} onChange={(e) => setFsTitle(e.target.value)} />
              <select className={BOOKS_INPUT} value={fsType} onChange={(e) => setFsType(e.target.value as 'flash_sale' | 'daily_deal')}>
                <option value="flash_sale">Flash Sale</option>
                <option value="daily_deal">Daily Deal</option>
              </select>
              <select required className={BOOKS_INPUT} value={fsBookId} onChange={(e) => setFsBookId(e.target.value)}>
                <option value="">Select book...</option>
                {allBooks.map((b) => (
                  <option key={b.id} value={b.id}>{b.title} ({formatBdt(b.sellingPriceBdt)})</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input type="datetime-local" className={BOOKS_INPUT} value={fsStart} onChange={(e) => setFsStart(e.target.value)} />
              <input type="datetime-local" className={BOOKS_INPUT} value={fsEnd} onChange={(e) => setFsEnd(e.target.value)} />
              <input type="number" min={1} max={90} className={BOOKS_INPUT} placeholder="Discount %" value={fsDiscount} onChange={(e) => setFsDiscount(Number(e.target.value))} />
            </div>
            <button type="submit" className={BOOKS_BTN_PRIMARY}><Plus className="w-4 h-4" /> Create Campaign</button>
          </form>

          <div className="space-y-2">
            {flashSales.map((c) => (
              <div key={c.id} className={`${BOOKS_SURFACE} p-4 flex flex-wrap items-center justify-between gap-3 text-xs`}>
                <div>
                  <p className="font-semibold text-sm">{c.title} ({c.campaignType.replace('_', ' ')})</p>
                  <p className="text-stone-500">
                    {new Date(c.startsAt).toLocaleString()} → {new Date(c.endsAt).toLocaleString()} · {c.items.length} book(s)
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void booksV2Client.admin
                        .toggleFlashSale(c.id, !c.isActive)
                        .then(() => loadSection('flash_sales'))
                        .catch((x: Error) => setErr(x.message))
                    }
                    className={BOOKS_BTN_SECONDARY}
                  >
                    {c.isActive ? 'Disable' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void booksV2Client.admin
                        .deleteFlashSale(c.id)
                        .then(() => loadSection('flash_sales'))
                        .catch((x: Error) => setErr(x.message))
                    }
                    className="p-2 text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* BUNDLES */}
      {sec === 'bundles' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (bunBookIds.length === 0) {
                setErr('Select at least one book to include in the bundle.');
                return;
              }
              void booksV2Client.admin
                .createBundle({
                  title: bunTitle,
                  description: bunDesc,
                  bookIds: bunBookIds,
                  bundlePriceBdt: bunPrice,
                  reduceForOwned: bunReduceOwned,
                  isFeatured: true,
                })
                .then(() => {
                  setBunTitle('');
                  setBunDesc('');
                  setBunBookIds([]);
                  flashOk('Bundle created.');
                  return loadSection('bundles');
                })
                .catch((x: Error) => setErr(x.message));
            }}
            className={`${BOOKS_SURFACE} p-4 space-y-3`}
          >
            <h3 className="text-sm font-bold">Create Book Bundle</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required className={BOOKS_INPUT} placeholder="Bundle Title" value={bunTitle} onChange={(e) => setBunTitle(e.target.value)} />
              <input type="number" min={0} className={BOOKS_INPUT} placeholder="Bundle Price (BDT)" value={bunPrice} onChange={(e) => setBunPrice(Number(e.target.value))} />
            </div>
            <input className={BOOKS_INPUT} placeholder="Short description" value={bunDesc} onChange={(e) => setBunDesc(e.target.value)} />
            <div className="max-h-40 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 border border-stone-200 dark:border-white/10 rounded-lg p-2">
              {allBooks.map((b) => (
                <label key={b.id} className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bunBookIds.includes(b.id)}
                    onChange={(e) =>
                      setBunBookIds((prev) =>
                        e.target.checked ? [...prev, b.id] : prev.filter((id) => id !== b.id)
                      )
                    }
                  />
                  <span className="truncate">{b.title} ({formatBdt(b.sellingPriceBdt)})</span>
                </label>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={bunReduceOwned} onChange={(e) => setBunReduceOwned(e.target.checked)} />
              Automatically reduce price for books a buyer already owns
            </label>
            <button type="submit" className={BOOKS_BTN_PRIMARY}><Plus className="w-4 h-4" /> Create Bundle</button>
          </form>
          <div className="space-y-2">
            {bundles.map((b) => (
              <div key={b.id} className={`${BOOKS_SURFACE} p-4 flex items-center justify-between text-xs`}>
                <div>
                  <p className="font-semibold text-sm">{b.title}</p>
                  <p className="text-stone-500">{b.bookIds.length} books · {formatBdt(b.bundlePriceBdt)} (was {formatBdt(b.originalTotalBdt)}) · {b.salesCount} sold</p>
                </div>
                <button type="button" onClick={() => void booksV2Client.admin.deleteBundle(b.id).then(() => loadSection('bundles')).catch((x: Error) => setErr(x.message))} className="p-2 text-rose-500 cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MEMBERSHIPS (BOOKSTORE-ONLY) */}
      {sec === 'memberships' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
            <Lock className="w-4 h-4 shrink-0" />
            <span>Bookstore-Only Isolation: These plans unlock eligible ebooks inside FAIZA BOOKS only and never touch FAIZA AI plans or modules.</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {memPlans.map((p) => (
              <div key={p.id} className={`${BOOKS_SURFACE} p-4 space-y-3`}>
                <div className="flex items-center justify-between">
                  <p className="font-bold text-sm">{p.name} ({p.billingCycle})</p>
                  <button
                    type="button"
                    onClick={() =>
                      void booksV2Client.admin
                        .updateMembershipPlan(p.id, {
                          name: p.name,
                          priceBdt: p.priceBdt,
                          originalPriceBdt: p.originalPriceBdt,
                          description: p.description,
                          memberDiscountPercent: p.memberDiscountPercent,
                          benefits: p.benefits,
                          isEnabled: !p.isEnabled,
                        })
                        .then(() => {
                          flashOk(`Plan ${!p.isEnabled ? 'enabled' : 'disabled'}.`);
                          return loadSection('memberships');
                        })
                    }
                    className={BOOKS_BTN_SECONDARY}
                  >
                    {p.isEnabled ? 'Disable' : 'Enable'}
                  </button>
                </div>
                <p className="text-xs text-stone-500">Current price: {formatBdt(p.priceBdt)} / {p.durationDays} days · Discount: {p.memberDiscountPercent}%</p>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={0}
                    defaultValue={p.priceBdt}
                    id={`plan-price-${p.id}`}
                    className={BOOKS_INPUT}
                    placeholder="Price BDT"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const el = document.getElementById(`plan-price-${p.id}`) as HTMLInputElement | null;
                      const nextPrice = Number(el?.value || p.priceBdt);
                      void booksV2Client.admin
                        .updateMembershipPlan(p.id, {
                          name: p.name,
                          priceBdt: nextPrice,
                          originalPriceBdt: Math.max(nextPrice, p.originalPriceBdt),
                          description: p.description,
                          memberDiscountPercent: p.memberDiscountPercent,
                          benefits: p.benefits,
                          isEnabled: p.isEnabled,
                        })
                        .then(() => {
                          flashOk('Plan price saved.');
                          return loadSection('memberships');
                        });
                    }}
                    className={BOOKS_BTN_PRIMARY}
                  >
                    Save
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className={`${BOOKS_SURFACE} p-4 space-y-2`}>
            <h3 className="text-sm font-bold">Subscribers ({memSubs.length})</h3>
            {memSubs.length === 0 ? (
              <p className="text-xs text-stone-500">No bookstore subscribers yet.</p>
            ) : (
              memSubs.map((s) => (
                <div key={s.id} className="text-xs border-b border-stone-200/70 dark:border-white/10 py-2 flex justify-between">
                  <span>{s.userEmail || s.userId} · {s.planName}</span>
                  <span className="uppercase font-semibold">{s.status}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* REFUNDS */}
      {sec === 'refunds' && (
        <div className="space-y-3">
          {refunds.length === 0 ? (
            <p className="text-xs text-stone-500">No refund requests found.</p>
          ) : (
            refunds.map((r) => (
              <div key={r.id} className={`${BOOKS_SURFACE} p-4 space-y-2 text-xs`}>
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <p className="font-semibold text-sm">{r.orderRef || r.orderId.slice(0, 8)} · {formatBdt(r.amountBdt)}</p>
                    <p className="text-stone-500">{r.userEmail || `User #${r.userId}`} · {r.reason}</p>
                    {r.details && <p className="text-stone-600 dark:text-stone-300 mt-1">{r.details}</p>}
                  </div>
                  <span className="uppercase font-semibold text-amber-700 dark:text-amber-300">{r.status}</span>
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  {(['under_review', 'approved', 'refunded', 'rejected'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() =>
                        void booksV2Client.admin
                          .updateRefund(r.id, { status: st })
                          .then(() => {
                            flashOk(`Refund marked ${st}.`);
                            return loadSection('refunds');
                          })
                          .catch((x: Error) => setErr(x.message))
                      }
                      className={BOOKS_BTN_SECONDARY}
                    >
                      Mark {st.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* GIFTS */}
      {sec === 'gifts' && (
        <div className={`${BOOKS_SURFACE} p-4 space-y-2`}>
          <h3 className="text-sm font-bold">Gift Orders ({gifts.length})</h3>
          {gifts.length === 0 ? (
            <p className="text-xs text-stone-500">No gift orders yet.</p>
          ) : (
            gifts.map((g) => (
              <div key={g.id} className="text-xs border-b border-stone-200/70 dark:border-white/10 py-2 flex flex-wrap justify-between gap-2">
                <span>
                  <strong>{g.bookTitle}</strong> · {g.senderEmail} → {g.recipientEmail} · <span className="font-mono">{g.giftCode}</span>
                </span>
                <span>Pay: {g.paymentStatus} · Claim: {g.claimStatus}</span>
              </div>
            ))
          )}
        </div>
      )}

      {/* PDF VERSIONS & REPLACE */}
      {sec === 'versions' && (
        <div className={`${BOOKS_SURFACE} p-4 space-y-4`}>
          <select
            className={BOOKS_INPUT}
            value={verBookId}
            onChange={(e) => {
              const id = e.target.value;
              setVerBookId(id);
              void booksV2Client.admin.getBookVersions(id).then((r) => setVersions(r.versions || [])).catch((x: Error) => setErr(x.message));
            }}
          >
            {allBooks.map((b) => (
              <option key={b.id} value={b.id}>{b.title}</option>
            ))}
          </select>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!verBookId || !verFile) return setErr('Select a PDF/EPUB file.');
              void booksV2Client.admin
                .replaceBookPdf(verBookId, verFile, verNote)
                .then(() => {
                  setVerFile(null);
                  setVerNote('');
                  flashOk('PDF replaced while preserving all existing purchases.');
                  onStoreChanged();
                  return booksV2Client.admin.getBookVersions(verBookId).then((r) => setVersions(r.versions || []));
                })
                .catch((x: Error) => setErr(x.message));
            }}
            className="grid grid-cols-1 sm:grid-cols-3 gap-2"
          >
            <input type="file" accept=".pdf,.epub" className={BOOKS_INPUT} onChange={(e) => setVerFile(e.target.files?.[0] || null)} />
            <input className={BOOKS_INPUT} placeholder="Release note (e.g. Fixed typo on p.14)" value={verNote} onChange={(e) => setVerNote(e.target.value)} />
            <button type="submit" className={BOOKS_BTN_PRIMARY}>Replace File</button>
          </form>
          <div className="space-y-2">
            {versions.map((v) => (
              <div key={v.id} className="text-xs border-b border-stone-200/70 dark:border-white/10 py-2 flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold">v{v.versionNumber} · {v.originalFilename} {v.isActive ? '(Active)' : ''}</p>
                  <p className="text-stone-500">{v.note || '—'} · {(v.sizeBytes / 1024).toFixed(0)} KB</p>
                </div>
                {!v.isActive && (
                  <button
                    type="button"
                    onClick={() =>
                      void booksV2Client.admin
                        .restoreBookVersion(verBookId, v.id)
                        .then(() => {
                          flashOk(`Restored version v${v.versionNumber}.`);
                          return booksV2Client.admin.getBookVersions(verBookId).then((r) => setVersions(r.versions || []));
                        })
                    }
                    className={BOOKS_BTN_SECONDARY}
                  >
                    Restore
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* BULK IMPORT */}
      {sec === 'bulk_import' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!bulkFile) return;
              setUploadingBulk(true);
              void booksV2Client.admin
                .uploadBulkImport(bulkFile)
                .then((r) => {
                  setBulkFile(null);
                  flashOk(`Import completed: ${r.job.importedCount} imported, ${r.job.failedCount} failed.`);
                  onStoreChanged();
                  return loadSection('bulk_import');
                })
                .catch((x: Error) => setErr(x.message))
                .finally(() => setUploadingBulk(false));
            }}
            className={`${BOOKS_SURFACE} p-4 space-y-3`}
          >
            <h3 className="text-sm font-bold">Bulk Book Import (CSV or ZIP with manifest.csv)</h3>
            <p className="text-xs text-stone-500">ZIP extraction enforces strict ZIP-slip and file-type validation.</p>
            <div className="flex flex-wrap gap-2">
              <input type="file" accept=".csv,.zip" className={BOOKS_INPUT} onChange={(e) => setBulkFile(e.target.files?.[0] || null)} />
              <button type="submit" disabled={uploadingBulk || !bulkFile} className={BOOKS_BTN_PRIMARY}>
                {uploadingBulk ? 'Importing...' : 'Start Import'}
              </button>
            </div>
          </form>
          <div className="space-y-2">
            {bulkJobs.map((j) => (
              <div key={j.id} className={`${BOOKS_SURFACE} p-3 text-xs flex flex-wrap justify-between gap-2`}>
                <span><strong>{j.filename}</strong> ({j.sourceType}) · {j.importedCount}/{j.totalRecords} imported · {j.failedCount} failed</span>
                <span className="uppercase">{j.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* HOMEPAGE SECTIONS */}
      {sec === 'homepage' && (
        <div className="space-y-3">
          {hpSections.map((s) => (
            <div key={s.id} className={`${BOOKS_SURFACE} p-4 grid grid-cols-1 sm:grid-cols-5 gap-2 items-center text-xs`}>
              <input className={BOOKS_INPUT} defaultValue={s.title} id={`hp-title-${s.id}`} />
              <select className={BOOKS_INPUT} defaultValue={s.layoutMode} id={`hp-layout-${s.id}`}>
                <option value="grid">Grid</option>
                <option value="carousel">Carousel</option>
              </select>
              <input type="number" min={1} max={24} className={BOOKS_INPUT} defaultValue={s.visibleCount} id={`hp-cnt-${s.id}`} />
              <input type="number" className={BOOKS_INPUT} defaultValue={s.sortOrder} id={`hp-sort-${s.id}`} />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const title = (document.getElementById(`hp-title-${s.id}`) as HTMLInputElement).value;
                    const layoutMode = (document.getElementById(`hp-layout-${s.id}`) as HTMLSelectElement).value as 'grid' | 'carousel';
                    const visibleCount = Number((document.getElementById(`hp-cnt-${s.id}`) as HTMLInputElement).value);
                    const sortOrder = Number((document.getElementById(`hp-sort-${s.id}`) as HTMLInputElement).value);
                    void booksV2Client.admin
                      .updateHomepageSection(s.id, { title, subtitle: s.subtitle, layoutMode, visibleCount, sortOrder, isEnabled: s.isEnabled })
                      .then(() => {
                        flashOk('Homepage section updated.');
                        onStoreChanged();
                        return loadSection('homepage');
                      });
                  }}
                  className={BOOKS_BTN_PRIMARY}
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void booksV2Client.admin
                      .updateHomepageSection(s.id, { ...s, isEnabled: !s.isEnabled })
                      .then(() => loadSection('homepage'))
                  }
                  className={BOOKS_BTN_SECONDARY}
                >
                  {s.isEnabled ? 'On' : 'Off'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* BANNERS */}
      {sec === 'banners' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void booksV2Client.admin
                .createBanner({ title: banTitle, subtitle: banSub, destinationUrl: banUrl, targetCollection: banCol, imageFile: banFile })
                .then(() => {
                  setBanTitle('');
                  setBanSub('');
                  setBanUrl('');
                  setBanCol('');
                  setBanFile(null);
                  flashOk('Banner published.');
                  onStoreChanged();
                  return loadSection('banners');
                })
                .catch((x: Error) => setErr(x.message));
            }}
            className={`${BOOKS_SURFACE} p-4 space-y-3`}
          >
            <h3 className="text-sm font-bold">Add Promotional Banner</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required className={BOOKS_INPUT} placeholder="Banner title" value={banTitle} onChange={(e) => setBanTitle(e.target.value)} />
              <input className={BOOKS_INPUT} placeholder="Subtitle" value={banSub} onChange={(e) => setBanSub(e.target.value)} />
              <input className={BOOKS_INPUT} placeholder="Target collection (e.g. bestseller)" value={banCol} onChange={(e) => setBanCol(e.target.value)} />
              <input className={BOOKS_INPUT} placeholder="Or destination URL" value={banUrl} onChange={(e) => setBanUrl(e.target.value)} />
            </div>
            <input type="file" accept="image/*" className={BOOKS_INPUT} onChange={(e) => setBanFile(e.target.files?.[0] || null)} />
            <button type="submit" className={BOOKS_BTN_PRIMARY}><Plus className="w-4 h-4" /> Publish Banner</button>
          </form>
          <div className="space-y-2">
            {banners.map((b) => (
              <div key={b.id} className={`${BOOKS_SURFACE} p-3 text-xs flex flex-wrap justify-between items-center gap-2`}>
                <div>
                  <p className="font-semibold">{b.title}</p>
                  <p className="text-stone-500 tabular-nums">
                    {b.impressionsCount} impressions · {b.clicksCount} clicks · {b.ctrPercent}% CTR
                  </p>
                </div>
                <button type="button" onClick={() => void booksV2Client.admin.deleteBanner(b.id).then(() => loadSection('banners')).catch((x: Error) => setErr(x.message))} className="p-1.5 text-rose-500 cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* RECOMMENDATIONS */}
      {sec === 'recommendations' && (
        <div className="space-y-3">
          {recConfigs.map((rc) => (
            <div key={rc.sectionKey} className={`${BOOKS_SURFACE} p-4 space-y-2 text-xs`}>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input className={BOOKS_INPUT} defaultValue={rc.title} id={`rec-t-${rc.sectionKey}`} />
                <input className={BOOKS_INPUT} placeholder="Pinned book IDs (comma-separated)" defaultValue={(rc.pinnedBookIdsJson || []).join(',')} id={`rec-p-${rc.sectionKey}`} />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const title = (document.getElementById(`rec-t-${rc.sectionKey}`) as HTMLInputElement).value;
                      const pinned = (document.getElementById(`rec-p-${rc.sectionKey}`) as HTMLInputElement).value
                        .split(',')
                        .map((x) => x.trim())
                        .filter(Boolean);
                      void booksV2Client.admin
                        .updateRecommendation(rc.sectionKey, { title, sourceType: rc.sourceType, isEnabled: rc.isEnabled, pinnedBookIds: pinned })
                        .then(() => flashOk('Recommendation config saved.'));
                    }}
                    className={BOOKS_BTN_PRIMARY}
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void booksV2Client.admin
                        .updateRecommendation(rc.sectionKey, { title: rc.title, sourceType: rc.sourceType, isEnabled: !rc.isEnabled, pinnedBookIds: rc.pinnedBookIdsJson || [] })
                        .then(() => loadSection('recommendations'))
                    }
                    className={BOOKS_BTN_SECONDARY}
                  >
                    {rc.isEnabled ? 'On' : 'Off'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* PRICE ALERTS */}
      {sec === 'alerts' && (
        <div className={`${BOOKS_SURFACE} p-4 space-y-2`}>
          <h3 className="text-sm font-bold">Price Drop Alert Logs ({alertLogs.length})</h3>
          {alertLogs.length === 0 ? (
            <p className="text-xs text-stone-500">Alerts trigger automatically when you lower a book price or launch a flash sale for wishlisted books.</p>
          ) : (
            alertLogs.map((a) => (
              <div key={a.id} className="text-xs border-b border-stone-200/70 dark:border-white/10 py-2 flex flex-wrap justify-between gap-2">
                <span><strong>{a.bookTitle}</strong> → {a.userEmail} ({formatBdt(a.oldPriceBdt)} → {formatBdt(a.newPriceBdt)})</span>
                <span className="text-stone-500">{a.channel} · {a.deliveryStatus}</span>
              </div>
            ))
          )}
        </div>
      )}

      {/* SEO */}
      {sec === 'seo' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void booksV2Client.admin.updateSeo(seo).then(() => flashOk('SEO settings saved.')).catch((x: Error) => setErr(x.message));
          }}
          className={`${BOOKS_SURFACE} p-4 space-y-3`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold">SEO & Crawl Settings</h3>
            <div className="flex gap-3 text-xs">
              <a href="/api/books/seo/sitemap.xml" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 underline">
                sitemap.xml <ExternalLink className="w-3 h-3" />
              </a>
              <a href="/api/books/seo/robots.txt" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 underline">
                robots.txt <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
          <input className={BOOKS_INPUT} placeholder="Meta Title" value={seo.metaTitle} onChange={(e) => setSeo({ ...seo, metaTitle: e.target.value })} />
          <textarea rows={2} className={BOOKS_INPUT} placeholder="Meta Description" value={seo.metaDescription} onChange={(e) => setSeo({ ...seo, metaDescription: e.target.value })} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input className={BOOKS_INPUT} placeholder="Keywords (comma-separated)" value={seo.metaKeywords} onChange={(e) => setSeo({ ...seo, metaKeywords: e.target.value })} />
            <input className={BOOKS_INPUT} placeholder="Canonical Base URL" value={seo.canonicalBaseUrl} onChange={(e) => setSeo({ ...seo, canonicalBaseUrl: e.target.value })} />
          </div>
          <input className={BOOKS_INPUT} placeholder="OG Image URL" value={seo.ogImageUrl} onChange={(e) => setSeo({ ...seo, ogImageUrl: e.target.value })} />
          <textarea rows={3} className={`${BOOKS_INPUT} font-mono text-xs`} placeholder="robots.txt" value={seo.robotsTxt} onChange={(e) => setSeo({ ...seo, robotsTxt: e.target.value })} />
          <button type="submit" className={BOOKS_BTN_PRIMARY}>Save SEO Settings</button>
        </form>
      )}

      {/* BACKUPS */}
      {sec === 'backups' && (
        <div className="space-y-4">
          <div className={`${BOOKS_SURFACE} p-4 flex flex-wrap items-center justify-between gap-3`}>
            <div>
              <h3 className="text-sm font-bold">Encrypted Bookstore Backups (AES-256-GCM)</h3>
              <p className="text-xs text-stone-500">Gateway credentials are excluded. Restore automatically creates a pre-restore snapshot.</p>
            </div>
            <button
              type="button"
              disabled={creatingBackup}
              onClick={() => {
                setCreatingBackup(true);
                void booksV2Client.admin
                  .createBackup()
                  .then(() => {
                    flashOk('Encrypted backup created.');
                    return loadSection('backups');
                  })
                  .catch((x: Error) => setErr(x.message))
                  .finally(() => setCreatingBackup(false));
              }}
              className={BOOKS_BTN_PRIMARY}
            >
              <Archive className="w-4 h-4" />
              {creatingBackup ? 'Creating...' : 'Create Backup Now'}
            </button>
          </div>
          <div className="space-y-2">
            {backups.map((b) => (
              <div key={b.id} className={`${BOOKS_SURFACE} p-3 flex flex-wrap items-center justify-between gap-2 text-xs`}>
                <div>
                  <p className="font-semibold font-mono">{b.filename}</p>
                  <p className="text-stone-500">{(b.sizeBytes / 1024).toFixed(1)} KB · {new Date(b.createdAt).toLocaleString()}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void booksV2Client.admin.downloadBackup(b.id, b.filename).catch((x: Error) => setErr(x.message))}
                    className={BOOKS_BTN_SECONDARY}
                  >
                    <Download className="w-3.5 h-3.5" /> Download
                  </button>
                  {confirmRestoreId === b.id ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmRestoreId(null);
                          void booksV2Client.admin
                            .restoreBackup(b.id)
                            .then(() => {
                              flashOk('Backup restored successfully.');
                              onStoreChanged();
                              return loadSection('backups');
                            })
                            .catch((x: Error) => setErr(x.message));
                        }}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold cursor-pointer"
                      >
                        Confirm Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRestoreId(null)}
                        className={BOOKS_BTN_SECONDARY}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRestoreId(b.id)}
                      className={BOOKS_BTN_SECONDARY}
                    >
                      Restore
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void booksV2Client.admin.deleteBackup(b.id).then(() => loadSection('backups')).catch((x: Error) => setErr(x.message))}
                    className="p-2 text-rose-500 cursor-pointer"
                    aria-label="Delete backup"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CSV REPORTS */}
      {sec === 'reports' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {(
            [
              { type: 'orders', label: 'Orders & Sales CSV', desc: 'All orders, BDT totals, TrxIDs, statuses.' },
              { type: 'books', label: 'Books Performance CSV', desc: 'Sales, downloads, and revenue per title.' },
              { type: 'users', label: 'Customer Spend CSV', desc: 'Paid orders and lifetime spend per user ID.' },
              { type: 'logs', label: 'Admin Audit Logs CSV', desc: 'Timestamped admin changes and actions.' },
            ] as const
          ).map((r) => (
            <div key={r.type} className={`${BOOKS_SURFACE} p-4 flex flex-col gap-3`}>
              <div>
                <h3 className="text-sm font-bold">{r.label}</h3>
                <p className="text-xs text-stone-500 mt-0.5">{r.desc}</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  void booksV2Client.admin
                    .exportReportCsv(r.type)
                    .then(() => flashOk(`Exported ${r.type} CSV.`))
                    .catch((x: Error) => setErr(x.message))
                }
                className={`${BOOKS_BTN_PRIMARY} mt-auto text-xs`}
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
