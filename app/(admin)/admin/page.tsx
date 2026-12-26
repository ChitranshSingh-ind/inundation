import { PageHeader } from "@/components/EditorialUI";
import { OverviewDashboard } from "@/components/admin/OverviewDashboard";
import { requireAdminPage } from "@/lib/admin-auth";
import { getAdminOverviewData } from "@/lib/admin-overview";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  await requireAdminPage();
  const initialData = await getAdminOverviewData();

  return (
    <div className="space-y-8">
      <PageHeader
        indexLabel="ADMIN LEDGER · 01"
        title="Platform overview."
        subtitle="Live user counts, AI study activity, subject trends, and server health flags read directly from PostgreSQL."
      />
      <OverviewDashboard initialData={initialData} />
    </div>
  );
}
