import { sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  bookCategories,
  bookGatewaySettings,
  bookHomepageSections,
  bookRecommendationConfigs,
  bookSeoSettings,
  bookStoreSettings,
  bookSubscriptionPlans,
} from '../../db/schema.ts';
import { ensureBookStorageDirs } from './storageService.ts';
import { ensureBackupDir } from './bulkAndBackupService.ts';

const DEFAULT_CATEGORIES = [
  { name: 'Islamic Books', slug: 'islamic-books', description: 'Quranic reflections, seerah, fiqh, and spiritual classics.' },
  { name: 'Bengali Novels', slug: 'bengali-novels', description: 'Contemporary and timeless Bengali fiction and literature.' },
  { name: 'English Novels', slug: 'english-novels', description: 'Acclaimed English fiction, classics, and literary works.' },
  { name: 'Psychology', slug: 'psychology', description: 'Behavioral science, mindset, emotional clarity, and habits.' },
  { name: 'Self Development', slug: 'self-development', description: 'Productivity, focus, communication, and personal mastery.' },
  { name: 'Business', slug: 'business', description: 'Strategy, leadership, finance, and sustainable business building.' },
  { name: 'Entrepreneurship', slug: 'entrepreneurship', description: 'Startup playbooks, product thinking, and founder memoirs.' },
  { name: 'Education', slug: 'education', description: 'Academic guides, study techniques, and exam preparation.' },
  { name: 'Science & Technology', slug: 'science-technology', description: 'Computing, physics, AI, engineering, and discovery.' },
  { name: 'History', slug: 'history', description: 'Bengal heritage, Islamic history, and world civilizations.' },
  { name: 'Biography', slug: 'biography', description: 'Inspiring lives of scholars, leaders, and innovators.' },
  { name: 'Poetry', slug: 'poetry', description: 'Bengali and international verse collections.' },
  { name: 'Thriller', slug: 'thriller', description: 'Mystery, detective stories, and psychological suspense.' },
  { name: 'Romance', slug: 'romance', description: 'Heartfelt contemporary and classic romantic fiction.' },
  { name: 'Children Books', slug: 'children-books', description: 'Illustrated stories, fables, and learning books for young readers.' },
  { name: 'Other', slug: 'other', description: 'Essays, references, and curated special editions.' },
];

// Manual Payment ONLY by default per owner requirement — auto gateways disabled
const DEFAULT_GATEWAYS = [
  { gateway: 'manual', displayLabel: 'Manual Send Money (bKash / Nagad / Rocket / Bank)', mode: 'production', isEnabled: true },
  { gateway: 'sslcommerz', displayLabel: 'SSLCommerz Auto Gateway (Disabled)', mode: 'sandbox', isEnabled: false },
  { gateway: 'bkash', displayLabel: 'bKash Auto Checkout (Disabled)', mode: 'sandbox', isEnabled: false },
  { gateway: 'nagad', displayLabel: 'Nagad Auto Gateway (Disabled)', mode: 'sandbox', isEnabled: false },
  { gateway: 'rocket', displayLabel: 'Rocket Auto Gateway (Disabled)', mode: 'sandbox', isEnabled: false },
];

const DEFAULT_HOME_SECTIONS = [
  { sectionKey: 'flash_sale', sectionType: 'flash_sale', title: 'Flash Sale', subtitle: 'Limited-time discounts verified on the server.', layoutMode: 'grid', visibleCount: 4, sortOrder: 0, isEnabled: true },
  { sectionKey: 'daily_deals', sectionType: 'daily_deals', title: 'Daily Deals', subtitle: 'Fresh curated picks for today.', layoutMode: 'grid', visibleCount: 4, sortOrder: 1, isEnabled: true },
  { sectionKey: 'recommended', sectionType: 'recommended', title: 'Recommended For You', subtitle: 'Tailored from your reading interests and categories.', layoutMode: 'grid', visibleCount: 4, sortOrder: 2, isEnabled: true },
  { sectionKey: 'bundles', sectionType: 'bundles', title: 'Curated Book Bundles', subtitle: 'Save more with multi-book editorial collections.', layoutMode: 'grid', visibleCount: 3, sortOrder: 3, isEnabled: true },
  { sectionKey: 'featured', sectionType: 'featured', title: 'Featured Editions', subtitle: 'Handpicked highlights from FAIZA BOOKS.', layoutMode: 'grid', visibleCount: 8, sortOrder: 4, isEnabled: true, collectionSlug: 'featured' },
  { sectionKey: 'bestselling', sectionType: 'bestselling', title: 'Bestselling Books', subtitle: 'Most loved editions by readers across Bangladesh.', layoutMode: 'grid', visibleCount: 8, sortOrder: 5, isEnabled: true, collectionSlug: 'bestseller' },
  { sectionKey: 'trending', sectionType: 'trending', title: 'Trending Now', subtitle: 'Rising reads capturing attention this week.', layoutMode: 'grid', visibleCount: 8, sortOrder: 6, isEnabled: true, collectionSlug: 'trending' },
  { sectionKey: 'free', sectionType: 'free', title: 'Free Library', subtitle: 'Read and learn at no cost.', layoutMode: 'grid', visibleCount: 8, sortOrder: 7, isEnabled: true, collectionSlug: 'free' },
];

const DEFAULT_REC_CONFIGS = [
  { sectionKey: 'for_you', title: 'Recommended For You', sourceType: 'hybrid', sortOrder: 0 },
  { sectionKey: 'because_read', title: 'Because You Read', sourceType: 'history', sortOrder: 1 },
  { sectionKey: 'similar', title: 'Similar Books', sourceType: 'category', sortOrder: 2 },
  { sectionKey: 'next_favorite', title: 'Your Next Favorite Book', sourceType: 'popular', sortOrder: 3 },
  { sectionKey: 'trending_categories', title: 'Trending In Your Categories', sourceType: 'trending', sortOrder: 4 },
];

export async function bootstrapFaizaBooksData(): Promise<void> {
  ensureBookStorageDirs();
  ensureBackupDir();

  // Seed default 16 categories idempotently
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(bookCategories);

  if (Number(count) === 0) {
    for (let i = 0; i < DEFAULT_CATEGORIES.length; i += 1) {
      const cat = DEFAULT_CATEGORIES[i];
      await db
        .insert(bookCategories)
        .values({
          name: cat.name,
          slug: cat.slug,
          description: cat.description,
          sortOrder: i,
          isActive: true,
        })
        .onConflictDoNothing();
    }
  }

  for (const gw of DEFAULT_GATEWAYS) {
    await db
      .insert(bookGatewaySettings)
      .values({
        gateway: gw.gateway,
        displayLabel: gw.displayLabel,
        mode: gw.mode,
        isEnabled: gw.isEnabled,
        merchantNumber: '',
        instructions:
          gw.gateway === 'manual'
            ? 'Send Money to our bKash, Nagad, or Rocket number (configure in Admin → Payments), then submit your Sender Number and Transaction ID (TrxID). Access unlocks after admin approval.'
            : '',
      })
      .onConflictDoNothing();
  }

  await db
    .insert(bookStoreSettings)
    .values({
      id: 'default',
      storeName: 'FAIZA BOOKS',
      tagline: 'Curated Digital Bookstore for Bangladesh',
      supportEmail: '',
      supportPhone: '',
      watermarkEnabled: true,
      allowGuestPreview: true,
      globalPreviewPageLimit: 2,
      manualPaymentsOnly: true,
    })
    .onConflictDoNothing();

  for (const sec of DEFAULT_HOME_SECTIONS) {
    await db.insert(bookHomepageSections).values(sec).onConflictDoNothing();
  }

  for (const rec of DEFAULT_REC_CONFIGS) {
    await db.insert(bookRecommendationConfigs).values(rec).onConflictDoNothing();
  }

  await db.insert(bookSeoSettings).values({ id: 'default' }).onConflictDoNothing();

  // Editable Bookstore-Only membership templates (disabled until admin sets BDT price & enables)
  await db
    .insert(bookSubscriptionPlans)
    .values([
      {
        code: 'books_monthly',
        name: 'FAIZA BOOKS Monthly Reader',
        billingCycle: 'monthly',
        durationDays: 30,
        priceBdt: 0,
        originalPriceBdt: 0,
        description: 'Bookstore-only monthly reading pass. Does NOT unlock FAIZA AI chat/voice/studios.',
        benefitsJson: [
          'Access to admin-selected membership books',
          'Member-only discounts on eligible titles',
          'Enhanced smart reading & streak tracking',
        ],
        memberDiscountPercent: 10,
        accessScope: 'all_marked',
        isEnabled: false,
      },
      {
        code: 'books_yearly',
        name: 'FAIZA BOOKS Yearly Reader',
        billingCycle: 'yearly',
        durationDays: 365,
        priceBdt: 0,
        originalPriceBdt: 0,
        description: 'Bookstore-only annual reading pass. Does NOT unlock FAIZA AI chat/voice/studios.',
        benefitsJson: [
          'Full year access to membership-included books',
          'Priority member-only discounts & bundles',
          'Enhanced reading stats, quotes & offline mode',
        ],
        memberDiscountPercent: 15,
        accessScope: 'all_marked',
        isEnabled: false,
      },
    ])
    .onConflictDoNothing();
}
