import { PageHeader } from "@/components/EditorialUI";
import { AuditLogViewer } from "@/components/admin/AuditLogViewer";
import { requireAdminPage } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export default async function AdminAuditPage() {
  await requireAdminPage();

  return (
    <div className="space-y-8">
      <PageHeader
        indexLabel="ADMIN LEDGER · 04"
        title="Audit log."
        subtitle="Chronological record of every suspension, role change, password rotation, user deletion, and content moderation event."
      />
      <AuditLogViewer />
    </div>
  );
}
