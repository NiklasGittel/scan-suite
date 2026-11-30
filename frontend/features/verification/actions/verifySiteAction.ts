'use server';
import { revalidatePath } from 'next/cache';
import { VerifySiteInput } from '../../sites/schemas';
import type { VerifyError } from '@/frontend/features/verification/types';
import { publishSiteMsg } from '@/mq/publishers';
import { SITE_VERIFICATION_REQUESTED_RK } from '@/mq/constants';
import { markSiteVerificationRequested } from '@/frontend/db/queries/sites';

export type VerifyActionError = VerifyError | 'invalid_input' | 'site_not_found';

export type VerifyActionState = {
    success?: boolean;
    error?: VerifyActionError;
    fieldErrors?: Record<string, string[] | undefined>;
};

export async function verifySiteAction(_prev: VerifyActionState, formData: FormData): Promise<VerifyActionState> {
    try {
        console.log("Parsed form data:", Object.fromEntries(formData));

        const parsed = VerifySiteInput.safeParse(Object.fromEntries(formData));
        if (!parsed.success) return { success: false, error: 'invalid_input' };

        await markSiteVerificationRequested(parsed.data.siteId, parsed.data.method);
        await publishSiteMsg(SITE_VERIFICATION_REQUESTED_RK, parsed.data);

        revalidatePath('/');
        return { success: true };
    } catch (error) {
        console.error("Error in verifySiteAction:", error);
        return { success: false, error: 'invalid_input' };
    }
}