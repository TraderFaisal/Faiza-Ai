import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { userPreferences, users } from './schema.ts';
import { ensureUserProfile } from '../services/licensing/licenseEngine.ts';

export async function getOrCreateUser(uid: string, email: string, displayName?: string | null) {
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName || email.split('@')[0] || 'User',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          updatedAt: new Date(),
        },
      })
      .returning();

    const user = result[0];

    await db
      .insert(userPreferences)
      .values({
        userId: user.id,
      })
      .onConflictDoNothing({ target: userPreferences.userId });

    await ensureUserProfile(user.id);

    return user;
  } catch (error) {
    console.error('Database query failed in getOrCreateUser:', error);
    throw new Error('Failed to synchronize user account.', { cause: error });
  }
}

export async function getUserPreferencesByUserId(userId: number) {
  try {
    const rows = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.userId, userId))
      .limit(1);

    if (rows[0]) return rows[0];

    const inserted = await db
      .insert(userPreferences)
      .values({ userId })
      .onConflictDoNothing({ target: userPreferences.userId })
      .returning();

    if (inserted[0]) return inserted[0];

    const retryRows = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.userId, userId))
      .limit(1);
    return retryRows[0];
  } catch (error) {
    console.error('Database query failed in getUserPreferencesByUserId:', error);
    throw new Error('Failed to load user preferences.', { cause: error });
  }
}
