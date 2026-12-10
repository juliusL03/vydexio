export type EngineStatus = "ready" | "unavailable";

type LocalStatusBarProps = {
  readonly status?: EngineStatus;
};

const COPY: Readonly<Record<EngineStatus, string>> = {
  ready: "Engine ready  •  Direct media supported",
  unavailable: "Engine unavailable  •  Downloading is disabled",
};

/** One persistent line under the header (`3:365`), 10px, 16px gap. */
export function LocalStatusBar({ status = "ready" }: LocalStatusBarProps) {
  return (
    <div className="flex h-6 items-start gap-4 text-[10px] leading-[1.5]">
      <span className="shrink-0 font-semibold text-text-secondary">LOCAL WORKSPACE</span>
      <span
        className={[
          "min-w-0 flex-1 text-right font-normal",
          status === "ready" ? "text-success" : "text-error",
        ].join(" ")}
      >
        {COPY[status]}
      </span>
    </div>
  );
}
