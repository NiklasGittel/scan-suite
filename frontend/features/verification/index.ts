import { VerificationMethod, VerificationFailureReason } from '@/frontend/db/types';
import { fetchTokensFromDns } from './dns';
import { fetchTokensFromFile } from './file';
import { fetchTokensFromMeta } from './meta';
import type { Site } from '@/frontend/db/types';

const fetchers: Record<VerificationMethod, (hostname: string) => Promise<string[] | null>> = {
    dns: fetchTokensFromDns,
    file: fetchTokensFromFile,
    meta: fetchTokensFromMeta,
};

type VerificationResult =
    | { success: true }
    | { success: false; reason: VerificationFailureReason };

export const verifySite = async (site: Pick<Site, 'hostname' | 'verificationToken'>, method: VerificationMethod): Promise<VerificationResult> => {
    const tokens = await fetchers[method](site.hostname);
    if (!tokens) return { success: false, reason: 'other' };
    if (tokens.length === 0) return { success: false, reason: 'not_found' };
    if (!tokens.includes(site.verificationToken)) return { success: false, reason: 'wrong_token' };
    return { success: true };
};
