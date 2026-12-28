import { AdminNavbar } from "@/components/AdminNavbar";
import { requireAdminPage } from "@/lib/admin-auth";

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const admin = await requireAdminPage();

  return (
    <div className="min-h-screen bg-paper text-ink">
      <AdminNavbar
        adminName={admin.name ?? "Admin"}
        adminEmail={admin.email}
      />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-6 py-10 lg:px-8 focus:outline-none">{children}</main>
    </div>
  );
}
