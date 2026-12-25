import { useNavigate } from "react-router-dom";
import { BrowserPanel } from "./BrowserPanel";

/** `/browser` — full-height embedded YouTube browsing with Analyze → New Download handoff. */
export function BrowserPage() {
  const navigate = useNavigate();

  return (
    <BrowserPanel
      onAnalyze={(url) => {
        void navigate(`/new-download?url=${encodeURIComponent(url)}`);
      }}
    />
  );
}
