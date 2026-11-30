import { Suspense } from "react"
import VerificationDialog from "@/frontend/features/verification/components/VerificationDialog"
import { notFound } from "next/navigation"
import { getSite } from "@/frontend/db/queries/sites"
import { SiteDetails } from "@/frontend/features/sites/components/SiteDetails"
import { getFindingsForSite } from "@/frontend/db/queries/findings"
import { FindingsTable, FindingsTableSkeleton } from "@/frontend/features/findings/components/FindingsTable"
import { DynamicSegmentLabler } from "@/frontend/components/BreadCrump/DynamicSegmentLabler"

const SiteFindings = async ({ id }: { id: string }) => {
    const findings = await getFindingsForSite(id)

    return <FindingsTable findings={findings} />
}

export default async ({ params }: { params: Promise<{ id: string }> }) => {
    const { id } = await params
    const site = await getSite(id)
    if (!site) notFound()

    return (
        <div className="flex flex-1 px-6">
            <div className="flex w-full max-w-full min-w-0 flex-col gap-4 text-sm">
                <DynamicSegmentLabler segment={id} label={site.hostname} />
                <h1 className="text-3xl font-bold">{site.hostname}</h1>
                <SiteDetails site={site} />
                <Suspense fallback={<FindingsTableSkeleton />}>
                    <SiteFindings id={id} />
                    <VerificationDialog site={site} />
                </Suspense>
            </div>
        </div>
    )
}
