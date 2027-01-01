export type BookAccessPolicy =
  | 'free_reading'
  | 'free_download'
  | 'premium_reading'
  | 'premium_download'
  | 'online_only'
  | 'download_only'
  | 'read_and_download';

export type BookStatus = 'draft' | 'published' | 'unpublished' | 'scheduled' | 'archived';

export type BookPaymentMethod =
  | 'manual'
  | 'manual_bkash'
  | 'manual_nagad'
  | 'manual_rocket'
  | 'manual_bank'
  | 'free'
  | 'sslcommerz'
  | 'bkash'
  | 'nagad'
  | 'rocket'
  | 'BKASH'
  | 'NAGAD'
  | 'BINANCE'
  | 'USDT_TRC20'
  | 'STRIPE'
  | (string & {});
export type BookOrderStatus = 'pending' | 'processing' | 'paid' | 'failed' | 'cancelled' | 'refunded';
export type BookOrderType = 'book' | 'bundle' | 'gift' | 'membership';
export type BookGatewayId = 'sslcommerz' | 'bkash' | 'nagad' | 'rocket' | 'manual';

export interface BookCategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string | null;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
  bookCount?: number;
}

export interface BookAuthorItem {
  id: string;
  name: string;
  slug: string;
  bio: string;
  photoUrl: string | null;
}

export interface BookPublisherItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  website: string | null;
}

export interface BookEffectivePrice {
  isFree: boolean;
  originalPriceBdt: number;
  effectivePriceBdt: number;
  discountPercent: number;
  onScheduledSale: boolean;
  activeCampaignId?: string | null;
  activeCampaignTitle?: string | null;
  activeCampaignType?: 'flash_sale' | 'daily_deal' | null;
  activeCampaignEndsAt?: string | null;
}

export interface BookItem {
  id: string;
  title: string;
  subtitle: string;
  slug: string;
  description: string;
  categoryId: string | null;
  categoryName?: string | null;
  categorySlug?: string | null;
  authorId: string | null;
  authorName?: string | null;
  publisherId: string | null;
  publisherName?: string | null;
  coverUrl: string | null;
  previewImages: string[];
  language: string;
  pageCount: number;
  publishedDate: string | null;
  isbn: string | null;
  tags: string[];
  seoTitle: string;
  seoDescription: string;
  isFree: boolean;
  originalPriceBdt: number;
  sellingPriceBdt: number;
  salePriceBdt: number | null;
  saleStartsAt: string | null;
  saleEndsAt: string | null;
  effectivePrice: BookEffectivePrice;
  accessPolicy: BookAccessPolicy;
  accessDurationDays: number | null;
  status: BookStatus;
  isFeatured: boolean;
  isBestseller: boolean;
  isTrending: boolean;
  isEditorsChoice: boolean;
  ratingAvg: number;
  ratingCount: number;
  salesCount: number;
  downloadsCount: number;
  viewsCount: number;
  hasFile: boolean;
  fileAvailable?: boolean;
  fileOriginalName?: string | null;
  fileFormat?: 'pdf' | 'epub' | null;
  fileSizeBytes?: number | null;
  // V2 fields
  previewEnabled?: boolean;
  previewPageLimit?: number | null;
  effectivePreviewLimit?: number;
  previewStartPage?: number;
  previewWatermark?: boolean;
  offlineAllowed?: boolean;
  offlineAccessDays?: number | null;
  scheduledPublishAt?: string | null;
  scheduledTimezone?: string;
  membershipIncluded?: boolean;
  giftEnabled?: boolean;
  owned?: boolean;
  canRead?: boolean;
  canDownload?: boolean;
  wishlisted?: boolean;
  progressPercent?: number;
  currentPage?: number;
  createdAt: string;
  updatedAt: string;
}

export interface BookReviewItem {
  id: string;
  userId: number;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface BookLibraryEntry {
  bookId: string;
  book: BookItem;
  source: string;
  grantedAt: string;
  expiresAt: string | null;
  isExpired?: boolean;
  isFavorite: boolean;
  lastOpenedAt: string | null;
  downloadedAt: string | null;
  currentPage: number;
  totalPages: number;
  progressPercent: number;
  readingDurationSec?: number;
  bookmarks: number[];
  readerTheme: 'light' | 'dark' | 'sepia';
}

export interface BookOrderRecord {
  id: string;
  orderRef: string;
  userId: number;
  userEmail?: string;
  userName?: string | null;
  orderType?: BookOrderType;
  bundleId?: string | null;
  giftId?: string | null;
  subscriptionPlanId?: string | null;
  subtotalBdt: number;
  discountBdt: number;
  totalBdt: number;
  couponCode: string | null;
  currency: string;
  paymentMethod: BookPaymentMethod;
  paymentChannelLabel?: string | null;
  paymentStatus: BookOrderStatus;
  transactionId: string | null;
  senderNumber: string | null;
  manualProofNote?: string | null;
  gatewayRef: string | null;
  adminNote: string | null;
  paidAt: string | null;
  refundedAt: string | null;
  items: Array<{
    bookId: string;
    titleSnapshot: string;
    unitPriceBdt: number;
    discountBdt: number;
    finalPriceBdt: number;
    coverUrl?: string | null;
  }>;
  createdAt: string;
}

export interface BookCouponItem {
  id: string;
  code: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minOrderBdt: number;
  maxDiscountBdt: number | null;
  usageLimit: number | null;
  usedCount: number;
  expiresAt: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface BookGatewayPublicConfig {
  gateway: BookGatewayId;
  isEnabled: boolean;
  mode: 'sandbox' | 'production';
  displayLabel: string;
  merchantNumber: string;
  instructions: string;
  credentialsConfigured: boolean;
  configuredKeys: string[];
  updatedAt: string | null;
}

export interface BookStoreSettings {
  storeName: string;
  tagline: string;
  supportEmail: string;
  supportPhone: string;
  watermarkEnabled: boolean;
  allowGuestPreview: boolean;
  globalPreviewPageLimit?: number;
  recommendationsEnabled?: boolean;
  priceDropAlertsEnabled?: boolean;
  emailAlertsEnabled?: boolean;
  readingGoalsEnabled?: boolean;
  offlineReadingEnabled?: boolean;
  manualPaymentsOnly?: boolean;
  manualPaymentGuide?: string;
  priceDropTemplate?: string;
  refundPolicyText?: string;
  backupSchedule?: 'manual' | 'daily' | 'weekly' | 'monthly';
  backupRetentionDays?: number;
  lastBackupAt?: string | null;
}

export interface BookAnalyticsOverview {
  totalBooks: number;
  freeBooks: number;
  premiumBooks: number;
  publishedBooks: number;
  totalUsers: number;
  totalOrders: number;
  totalRevenueBdt: number;
  todaySalesBdt: number;
  monthlySalesBdt: number;
  pendingPayments: number;
  successfulPayments: number;
  failedPayments: number;
  dailySeries: Array<{ date: string; revenueBdt: number; ordersCount: number }>;
  categorySales: Array<{ categoryName: string; revenueBdt: number; booksSold: number }>;
  topBooks: Array<{ bookId: string; title: string; salesCount: number; revenueBdt: number }>;
  recentOrders: BookOrderRecord[];
}

export interface BookAdminUserSummary {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  accountStatus: string;
  ordersCount: number;
  totalSpentBdt: number;
  ownedBooksCount: number;
  createdAt: string;
}

export interface BookAuditLogEntry {
  id: string;
  adminUserId: number;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId: string | null;
  details: Record<string, unknown>;
  createdAt: string;
}

// ============================================================================
// ULTIMATE V2 TYPES
// ============================================================================

export interface BookRecommendationSection {
  sectionKey: string;
  title: string;
  sourceType: string;
  isEnabled: boolean;
  sortOrder: number;
  pinnedBookIds: string[];
  books: BookItem[];
}

export interface BookPriceAlertItem {
  id: string;
  bookId: string;
  bookTitle?: string;
  alertType: string;
  oldPriceBdt: number;
  newPriceBdt: number;
  message: string;
  channel: string;
  deliveryStatus: string;
  isRead: boolean;
  createdAt: string;
}

export interface BookFlashSaleCampaign {
  id: string;
  title: string;
  subtitle: string;
  campaignType: 'flash_sale' | 'daily_deal';
  bannerUrl: string | null;
  startsAt: string;
  endsAt: string;
  priority: number;
  maxPurchasesPerUser: number | null;
  isActive: boolean;
  items: Array<{
    id: string;
    bookId: string;
    bookTitle?: string;
    book?: BookItem;
    discountPercent: number | null;
    fixedPriceBdt: number | null;
    stockLimit: number | null;
    soldCount: number;
  }>;
  createdAt: string;
}

export interface BookReadingStats {
  monthlyBookGoal: number;
  dailyMinutesGoal: number;
  timezone: string;
  remindersEnabled: boolean;
  booksCompletedThisMonth: number;
  monthlyGoalPercent: number;
  currentStreak: number;
  longestStreak: number;
  lastStreakDate: string | null;
  weeklyMinutes: number;
  badges: Array<{ key: string; label: string; achieved: boolean; targetDays: number }>;
  dailyActivity: Array<{
    activityDate: string;
    readingSeconds: number;
    pagesTurned: number;
    qualifiesStreak: boolean;
  }>;
}

export interface BookFavoriteQuoteItem {
  id: string;
  bookId: string | null;
  bookTitle: string;
  authorName: string;
  pageNumber: number;
  quoteText: string;
  personalNote: string;
  themeKey: string;
  createdAt: string;
  updatedAt: string;
}

export interface BookRefundRequestItem {
  id: string;
  orderId: string;
  orderRef?: string;
  userId: number;
  userEmail?: string;
  reason: string;
  details: string;
  status: 'requested' | 'under_review' | 'approved' | 'rejected' | 'processing' | 'refunded';
  amountBdt: number;
  refundTxId: string | null;
  internalNote: string;
  customerNote: string;
  reviewedAt: string | null;
  createdAt: string;
}

export interface BookVersionItem {
  id: string;
  bookId: string;
  versionNumber: number;
  originalFilename: string;
  format: string;
  sizeBytes: number;
  note: string;
  isActive: boolean;
  uploadedByEmail?: string;
  createdAt: string;
}

export interface BookBulkImportJobItem {
  id: string;
  sourceType: string;
  filename: string;
  status: string;
  totalRecords: number;
  importedCount: number;
  failedCount: number;
  duplicateCount: number;
  reportJson: Record<string, unknown>;
  createdAt: string;
  completedAt: string | null;
}

export interface BookBackupRecordItem {
  id: string;
  filename: string;
  backupType: string;
  sizeBytes: number;
  encrypted: boolean;
  status: string;
  tableCounts: Record<string, number>;
  expiresAt: string | null;
  createdAt: string;
}

export interface BookHomepageSectionItem {
  id: string;
  sectionKey: string;
  sectionType: string;
  title: string;
  subtitle: string;
  layoutMode: 'grid' | 'carousel';
  visibleCount: number;
  sortOrder: number;
  isEnabled: boolean;
  bannerUrl: string | null;
  selectedBookIds: string[];
  collectionSlug: string | null;
}

export interface BookBannerItem {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  ctaText: string;
  destinationUrl: string;
  targetCollection: string | null;
  bannerType: string;
  priority: number;
  startsAt: string | null;
  endsAt: string | null;
  isEnabled: boolean;
  impressionsCount: number;
  clicksCount: number;
  ctrPercent: number;
  createdAt: string;
}

export interface BookSeoSettingsItem {
  metaTitle: string;
  metaDescription: string;
  metaKeywords: string;
  ogImageUrl: string;
  canonicalBaseUrl: string;
  robotsTxt: string;
}

export interface BookSubscriptionPlanItem {
  id: string;
  code: string;
  name: string;
  billingCycle: 'monthly' | 'yearly';
  durationDays: number;
  priceBdt: number;
  originalPriceBdt: number;
  description: string;
  benefits: string[];
  memberDiscountPercent: number;
  accessScope: 'selected' | 'all_marked';
  isEnabled: boolean;
}

export interface BookSubscriptionItem {
  id: string;
  userId: number;
  userEmail?: string;
  planId: string;
  planName?: string;
  billingCycle?: string;
  status: 'pending' | 'active' | 'expired' | 'cancelled';
  startsAt: string | null;
  expiresAt: string | null;
  source: string;
  createdAt: string;
}

export interface BookGiftItem {
  id: string;
  giftCode: string;
  senderUserId: number;
  senderEmail?: string;
  recipientEmail: string;
  recipientUserId: number | null;
  bookId: string;
  bookTitle?: string;
  coverUrl?: string | null;
  orderId: string | null;
  orderRef?: string | null;
  message: string;
  paymentStatus: string;
  claimStatus: 'unclaimed' | 'claimed' | 'revoked';
  claimedAt: string | null;
  createdAt: string;
}

export interface BookBundleItem {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverUrl: string | null;
  originalTotalBdt: number;
  bundlePriceBdt: number;
  effectivePriceBdt?: number;
  ownedBookCount?: number;
  discountPercent: number;
  reduceForOwned: boolean;
  startsAt: string | null;
  endsAt: string | null;
  isFeatured: boolean;
  isEnabled: boolean;
  salesCount: number;
  revenueBdt: number;
  books: BookItem[];
}
