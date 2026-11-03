import 'server-only';
import { db } from '../index';
import { sites } from '../schema';
import { eq, and, lt, sql, isNotNull, desc } from 'drizzle-orm';
import { VerificationMethod, VerificationFailureReason } from '../types';

export const getSites = async () => {
  return db.select({
    id: sites.id,
    hostname: sites.hostname,
    verificationStatus: sites.verificationStatus,
    verificationMethod: sites.verificationMethod,
    verificationSucceededAt: sites.verificationSucceededAt,
    verificationLastCheckedAt: sites.verificationLastCheckedAt,
    verificationNextCheckAt: sites.verificationNextCheckAt,
    verificationFailureReason: sites.verificationFailureReason,
    createdAt: sites.createdAt,
  }).from(sites).orderBy(desc(sites.createdAt));
}

export const getSite = async (siteId: string) => {
  const [site] = await db
    .select()
    .from(sites)
    .where(eq(sites.id, siteId));
  return site ?? null;
}

export const deleteSite = async (siteId: string) => {
  try {
    await db.delete(sites)
      .where(eq(sites.id, siteId));
  } catch (error) {
    console.error(error);
    throw error;
  }
};

export const createSite = async (hostname: string) => {
  const [site] = await db
    .insert(sites)
    .values({ hostname })
    .onConflictDoNothing({ target: sites.hostname })
    .returning({ id: sites.id });
  return site ?? null;
}

export const markSiteVerified = async (siteId: string, method: VerificationMethod) => {
  await db.update(sites)
    .set({ verificationStatus: 'verified', verificationMethod: method, verificationSucceededAt: new Date(), verificationLastCheckedAt: new Date(), verificationAttempts: 0, verificationNextCheckAt: null, verificationFailureReason: null })
    .where(eq(sites.id, siteId));
}

export const markSiteVerificationRequested = async (siteId: string, method: VerificationMethod) => {
  await db.update(sites)
    .set({ verificationStatus: 'pending', verificationMethod: method, verificationLastCheckedAt: null, verificationAttempts: 0, verificationNextCheckAt: new Date(), verificationFailureReason: null })
    .where(eq(sites.id, siteId));
}


export const markSiteVerificationFailed = async (siteId: string, reason: VerificationFailureReason) => {
  await db.update(sites)
    .set({ verificationStatus: 'failed', verificationFailureReason: reason, verificationLastCheckedAt: new Date() , verificationAttempts: 0 , verificationNextCheckAt: null })
    .where(eq(sites.id, siteId));
};

export const markSiteChecked = async (siteId: string, nextCheckAt: Date, method: VerificationMethod) => {
  await db.update(sites)
    .set({ verificationAttempts: sql`${sites.verificationAttempts} + 1`, verificationNextCheckAt: nextCheckAt, verificationLastCheckedAt: new Date(), verificationStatus: 'pending', verificationMethod: method, verificationFailureReason: null })
    .where(eq(sites.id, siteId));
};

export const getSitesDueForVerification = async (limit = 200) =>
  db.select({
    id: sites.id,
    hostname: sites.hostname,
    verificationToken: sites.verificationToken,
    verificationMethod: sites.verificationMethod,
    verificationNextCheckAt: sites.verificationNextCheckAt,
    verificationAttempts: sites.verificationAttempts,
  })
    .from(sites)
    .where(and(
      eq(sites.verificationStatus, 'pending'),
      lt(sites.verificationNextCheckAt, sql`now()`),
      isNotNull(sites.verificationMethod)
    ))
    .limit(limit);


export type SiteListItem = Awaited<ReturnType<typeof getSites>>[number];
export type SiteDueForVerification = Awaited<ReturnType<typeof getSitesDueForVerification>>[number];