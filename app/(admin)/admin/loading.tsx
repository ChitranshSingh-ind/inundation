import { EditorialLoading } from "@/components/EditorialUI";

export default function AdminLoading() {
  return (
    <div className="space-y-6">
      <EditorialLoading label="LOADING ADMIN LEDGER..." />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-28 animate-pulse rounded-sm border border-[#DCD8CF] bg-[#FAF8F4]"
          />
        ))}
      </div>
      <div className="h-64 w-full animate-pulse rounded-sm border border-[#DCD8CF] bg-[#FAF8F4]" />
    </div>
  );
}
