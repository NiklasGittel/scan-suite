"use client"

import { createColumnHelper } from "@tanstack/react-table"
import { type DataTableFeatures } from "@/frontend/components/DataTable"
import { type SiteListItem } from "@/frontend/db/queries/sites"
import { VERIFICATION_STATUS_FILTER_OPTIONS } from "@/frontend/features/sites/constants"
import VerificationBadge from "../VerificationBadge"

const columnHelper = createColumnHelper<DataTableFeatures, SiteListItem>()

export const siteTableColumns = columnHelper.columns([
  columnHelper.accessor("hostname", {
    header: "Hostname",
    filterFn: "includesString",
    meta: { filter: { variant: "text" } },
  }),
  columnHelper.accessor("verificationStatus", {
    header: "Status",
    filterFn: "arrHas",
    meta: {
      filter: { variant: "faceted", options: VERIFICATION_STATUS_FILTER_OPTIONS },
    },
    cell: ({ row }) => (
      <VerificationBadge
        status={row.original.verificationStatus}
        method={row.original.verificationMethod}
        failureReason={row.original.verificationFailureReason}
        verifiedAt={row.original.verificationSucceededAt}
        verificationLastChecked={row.original.verificationLastCheckedAt}
        verificationNextCheck={row.original.verificationNextCheckAt}
      />
    ),
  }),
  
  // columnHelper.display({
  //   id: "actions",
  //   header: "",
  //   cell: ({ row }) => (
  //     <div className="flex justify-end">
  //       {row.original.verificationStatus !== "verified" && <VerificationDialog site={row.original} />}
  //       <div className="invisible group-hover:visible group-focus-within:visible">
  //         <DeleteSiteDialog site={row.original} />
  //       </div>
  //     </div>
  //   )
  // }),
])
