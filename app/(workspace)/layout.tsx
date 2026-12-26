import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { WorkspaceNavbar } from "@/components/WorkspaceNavbar";
import { prisma } from "@/lib/prisma";

export default async function WorkspaceLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/");
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      name: true,
      email: true,
      role: true,
      suspendedAt: true,
    },
  });

  if (!dbUser) {
    redirect("/signin?error=Default");
  }

  if (dbUser.suspendedAt) {
    redirect("/signin?error=AccessDenied");
  }

  return (
    <>
      <WorkspaceNavbar
        userName={dbUser.name ?? session.user.name ?? "Student"}
        userEmail={dbUser.email ?? session.user.email ?? ""}
        isAdmin={dbUser.role === "ADMIN"}
      />
      {children}
    </>
  );
}
