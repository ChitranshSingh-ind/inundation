import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { WorkspaceNavbar } from "@/components/WorkspaceNavbar";

export default async function WorkspaceLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/");
  }

  return (
    <>
      <WorkspaceNavbar
        userName={session.user.name ?? "Student"}
        userEmail={session.user.email ?? ""}
      />
      {children}
    </>
  );
}
