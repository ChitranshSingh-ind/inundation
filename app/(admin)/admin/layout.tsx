import { AdminNavbar } from "@/components/AdminNavbar";
import { requireAdminPage } from "@/lib/admin-auth";

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const admin = await requireAdminPage();

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#1A1A18]">
      <AdminNavbar
        adminName={admin.name ?? "Admin"}
        adminEmail={admin.email}
      />
      <main className="mx-auto max-w-6xl px-6 py-10 lg:px-8">{children}</main>
    </div>
  );
}
