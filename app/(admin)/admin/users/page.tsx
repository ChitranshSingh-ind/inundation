import { PageHeader } from "@/components/EditorialUI";
import { UsersManager } from "@/components/admin/UsersManager";
import { requireAdminPage } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  await requireAdminPage();

  return (
    <div className="space-y-8">
      <PageHeader
        indexLabel="ADMIN LEDGER · 02"
        title="User directory."
        subtitle="Search accounts, review linked sign-in providers and study counts, suspend abusive accounts, or inspect individual user records."
      />
      <UsersManager />
    </div>
  );
}
