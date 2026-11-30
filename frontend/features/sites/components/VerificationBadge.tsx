import { Badge } from "@/frontend/components/ui/badge";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/frontend/components/ui/hover-card";
import type { VerificationFailureReason, VerificationMethod, VerificationStatus } from "@/frontend/db/types";
import {
    VERIFICATION_FAILURE_REASON_LABEL,
    VERIFICATION_METHOD_META,
    VERIFICATION_STATUS_ICON,
    VERIFICATION_STATUS_META,
} from "@/frontend/features/sites/constants";
import { formatDateTime } from "@/lib/format";

interface VerificationBadgeProps {
    status: VerificationStatus;
    method?: VerificationMethod | null;
    failureReason?: VerificationFailureReason | null;
    verificationLastChecked?: Date | null;
    verifiedAt?: Date | null;
    verificationNextCheck?: Date | null;
}

const fmt = (v?: Date | string | null) => (v instanceof Date ? formatDateTime(v) : v ?? "-");

const DetailDiv = ({ label, value }: { label: string, value?: Date | string | null }) => (
    <div className="mt-1 text-xs text-muted-foreground">{label}: {fmt(value)}</div>
);

const MethodDetail = ({ method }: VerificationBadgeProps) => (
    <DetailDiv label="Method" value={method ? VERIFICATION_METHOD_META[method].label : null} />
);

const FailedDetails = ({ failureReason, verificationLastChecked }: VerificationBadgeProps) => (
    <>
        <DetailDiv label="Failure reason" value={failureReason ? VERIFICATION_FAILURE_REASON_LABEL[failureReason] : null} />
        <DetailDiv label="Last checked" value={verificationLastChecked} />
    </>
);

const PendingDetails = (props: VerificationBadgeProps) => (
    <>
        <MethodDetail {...props} />
        <DetailDiv label="Last checked" value={props.verificationLastChecked} />
        <DetailDiv label="Next check" value={props.verificationNextCheck} />
    </>
);

const VerifiedDetails = (props: VerificationBadgeProps) => (
    <>
        <MethodDetail {...props} />
        <DetailDiv label="Verified at" value={props.verifiedAt} />
    </>
);

const UnverifiedDetails = (props: VerificationBadgeProps) => (
    <div className="mt-1 text-xs text-muted-foreground">
        Verification not started.
    </div>
);

const VerificationDetails: Record<VerificationStatus, React.FC<VerificationBadgeProps>> = {
    failed: FailedDetails,
    verified: VerifiedDetails,
    pending: PendingDetails,
    unverified: UnverifiedDetails
};

const VerificationBadge = (props: VerificationBadgeProps) => {
    const Icon = VERIFICATION_STATUS_ICON[props.status];
    const { label, variant } = VERIFICATION_STATUS_META[props.status];

    const DetailsComponent = VerificationDetails[props.status];

    return (
        <HoverCard>
            <HoverCardTrigger delay={100} closeDelay={200}>
                <Badge variant={variant}><Icon data-icon="inline-start" />{label}</Badge>
            </HoverCardTrigger>
            <HoverCardContent>
                <div className="font-semibold">Verification details</div>
                <DetailsComponent {...props} />
            </HoverCardContent>
        </HoverCard>
    );
};


export default VerificationBadge;
