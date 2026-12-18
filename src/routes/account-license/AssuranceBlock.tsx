import { Icon } from "@/components/ui/icon/Icon";

/** Verbatim assurance copy from `3:2229`; no encryption or backup claims. */
export function AssuranceBlock({ points }: { readonly points: readonly string[] }) {
  return (
    <section
      aria-label="Account assurance"
      className="flex items-center gap-4 rounded-lg bg-surface p-4"
    >
      <Icon className="shrink-0 text-text-secondary" name="shield" size={24} />
      <p className="text-[13px] text-text-secondary">{points.join(" ")}</p>
    </section>
  );
}
