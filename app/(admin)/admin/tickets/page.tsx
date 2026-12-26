import { PageHeader } from "@/components/EditorialUI";
import { TicketsManager } from "@/components/admin/TicketsManager";
import { requireAdminPage } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export default async function AdminTicketsPage() {
  await requireAdminPage();

  return (
    <div className="space-y-8">
      <PageHeader
        indexLabel="ADMIN LEDGER · 06"
        title="Bug tickets."
        subtitle="Review user-reported bugs, check notification channel status, update progress, and leave notes visible to reporters."
      />
      <TicketsManager />
    </div>
  );
}
