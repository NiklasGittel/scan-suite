import { verifyMethod } from "@/frontend/db/schema";
import { z } from "zod";

export const siteVerificationRequestSchema = z.object({
    siteId: z.uuid(),
    method: z.enum(verifyMethod.enumValues),
});

export type SiteVerificationRequestMessage = z.infer<typeof siteVerificationRequestSchema>;
