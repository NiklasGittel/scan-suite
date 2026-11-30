import { sites, verifyMethod, findings } from "./schema";

export type Site = typeof sites.$inferSelect;
export type VerificationMethod = (typeof verifyMethod.enumValues)[number];
export type VerificationStatus = (typeof sites.$inferSelect["verificationStatus"]);
export type VerificationFailureReason = (typeof sites.$inferSelect["verificationFailureReason"]);


export type Finding = typeof findings.$inferSelect;
export type FindingSeverity = (typeof findings.$inferSelect["severity"]);
export type FindingCategory = (typeof findings.$inferSelect["category"]);
