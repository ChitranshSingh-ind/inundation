import { SignUpForm } from "@/components/SignUpForm";
import { isSafeRelativePath } from "@/lib/admin-auth";

export const metadata = {
  title: "Create Account — Inundation",
  description: "Create a private student account on Inundation.",
};

interface SignUpPageProps {
  searchParams: Promise<{ callbackUrl?: string }>;
}

export default async function SignUpPage({ searchParams }: SignUpPageProps) {
  const params = await searchParams;
  const safeCallbackUrl = isSafeRelativePath(params.callbackUrl)
    ? params.callbackUrl.trim()
    : undefined;

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl items-center justify-center px-6 py-16 lg:px-8">
      <SignUpForm callbackUrl={safeCallbackUrl} />
    </main>
  );
}
