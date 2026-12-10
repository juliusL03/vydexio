import type { ReactNode } from "react";

type PagePlaceholderProps = {
  readonly title: string;
  readonly description: string;
  readonly children?: ReactNode;
};

/**
 * Temporary body for screens that are specified but not implemented yet.
 * Each screen replaces this with its real page in its scheduled sprint.
 */
export function PagePlaceholder({ title, description, children }: PagePlaceholderProps) {
  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h2 className="text-h1 font-semibold">{title}</h2>
        <p className="max-w-[70ch] text-body text-text-secondary">{description}</p>
      </div>
      {children}
    </section>
  );
}
