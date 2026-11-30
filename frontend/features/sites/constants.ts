import { BadgeCheck, BadgeInfo, BadgeQuestionMark, BadgeX, FileCodeIcon, GlobeIcon, TagIcon, type LucideIcon } from "lucide-react";
import type { VerificationFailureReason, VerificationMethod, VerificationStatus } from "@/frontend/db/types";

type BadgeVariant = "default" | "secondary" | "destructive" | "orange" | "warning" | "info" | "outline" | "ghost";

export const VERIFICATION_STATUS_META: Record<VerificationStatus, { label: string; variant: BadgeVariant }> = {
    unverified: { label: "Unverified", variant: "warning" },
    pending: { label: "Pending", variant: "secondary" },
    verified: { label: "Verified", variant: "default" },
    failed: { label: "Failed", variant: "destructive" },
};

export const VERIFICATION_STATUS_ICON: Record<VerificationStatus, LucideIcon> = {
    unverified: BadgeInfo,
    pending: BadgeQuestionMark,
    verified: BadgeCheck,
    failed: BadgeX,
};

export const VERIFICATION_STATUS_FILTER_OPTIONS = Object.entries(VERIFICATION_STATUS_META).map(
    ([value, { label }]) => ({ value, label }),
);

export const VERIFICATION_METHOD_META: Record<VerificationMethod, { label: string; Icon: LucideIcon }> = {
    dns: { label: "DNS", Icon: GlobeIcon },
    file: { label: "File", Icon: FileCodeIcon },
    meta: { label: "Meta tag", Icon: TagIcon },
};

export const VERIFICATION_FAILURE_REASON_LABEL: Record<NonNullable<VerificationFailureReason>, string> = {
    not_found: "Record not found",
    wrong_token: "Token doesn't match",
    other: "Unknown error",
};
