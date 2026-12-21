import { redirect } from "next/navigation";
import { WorkspaceNavbar } from "@/components/WorkspaceNavbar";
import { getServerSession } from "@/lib/auth";

export default async function WorkspaceLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getServerSession();

  if (!session) {
    redirect("/signin");
  }

  return (
    <>
      <WorkspaceNavbar userName={session.name} userEmail={session.email} />
      {children}
    </>
  );
}
