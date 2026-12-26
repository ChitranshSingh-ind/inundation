import { PageHeader } from "@/components/EditorialUI";
import { ActivityInspector } from "@/components/admin/ActivityInspector";
import { requireAdminPage } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export default async function AdminActivityPage() {
  await requireAdminPage();

  return (
    <div className="space-y-8">
      <PageHeader
        indexLabel="ADMIN LEDGER · 03"
        title="Content & AI activity."
        subtitle="Preview and moderate generated paper analyses, custom practice tests, and graded answer sheets across all accounts."
      />
      <ActivityInspector />
    </div>
  );
}
