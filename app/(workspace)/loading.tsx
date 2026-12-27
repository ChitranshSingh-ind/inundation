import { EditorialLoading } from "@/components/EditorialUI";

export default function WorkspaceLoading() {
  return (
    <main className="mx-auto max-w-6xl px-6 py-12 sm:py-16 lg:px-8">
      <EditorialLoading label="LOADING WORKSPACE..." />
      <div className="mt-8 space-y-4">
        <div className="h-10 w-64 animate-pulse rounded-[2px] bg-[#DCD8CF]/70" />
        <div className="h-4 w-full max-w-xl animate-pulse rounded-[2px] bg-[#DCD8CF]/50" />
        <div className="mt-6 h-56 w-full animate-pulse rounded-sm border border-[#DCD8CF] bg-[#FAF8F4]" />
      </div>
    </main>
  );
}
