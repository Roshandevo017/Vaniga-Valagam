import { PageSkeleton } from "@/components/ui/LoadingState";

export default function DashboardLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <PageSkeleton variant="dashboard" />
    </div>
  );
}
