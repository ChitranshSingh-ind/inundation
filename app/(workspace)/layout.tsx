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
    redirect("/signin?callbackUrl=/scan");
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      name: true,
      email: true,
      role: true,
      tokenVersion: true,
      suspendedAt: true,
    },
  });

  if (!dbUser) {
    redirect("/signin?error=Default");
  }

  const sessionTokenVersion =
    typeof session.user.tokenVersion === "number" ? session.user.tokenVersion : 0;
  if (sessionTokenVersion !== dbUser.tokenVersion) {
    redirect("/signin?callbackUrl=/scan");
  }

  if (dbUser.suspendedAt) {
    redirect("/signin?error=Suspended");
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
