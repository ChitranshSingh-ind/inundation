import { PageHeader } from "@/components/EditorialUI";
import { AdminSettingsForm } from "@/components/admin/AdminSettingsForm";
import { requireAdminPage } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const admin = await requireAdminPage();

  return (
    <div className="space-y-8">
      <PageHeader
        indexLabel="ADMIN LEDGER · 05"
        title="Admin settings."
        subtitle="Manage your administrator display name and rotate your database-stored password."
      />
      <AdminSettingsForm
        adminId={admin.id}
        adminEmail={admin.email}
        initialName={admin.name ?? "Admin"}
        hasPassword={admin.hasPassword}
      />
    </div>
  );
}
