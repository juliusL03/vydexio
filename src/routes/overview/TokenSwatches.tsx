const COLORS = [
  { token: "background", className: "bg-background", hex: "#11141C" },
  { token: "sidebar", className: "bg-sidebar", hex: "#151925" },
  { token: "surface", className: "bg-surface", hex: "#1B202B" },
  { token: "elevated", className: "bg-elevated", hex: "#232A38" },
  { token: "border", className: "bg-border", hex: "#303747" },
  { token: "primary", className: "bg-primary", hex: "#7967F8" },
  { token: "primary-hover", className: "bg-primary-hover", hex: "#9385FF" },
  { token: "selection", className: "bg-selection", hex: "#2A2545" },
  { token: "text", className: "bg-text", hex: "#F5F6FA" },
  { token: "text-secondary", className: "bg-text-secondary", hex: "#9DA5B5" },
  { token: "success", className: "bg-success", hex: "#36C991" },
  { token: "warning", className: "bg-warning", hex: "#F4B860" },
  { token: "error", className: "bg-error", hex: "#F16C75" },
] as const;

const TYPE_SCALE = [
  { token: "text-h1", className: "text-h1", size: "30px" },
  { token: "text-h3", className: "text-h3", size: "20px" },
  { token: "text-title", className: "text-title", size: "18px" },
  { token: "text-body", className: "text-body", size: "14px" },
  { token: "text-label", className: "text-label", size: "13px" },
  { token: "text-caption", className: "text-caption", size: "12px" },
] as const;

/**
 * Sprint 1 verification surface: proves the Tailwind v4 `@theme` mapping from
 * `docs/design/DESIGN_TOKENS.md` actually renders. Replaced by the real
 * Overview in Sprint 6.
 */
export function TokenSwatches() {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
        {COLORS.map((color) => (
          <div
            key={color.token}
            className="flex items-center gap-3 rounded-lg border border-border bg-surface p-2"
          >
            <span
              aria-hidden="true"
              className={`size-8 shrink-0 rounded-md border border-border ${color.className}`}
            />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-caption font-medium">{color.token}</span>
              <span className="font-mono text-overline text-text-secondary">{color.hex}</span>
            </span>
          </div>
        ))}
      </div>

      <div className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
        {TYPE_SCALE.map((type) => (
          <div key={type.token} className="flex items-baseline justify-between gap-4 p-3">
            <span className={`${type.className} font-medium`}>Handgloves 0123</span>
            <span className="shrink-0 font-mono text-overline text-text-secondary">
              {type.token} · {type.size}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
