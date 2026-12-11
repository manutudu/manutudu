import { eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { userProfiles, users } from '../db/schema.ts';

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string
) {
  try {
    const normalizedEmail = email.trim().toLowerCase();
    const envAdmin = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const defaultName = displayName?.trim() || normalizedEmail.split('@')[0] || 'Learner';

    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    let userRecord = existing[0];

    if (!userRecord) {
      let initialRole = 'user';
      if (envAdmin && normalizedEmail === envAdmin) {
        initialRole = 'super_admin';
      } else {
        const adminCountResult = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(users)
          .where(eq(users.role, 'super_admin'));
        if ((adminCountResult[0]?.count ?? 0) === 0) {
          initialRole = 'super_admin';
        }
      }

      const inserted = await db
        .insert(users)
        .values({
          uid,
          email: normalizedEmail,
          displayName: defaultName,
          role: initialRole,
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            email: normalizedEmail,
            updatedAt: new Date(),
          },
        })
        .returning();
      userRecord = inserted[0];
    } else if (envAdmin && normalizedEmail === envAdmin && userRecord.role !== 'super_admin') {
      const updated = await db
        .update(users)
        .set({ role: 'super_admin', updatedAt: new Date() })
        .where(eq(users.id, userRecord.id))
        .returning();
      userRecord = updated[0];
    }

    await db
      .insert(userProfiles)
      .values({ userId: userRecord.id })
      .onConflictDoNothing({ target: userProfiles.userId });

    return userRecord;
  } catch (error) {
    console.error('Database query failed in getOrCreateUser:', error);
    throw new Error('Failed to synchronize user account.', { cause: error });
  }
}

export async function getUserByUid(uid: string) {
  try {
    const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database query failed in getUserByUid:', error);
    throw new Error('Database query failed.', { cause: error });
  }
}
