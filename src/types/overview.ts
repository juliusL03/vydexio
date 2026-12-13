import type { BootstrapPayload, LibraryItem } from "./ipc";

/** Everything the Overview route needs from Rust. */
export type OverviewData = {
  readonly bootstrap: BootstrapPayload;
  readonly recents: LibraryItem[];
};
