import { desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { founderMemories, founderProfiles } from '../../db/schema.ts';
import type {
  FounderMemoryCategory,
  FounderMemoryRecord,
  FounderProfileData,
} from '../../types/faiza.ts';

const OWNER_EMAIL = 'faisal.sokal55@gmail.com';

const DEFAULT_FOUNDER_PROFILE = {
  ownerEmail: OWNER_EMAIL,
  fullName: 'Faisal Ahmed',
  roleTitle: 'Creator & Founder of FAIZA AI',
  bio: 'Entrepreneur, product architect, and AI systems builder creating FAIZA AI, FAISAL Trader, ROSELA, Humaira Wear, and AI MASTERY ACADEMY.',
  primaryLanguage: 'Bengali',
  secondaryLanguage: 'English & Banglish',
  workingStyle:
    'Execution-first, detail-oriented, full-stack builder who prefers clean UI/UX, fast iteration, realistic business ROI, and zero fluff.',
  communicationPrefs:
    'Respond naturally in conversational Bengali by default (or match English/Banglish), give crisp high-signal technical and strategic advice.',
};

const STARTER_FOUNDER_MEMORIES: Array<{
  category: FounderMemoryCategory;
  title: string;
  content: string;
  projectKey: string;
}> = [
  {
    category: 'PROJECT',
    title: 'FAIZA AI — Flagship AI Companion & Android Assistant',
    content:
      'Personal emotionally-aware feminine AI companion, voice-first HUD, Android floating overlay assistant, Trading Vision, Business Brain, and Islamic Intelligence platform.',
    projectKey: 'FAIZA AI',
  },
  {
    category: 'PROJECT',
    title: 'FAISAL Trader / FSL Trader — Trading Intelligence Brand',
    content:
      'Faisal Ahmed’s algorithmic price-action and market structure trading brand focused on disciplined rule-based confluence, liquidity sweeps, and risk management.',
    projectKey: 'FAISAL Trader / FSL Trader',
  },
  {
    category: 'PROJECT',
    title: 'ROSELA — Lifestyle & Fragrance Commerce Venture',
    content:
      'Brand and commerce initiative focused on premium curated lifestyle products, conversion-driven storytelling, and sustainable repeat-customer growth.',
    projectKey: 'ROSELA',
  },
  {
    category: 'PROJECT',
    title: 'Humaira Wear — Modest Fashion & Apparel Brand',
    content:
      'Apparel and fashion venture focused on quality fabric sourcing, clean e-commerce / F-commerce funnel execution, unit economics, and customer trust.',
    projectKey: 'Humaira Wear',
  },
  {
    category: 'PROJECT',
    title: 'AI MASTERY ACADEMY — AI & Digital Skills Education',
    content:
      'Educational platform empowering learners in Bangladesh and globally to master practical AI tools, prompt engineering, automation, and digital entrepreneurship.',
    projectKey: 'AI MASTERY ACADEMY',
  },
];

let seededFounderOnce = false;

export async function ensureFounderBrainSeeded(): Promise<void> {
  if (seededFounderOnce) return;
  try {
    const existingProfiles = await db
      .select({ id: founderProfiles.id })
      .from(founderProfiles)
      .where(eq(founderProfiles.ownerEmail, OWNER_EMAIL))
      .limit(1);

    if (existingProfiles.length === 0) {
      await db
        .insert(founderProfiles)
        .values(DEFAULT_FOUNDER_PROFILE)
        .onConflictDoNothing({ target: founderProfiles.ownerEmail });
    }

    const existingMemories = await db
      .select({ id: founderMemories.id })
      .from(founderMemories)
      .limit(1);

    if (existingMemories.length === 0) {
      await db.insert(founderMemories).values(
        STARTER_FOUNDER_MEMORIES.map((m) => ({
          category: m.category,
          title: m.title,
          content: m.content,
          projectKey: m.projectKey,
          source: 'FOUNDER_SEED',
          confidence: 100,
          approved: true,
          isEnabled: true,
        }))
      );
    }

    seededFounderOnce = true;
  } catch (err) {
    console.error('Founder brain seed notice:', err);
  }
}

function toSafeProfile(row: typeof founderProfiles.$inferSelect): FounderProfileData {
  return {
    ownerEmail: row.ownerEmail,
    fullName: row.fullName,
    roleTitle: row.roleTitle,
    bio: row.bio,
    primaryLanguage: row.primaryLanguage,
    secondaryLanguage: row.secondaryLanguage,
    workingStyle: row.workingStyle,
    communicationPrefs: row.communicationPrefs,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toSafeMemory(row: typeof founderMemories.$inferSelect): FounderMemoryRecord {
  return {
    id: row.id,
    category: (row.category as FounderMemoryCategory) || 'PROJECT',
    title: row.title,
    content: row.content,
    projectKey: row.projectKey ?? null,
    source: row.source,
    confidence: row.confidence,
    approved: row.approved,
    isEnabled: row.isEnabled,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getFounderBrainData(): Promise<{
  profile: FounderProfileData;
  memories: FounderMemoryRecord[];
}> {
  await ensureFounderBrainSeeded();
  const [[profileRow], memoryRows] = await Promise.all([
    db
      .select()
      .from(founderProfiles)
      .where(eq(founderProfiles.ownerEmail, OWNER_EMAIL))
      .limit(1),
    db.select().from(founderMemories).orderBy(desc(founderMemories.updatedAt)).limit(150),
  ]);

  const profile = profileRow
    ? toSafeProfile(profileRow)
    : { ...DEFAULT_FOUNDER_PROFILE, updatedAt: new Date().toISOString() };

  return {
    profile,
    memories: memoryRows.map(toSafeMemory),
  };
}

export async function getActiveFounderBrainContext(): Promise<{
  profile: FounderProfileData;
  memories: FounderMemoryRecord[];
}> {
  const data = await getFounderBrainData();
  return {
    profile: data.profile,
    memories: data.memories.filter((m) => m.approved && m.isEnabled),
  };
}

export async function updateFounderProfile(
  patch: Partial<Omit<FounderProfileData, 'ownerEmail' | 'updatedAt'>>
): Promise<FounderProfileData> {
  await ensureFounderBrainSeeded();
  const [existing] = await db
    .select()
    .from(founderProfiles)
    .where(eq(founderProfiles.ownerEmail, OWNER_EMAIL))
    .limit(1);

  const nextValues = {
    fullName:
      typeof patch.fullName === 'string' && patch.fullName.trim()
        ? patch.fullName.trim().slice(0, 100)
        : existing?.fullName || DEFAULT_FOUNDER_PROFILE.fullName,
    roleTitle:
      typeof patch.roleTitle === 'string' && patch.roleTitle.trim()
        ? patch.roleTitle.trim().slice(0, 140)
        : existing?.roleTitle || DEFAULT_FOUNDER_PROFILE.roleTitle,
    bio:
      typeof patch.bio === 'string'
        ? patch.bio.trim().slice(0, 2000)
        : existing?.bio ?? DEFAULT_FOUNDER_PROFILE.bio,
    primaryLanguage:
      typeof patch.primaryLanguage === 'string' && patch.primaryLanguage.trim()
        ? patch.primaryLanguage.trim().slice(0, 60)
        : existing?.primaryLanguage || DEFAULT_FOUNDER_PROFILE.primaryLanguage,
    secondaryLanguage:
      typeof patch.secondaryLanguage === 'string' && patch.secondaryLanguage.trim()
        ? patch.secondaryLanguage.trim().slice(0, 100)
        : existing?.secondaryLanguage || DEFAULT_FOUNDER_PROFILE.secondaryLanguage,
    workingStyle:
      typeof patch.workingStyle === 'string'
        ? patch.workingStyle.trim().slice(0, 2000)
        : existing?.workingStyle ?? DEFAULT_FOUNDER_PROFILE.workingStyle,
    communicationPrefs:
      typeof patch.communicationPrefs === 'string'
        ? patch.communicationPrefs.trim().slice(0, 2000)
        : existing?.communicationPrefs ?? DEFAULT_FOUNDER_PROFILE.communicationPrefs,
    updatedAt: new Date(),
  };

  const [saved] = await db
    .insert(founderProfiles)
    .values({
      ownerEmail: OWNER_EMAIL,
      ...nextValues,
    })
    .onConflictDoUpdate({
      target: founderProfiles.ownerEmail,
      set: nextValues,
    })
    .returning();

  return toSafeProfile(saved);
}

const VALID_CATEGORIES: FounderMemoryCategory[] = [
  'PROJECT',
  'GOAL',
  'PREFERENCE',
  'STYLE',
  'KNOWLEDGE',
  'DECISION',
];

export async function createFounderMemory(params: {
  category?: string;
  title: string;
  content: string;
  projectKey?: string | null;
  source?: string;
  confidence?: number;
  approved?: boolean;
  isEnabled?: boolean;
}): Promise<FounderMemoryRecord> {
  const title = params.title.trim().slice(0, 160);
  const content = params.content.trim().slice(0, 4000);
  if (!title || !content) {
    throw new Error('Title and memory content are required.');
  }
  const catRaw = String(params.category || 'PROJECT').toUpperCase() as FounderMemoryCategory;
  const category: FounderMemoryCategory = VALID_CATEGORIES.includes(catRaw) ? catRaw : 'PROJECT';

  const [created] = await db
    .insert(founderMemories)
    .values({
      category,
      title,
      content,
      projectKey: params.projectKey?.trim() ? params.projectKey.trim().slice(0, 100) : null,
      source: params.source?.trim() ? params.source.trim().slice(0, 60) : 'MANUAL',
      confidence:
        params.confidence !== undefined && Number.isFinite(Number(params.confidence))
          ? Math.min(100, Math.max(1, Math.round(Number(params.confidence))))
          : 100,
      approved: params.approved !== false,
      isEnabled: params.isEnabled !== false,
    })
    .returning();

  return toSafeMemory(created);
}

export async function updateFounderMemory(
  id: string,
  patch: {
    category?: string;
    title?: string;
    content?: string;
    projectKey?: string | null;
    approved?: boolean;
    isEnabled?: boolean;
    confidence?: number;
  }
): Promise<FounderMemoryRecord> {
  const updates: Partial<typeof founderMemories.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (typeof patch.category === 'string') {
    const upper = patch.category.toUpperCase() as FounderMemoryCategory;
    if (VALID_CATEGORIES.includes(upper)) updates.category = upper;
  }
  if (typeof patch.title === 'string' && patch.title.trim()) {
    updates.title = patch.title.trim().slice(0, 160);
  }
  if (typeof patch.content === 'string' && patch.content.trim()) {
    updates.content = patch.content.trim().slice(0, 4000);
  }
  if (patch.projectKey !== undefined) {
    updates.projectKey = patch.projectKey?.trim() ? patch.projectKey.trim().slice(0, 100) : null;
  }
  if (typeof patch.approved === 'boolean') updates.approved = patch.approved;
  if (typeof patch.isEnabled === 'boolean') updates.isEnabled = patch.isEnabled;
  if (patch.confidence !== undefined && Number.isFinite(Number(patch.confidence))) {
    updates.confidence = Math.min(100, Math.max(1, Math.round(Number(patch.confidence))));
  }

  const [updated] = await db
    .update(founderMemories)
    .set(updates)
    .where(eq(founderMemories.id, id))
    .returning();

  if (!updated) throw new Error('Founder memory item not found.');
  return toSafeMemory(updated);
}

export async function deleteFounderMemory(id: string): Promise<boolean> {
  const [deleted] = await db
    .delete(founderMemories)
    .where(eq(founderMemories.id, id))
    .returning();
  return Boolean(deleted);
}
