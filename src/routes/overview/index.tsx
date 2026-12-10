import { PagePlaceholder } from "@/components/feedback/PagePlaceholder";
import { TokenSwatches } from "./TokenSwatches";

export function OverviewPage() {
  return (
    <PagePlaceholder
      title="Overview"
      description="Sprint 1 shell verification. The real Overview (welcome, quick actions, recent activity) lands in Sprint 6 and follows docs/pages/01-overview/."
    >
      <TokenSwatches />
    </PagePlaceholder>
  );
}
