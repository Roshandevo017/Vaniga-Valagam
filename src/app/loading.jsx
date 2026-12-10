import { PageSkeleton } from "@/components/ui/LoadingState";

export default function RootLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <PageSkeleton variant="dashboard" />
    </div>
  );
}
