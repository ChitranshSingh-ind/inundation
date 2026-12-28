import { notFound } from "next/navigation";
import { PageHeader } from "@/components/EditorialUI";
import { UserDetailPanel } from "@/components/admin/UserDetailPanel";
import { requireAdminPage } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { parseStoredScanPayload } from "@/lib/study-types";

export const dynamic = "force-dynamic";

interface UserDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminUserDetailPage({ params }: UserDetailPageProps) {
  const admin = await requireAdminPage();
  const { id } = await params;

  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      lastSignInAt: true,
      role: true,
      quotaExempt: true,
      suspendedAt: true,
      passwordHash: true,
      createdAt: true,
      updatedAt: true,
      accounts: { select: { provider: true, createdAt: true } },
      _count: {
        select: {
          scanAnalyses: true,
          practiceTests: true,
          gradedAttempts: true,
          scheduleItems: true,
        },
      },
      scanAnalyses: {
        take: 15,
        orderBy: { createdAt: "desc" },
        select: { id: true, subject: true, topics: true, createdAt: true },
      },
      practiceTests: {
        take: 15,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          subject: true,
          difficulty: true,
          totalMarks: true,
          createdAt: true,
        },
      },
      gradedAttempts: {
        take: 15,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          paperTitle: true,
          score: true,
          total: true,
          createdAt: true,
        },
      },
      scheduleItems: {
        take: 25,
        orderBy: { startTime: "asc" },
        select: {
          id: true,
          title: true,
          category: true,
          startTime: true,
          endTime: true,
          priority: true,
        },
      },
    },
  });

  if (!user) {
    notFound();
  }

  return (
    <div className="space-y-8">
      <PageHeader
        indexLabel="ADMIN LEDGER · USER RECORD"
        title={user.name ?? "User account."}
        subtitle={`Inspect and moderate ${user.email}. All changes are recorded in the admin audit log.`}
      />
      <UserDetailPanel
        initialUser={{
          id: user.id,
          name: user.name,
          email: user.email,
          emailVerified: user.emailVerified?.toISOString() ?? null,
          lastSignInAt: user.lastSignInAt?.toISOString() ?? null,
          role: user.role,
          quotaExempt: user.quotaExempt,
          suspendedAt: user.suspendedAt?.toISOString() ?? null,
          hasPassword: Boolean(user.passwordHash),
          providers: user.accounts.map((a) => ({
            provider: a.provider,
            linkedAt: a.createdAt.toISOString(),
          })),
          counts: {
            scans: user._count.scanAnalyses,
            tests: user._count.practiceTests,
            grades: user._count.gradedAttempts,
            schedule: user._count.scheduleItems,
          },
          scanAnalyses: user.scanAnalyses.map((s) => ({
            id: s.id,
            subject: s.subject,
            topicCount: parseStoredScanPayload(s.topics, s.subject).topics.length,
            createdAt: s.createdAt.toISOString(),
          })),
          practiceTests: user.practiceTests.map((t) => ({
            ...t,
            createdAt: t.createdAt.toISOString(),
          })),
          gradedAttempts: user.gradedAttempts.map((g) => ({
            ...g,
            createdAt: g.createdAt.toISOString(),
          })),
          scheduleItems: user.scheduleItems,
          createdAt: user.createdAt.toISOString(),
          updatedAt: user.updatedAt.toISOString(),
        }}
        isSelf={user.id === admin.id}
      />
    </div>
  );
}
