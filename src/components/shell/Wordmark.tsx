import mark from "@/assets/icons/vydexio-mark.svg?raw";

// The export carries an inline style attribute, which the strict CSP rejects.
const markMarkup = mark.replace(' style="display: block;"', "");

/** Wordmark block `3:283`: 192×64, 30×30 mark, 19px/700 wordmark at x40. */
export function Wordmark() {
  return (
    <div className="flex h-16 w-full items-center gap-[10px] overflow-clip">
      <span
        aria-hidden="true"
        className="flex size-[30px] shrink-0 items-center justify-center [&>svg]:block"
        dangerouslySetInnerHTML={{ __html: markMarkup }}
      />
      <span className="text-[19px] leading-[1.5] font-bold text-text">VYDEXIO</span>
    </div>
  );
}
