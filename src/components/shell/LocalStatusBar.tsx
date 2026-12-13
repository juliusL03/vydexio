import { useBootstrap } from "@/providers/bootstrap-context";

export type EngineStatus = "ready" | "unavailable";
type LocalStatus = EngineStatus | "loading";

type LocalStatusBarProps = {
  readonly status?: LocalStatus;
};

const COPY: Readonly<Record<LocalStatus, string>> = {
  ready: "Engine ready  •  Direct media supported",
  unavailable: "Engine unavailable  •  Downloading is disabled",
  loading: "Starting local workspace…",
};

/** One persistent line under the header (`3:365`), 10px, 16px gap. */
export function LocalStatusBar({ status }: LocalStatusBarProps) {
  const state = useBootstrap();
  const resolved: LocalStatus =
    status ??
    (state === null
      ? "ready"
      : state.data
        ? state.data.bootstrap.engine
        : state.loading
          ? "loading"
          : "unavailable");

  return (
    <div className="flex h-6 items-start gap-4 text-[10px] leading-[1.5]">
      <span className="shrink-0 font-semibold text-text-secondary">LOCAL WORKSPACE</span>
      <span
        className={[
          "min-w-0 flex-1 text-right font-normal",
          resolved === "ready"
            ? "text-success"
            : resolved === "loading"
              ? "text-text-secondary"
              : "text-error",
        ].join(" ")}
        role={resolved === "unavailable" ? "status" : undefined}
      >
        {COPY[resolved]}
      </span>
    </div>
  );
}
