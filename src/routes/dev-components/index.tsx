import { useState, type ReactNode } from "react";
import {
  ChangeDownloadFolderDialog,
  ConfirmCancelDownloadDialog,
  ConfirmDeleteFileDialog,
  DownloadCompletedDialog,
  DownloadFailedDialog,
  SourceRestrictionDialog,
  UnsupportedLinkDialog,
  UpdateAvailableDialog,
} from "@/components/dialogs/Dialogs";
import { DateSortMenu, FileActionsMenu, QueueActionsMenu } from "@/components/menus/Menus";
import { Badge } from "@/components/ui/badge/Badge";
import { Button } from "@/components/ui/button/Button";
import { Checkbox } from "@/components/ui/checkbox/Checkbox";
import { EmptyState } from "@/components/ui/empty-state/EmptyState";
import { Icon, type IconName } from "@/components/ui/icon/Icon";
import { Input } from "@/components/ui/input/Input";
import { MediaCard } from "@/components/ui/media-card/MediaCard";
import { MediaRow } from "@/components/ui/media-row/MediaRow";
import { MediaThumb } from "@/components/ui/media-thumb/MediaThumb";
import { ProgressBar } from "@/components/ui/progress/ProgressBar";
import { Select } from "@/components/ui/select/Select";
import { Skeleton } from "@/components/ui/skeleton/Skeleton";
import { StatCard } from "@/components/ui/stat-card/StatCard";
import { Switch } from "@/components/ui/switch/Switch";
import { Table, type TableColumn, type TableSort } from "@/components/ui/table/Table";
import { useToast } from "@/components/ui/toast/toast-context";
import { Tooltip } from "@/components/ui/tooltip/Tooltip";
import { ViewToggle, type ViewMode } from "@/components/ui/view-toggle/ViewToggle";

const ICONS: readonly IconName[] = [
  "arrow",
  "bell",
  "check",
  "chevron",
  "copy",
  "download",
  "file",
  "folder",
  "grid",
  "history",
  "home",
  "library",
  "link",
  "list",
  "menu-more",
  "music",
  "pause",
  "play",
  "plus",
  "refresh",
  "search",
  "settings",
  "shield",
  "sun",
  "trash",
  "user",
  "warning",
  "x",
];

const PALETTE = [
  { name: "background", hex: "#11141C", className: "bg-background" },
  { name: "sidebar", hex: "#151925", className: "bg-sidebar" },
  { name: "surface", hex: "#1B202B", className: "bg-surface" },
  { name: "elevated", hex: "#232A38", className: "bg-elevated" },
  { name: "border", hex: "#303747", className: "bg-border" },
  { name: "primary", hex: "#7967F8", className: "bg-primary" },
  { name: "primary-hover", hex: "#9385FF", className: "bg-primary-hover" },
  { name: "selection", hex: "#2A2545", className: "bg-selection" },
  { name: "text", hex: "#F5F6FA", className: "bg-text" },
  { name: "text-secondary", hex: "#9DA5B5", className: "bg-text-secondary" },
  { name: "success", hex: "#36C991", className: "bg-success" },
  { name: "warning", hex: "#F4B860", className: "bg-warning" },
  { name: "error", hex: "#F16C75", className: "bg-error" },
] as const;

function Section({
  title,
  note,
  children,
}: {
  readonly title: string;
  readonly note: string;
  readonly children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-6">
      <div className="flex flex-col gap-1">
        <h3 className="text-h3 font-semibold text-text">{title}</h3>
        <p className="text-caption text-text-secondary">{note}</p>
      </div>
      {children}
    </section>
  );
}

type DialogKey =
  "cancel" | "delete" | "folder" | "unsupported" | "completed" | "failed" | "update" | "restricted";

const DIALOGS: ReadonlyArray<readonly [DialogKey, string]> = [
  ["cancel", "Cancel download"],
  ["delete", "Delete file"],
  ["folder", "Change folder"],
  ["unsupported", "Unsupported link"],
  ["completed", "Download completed"],
  ["failed", "Download failed"],
  ["update", "Update available"],
  ["restricted", "Source restriction"],
];

const HISTORY_COLUMNS: readonly TableColumn[] = [
  { key: "name", header: "File name", className: "flex-1" },
  { key: "type", header: "Type", className: "w-22" },
  { key: "size", header: "Size", className: "w-22", sortable: true },
  { key: "downloaded", header: "Downloaded", className: "w-36", sortable: true },
  { key: "status", header: "Status", className: "w-28" },
];

const HISTORY_ROWS = [
  {
    id: "alpine",
    title: "Alpine escape — Official film.mp4",
    type: "MP4 · 1080p",
    size: "248 MB",
    downloaded: "Today, 10:42",
  },
  {
    id: "sound",
    title: "Designing with sound.mp3",
    type: "MP3 · 320 kbps",
    size: "18.6 MB",
    downloaded: "Today, 09:18",
  },
  {
    id: "ocean",
    title: "Ocean currents — Field notes.webm",
    type: "WebM · 720p",
    size: "124 MB",
    downloaded: "Yesterday",
  },
] as const;

/** 20px menu trigger used inside cards and table rows (Figma shows 18px glyph). */
function RowMenu({ label }: { readonly label: string }) {
  return (
    <FileActionsMenu
      trigger={
        <button
          aria-label={`Actions for ${label}`}
          className="flex size-5 items-center justify-center rounded-sm text-text-secondary transition-colors hover:text-text"
          type="button"
        >
          <Icon name="menu-more" size={18} />
        </button>
      }
    />
  );
}

/** Dev-only gallery (`#/dev/components`). Rendered by `App` in development only. */
export function ComponentGalleryPage() {
  const [switchOn, setSwitchOn] = useState(true);
  const [dialog, setDialog] = useState<DialogKey | null>(null);
  const [view, setView] = useState<ViewMode>("grid");
  const [sort, setSort] = useState<TableSort>({ key: "downloaded", direction: "desc" });
  const { toast } = useToast();

  const closeDialog = () => {
    setDialog(null);
  };

  return (
    <div className="flex flex-col gap-6 pb-8">
      <header className="flex flex-col gap-2">
        <h2 className="text-h2 font-semibold text-text">Component gallery</h2>
        <p className="max-w-[640px] text-body text-text-secondary">
          Development-only reference for the Tier 0 primitives. Every value comes from{" "}
          <code className="text-text">docs/design/DESIGN_TOKENS.md</code>; this route is not part of
          the production build.
        </p>
      </header>

      <Section note="13 semantic tokens from the Figma palette (3:43)." title="Palette">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-3">
          {PALETTE.map(({ name, hex, className }) => (
            <div className="flex flex-col gap-2" key={name}>
              <div className={`h-12 rounded-md border border-border ${className}`} />
              <span className="text-caption text-text">{name}</span>
              <span className="font-mono text-micro text-text-secondary">{hex}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section note="Type scale measured from the Overview frame." title="Typography">
        <div className="flex flex-col gap-2">
          <span className="text-h2 font-semibold">H2 · 28px semibold</span>
          <span className="text-h3 font-semibold">H3 · 20px semibold</span>
          <span className="text-title">Title · 18px</span>
          <span className="text-body">Body · 14px regular — the default UI size</span>
          <span className="text-label">Label · 13px — buttons</span>
          <span className="text-caption">Caption · 12px — badges</span>
          <span className="text-overline">Overline · 11px</span>
          <span className="text-micro">Micro · 10px — status bar</span>
        </div>
      </Section>

      <Section
        note="28 outline icons exported from 3:115, coloured with currentColor."
        title="Icons"
      >
        <div className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-3">
          {ICONS.map((name) => (
            <div
              className="flex flex-col items-center gap-2 rounded-md border border-border py-3 text-text-secondary"
              key={name}
            >
              <Icon name={name} size={24} />
              <span className="text-micro">{name}</span>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-4 text-text">
          <Icon className="text-primary" name="play" size={16} />
          <Icon className="text-success" name="check" size={18} />
          <Icon className="text-warning" name="warning" size={20} />
          <Icon className="text-error" name="x" size={24} />
        </div>
      </Section>

      <Section
        note="Primary, Secondary, Danger + hover, disabled and loading states. 13px/600, 40px tall."
        title="Button"
      >
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="danger">Danger</Button>
          <Button disabled>Disabled</Button>
          <Button loading>Saving</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button iconLeft="download">Download</Button>
          <Button iconRight="arrow" variant="secondary">
            Continue
          </Button>
          <Button fullWidth variant="secondary">
            Full width
          </Button>
        </div>
      </Section>

      <Section
        note="360×48, 8px radius. Focus paints the border Primary; error uses Error."
        title="Input"
      >
        <div className="flex max-w-[360px] flex-col gap-3">
          <Input aria-label="Default input" placeholder="Paste a media URL here..." />
          <Input
            aria-label="Focused input"
            className="border-primary"
            defaultValue="https://example.com/video.mp4"
          />
          <Input
            aria-label="Error input"
            defaultValue="not a link"
            error
            trailingSlot={<Icon className="text-error" name="warning" size={20} />}
          />
          <Input
            aria-label="Search input"
            leadingIcon="search"
            placeholder="Search the library"
            trailingSlot={
              <kbd className="rounded-sm border border-border px-1 text-micro text-text-secondary">
                ⌘K
              </kbd>
            }
          />
          <Input aria-label="Disabled input" disabled placeholder="Unavailable" />
        </div>
      </Section>

      <Section
        note="112×28, 12px/500. Downloading and Coming soon share the Hover violet; dot is optional."
        title="Badge"
      >
        <div className="flex flex-wrap gap-2">
          <Badge status="downloading" />
          <Badge status="completed" />
          <Badge status="paused" />
          <Badge status="failed" />
          <Badge status="waiting" />
          <Badge status="coming-soon" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge dot status="downloading" />
          <Badge dot label="Queued" status="waiting" />
        </div>
      </Section>

      <Section
        note="36×20 from 3:14421/3:14423; 14px thumb inset 3px. Click to toggle."
        title="Switch"
      >
        <div className="flex flex-wrap items-center gap-6">
          <Switch aria-label="Enabled setting" checked={switchOn} onChange={setSwitchOn} />
          <Switch aria-label="Disabled setting" checked={false} disabled />
          <Switch aria-label="Disabled on setting" checked disabled />
          <span className="text-caption text-text-secondary">{switchOn ? "On" : "Off"}</span>
        </div>
      </Section>

      <Section note="240×40, Elevated fill, 13px text, 24px chevron." title="Select">
        <Select
          aria-label="Quality"
          className="max-w-[240px]"
          defaultValue="original"
          options={[
            { value: "original", label: "Original quality" },
            { value: "1080", label: "1080p" },
            { value: "720", label: "720p" },
          ]}
        />
      </Section>

      <Section
        note="Inferred — no checkbox node in Figma. Native input, token colours."
        title="Checkbox"
      >
        <div className="flex flex-col gap-3">
          <Checkbox label="Keep temp files after completion" />
          <Checkbox defaultChecked label="Open the folder when a download finishes" />
          <Checkbox
            description="Requires the media engine to be running."
            disabled
            label="Auto-convert to MP4"
          />
        </div>
      </Section>

      <Section
        note="Inferred — no tooltip node. Hover or focus the trigger; linked with aria-describedby."
        title="Tooltip"
      >
        <Tooltip label="Purchasing is not available yet">
          <Button variant="secondary">Upgrade</Button>
        </Tooltip>
      </Section>

      <Section
        note="280×6 from 3:214–3:218: Border track, Primary / Warning / Success fill."
        title="ProgressBar"
      >
        <div className="flex max-w-[280px] flex-col gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-caption text-text-secondary">Active · 64%</span>
            <ProgressBar label="Active download" value={64} />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-caption text-text-secondary">Paused · 38%</span>
            <ProgressBar label="Paused download" state="paused" value={38} />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-caption text-text-secondary">Completed</span>
            <ProgressBar label="Completed download" state="completed" value={0} />
          </div>
        </div>
      </Section>
      <Section
        note="3:3370/3:9298: #29394A fill, 8px radius. 16:9 video, 1:1 audio, duration chip and a missing overlay."
        title="MediaThumb"
      >
        <div className="flex flex-wrap items-end gap-6">
          <div className="flex w-64 flex-col gap-2">
            <MediaThumb iconSize={32} label="Alpine escape" ratio="video" />
            <span className="text-caption text-text-secondary">Video · 16:9</span>
          </div>
          <div className="flex w-32 flex-col gap-2">
            <MediaThumb iconSize={32} kind="audio" label="Designing with sound" ratio="square" />
            <span className="text-caption text-text-secondary">Audio · 1:1</span>
          </div>
          <div className="flex w-64 flex-col gap-2">
            <MediaThumb duration="24:18" iconSize={32} label="Ocean currents" ratio="video" />
            <span className="text-caption text-text-secondary">Duration chip</span>
          </div>
          <div className="flex w-64 flex-col gap-2">
            <MediaThumb iconSize={32} label="Missing file" missing ratio="video" />
            <span className="text-caption text-text-secondary">Missing</span>
          </div>
        </div>
      </Section>

      <Section
        note="3:3369: Surface, Border, 12px radius, 12px padding, 132px preview and a 20px hover-revealed menu."
        title="MediaCard"
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <MediaCard
            actions={<RowMenu label="Alpine escape.mp4" />}
            date="Today, 10:42"
            meta="MP4 · 1080p · 248 MB"
            thumbnail={<MediaThumb className="h-33 w-full" iconSize={32} label="Alpine escape" />}
            title="Alpine escape.mp4"
          />
          <MediaCard
            actions={<RowMenu label="Designing with sound.mp3" />}
            date="Today, 09:18"
            meta="MP3 · 320 kbps · 18.6 MB"
            thumbnail={
              <MediaThumb
                className="h-33 w-full"
                iconSize={32}
                kind="audio"
                label="Designing with sound"
              />
            }
            title="Designing with sound.mp3"
          />
          <MediaCard
            actions={<RowMenu label="Ocean currents.webm" />}
            date="Yesterday"
            meta="WebM · 720p · 124 MB"
            thumbnail={<MediaThumb className="h-33 w-full" iconSize={32} label="Ocean currents" />}
            title="Ocean currents.webm"
          />
          <MediaCard
            actions={<RowMenu label="Creative process.pdf" />}
            date="Jun 10, 2026"
            meta="PDF · Document · 4.2 MB"
            status="Missing on disk"
            statusTone="error"
            thumbnail={
              <MediaThumb
                className="h-33 w-full"
                iconSize={32}
                kind="document"
                label="Creative process"
                missing
              />
            }
            title="Creative process.pdf"
          />
        </div>
      </Section>

      <Section
        note="3:1286 compact 44px rows; the comfortable 80px form is used inside Table below."
        title="MediaRow"
      >
        <div className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface px-5">
          <MediaRow
            actions={<RowMenu label="Alpine escape" />}
            size="compact"
            subtitle="MP4 · 1080p · 248 MB · Today, 10:42"
            thumbnail={<MediaThumb className="h-11 w-16" iconSize={20} label="Alpine escape" />}
            title="Alpine escape — Official film.mp4"
          />
          <MediaRow
            actions={<RowMenu label="Designing with sound" />}
            size="compact"
            subtitle="MP3 · 320 kbps · 18.6 MB · Today, 09:18"
            thumbnail={
              <MediaThumb
                className="h-11 w-16"
                iconSize={20}
                kind="audio"
                label="Designing with sound"
              />
            }
            title="Designing with sound.mp3"
          />
        </div>
      </Section>

      <Section
        note="3:3015: 40px sticky header, 11px overline labels, sortable Download/Size, 80px rows and a cursor-paging footer slot."
        title="Table"
      >
        <Table
          columns={HISTORY_COLUMNS}
          footer={
            <div className="flex items-center justify-between gap-4">
              <span>Showing 3 of 124 downloads</span>
              <Button variant="secondary">Load more</Button>
            </div>
          }
          label="Download history"
          onSortChange={setSort}
          sort={sort}
        >
          {HISTORY_ROWS.map((row) => (
            <MediaRow
              actions={<RowMenu label={row.title} />}
              columns={[
                <span className="text-overline text-text-secondary" key="type">
                  {row.type}
                </span>,
                <span className="text-overline text-text-secondary" key="size">
                  {row.size}
                </span>,
                <span className="text-overline text-text-secondary" key="downloaded">
                  {row.downloaded}
                </span>,
                <Badge key="status" status="completed" />,
              ]}
              key={row.id}
              subtitle="~/Downloads/VYDEXIO"
              thumbnail={<MediaThumb className="h-11 w-16" iconSize={20} label={row.title} />}
              title={row.title}
            />
          ))}
        </Table>
      </Section>

      <Section
        note="3:1256: 24px padding, 13px label + 18px icon, 30px/600 tabular value, 12px caption."
        title="StatCard"
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <StatCard
            caption="18.4 GB saved to your device"
            icon="download"
            label="Total Downloads"
            value={128}
          />
          <StatCard
            caption="All files available locally"
            icon="check"
            label="Completed Downloads"
            tone="success"
            value={124}
          />
          <StatCard
            caption="24.8 MB/s combined speed"
            icon="refresh"
            label="Active Downloads"
            tone="primary"
            value={2}
          />
        </div>
      </Section>

      <Section
        note="3:3350/3:3354: 40×40 Elevated squares, 18px icons, 16px gap. Selected treatment is inferred."
        title="ViewToggle"
      >
        <div className="flex items-center gap-4">
          <ViewToggle onChange={setView} value={view} />
          <span className="text-caption text-text-secondary">
            {view === "grid" ? "Grid" : "List"} view selected
          </span>
        </div>
      </Section>

      <Section
        note="Not designed. Elevated fill + pulse for table and grid loading; label it only when the region has no other status text."
        title="Skeleton"
      >
        <div className="grid gap-4 xl:grid-cols-2">
          <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-5">
            <div className="flex items-center gap-4">
              <Skeleton className="h-11 w-16" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-3 w-56" />
                <Skeleton className="h-3 w-32" />
              </div>
              <Skeleton className="h-7 w-28" />
            </div>
            <Skeleton className="h-px w-full" />
            <div className="flex items-center gap-4">
              <Skeleton className="h-11 w-16" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-3 w-44" />
                <Skeleton className="h-3 w-28" />
              </div>
              <Skeleton className="h-7 w-28" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[0, 1].map((index) => (
              <div
                className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3"
                key={index}
              >
                <Skeleton className="h-33 w-full" />
                <Skeleton className="h-3 w-32" />
                <Skeleton className="h-3 w-24" />
              </div>
            ))}
          </div>
        </div>
      </Section>

      <Section
        note="480×auto from 3:4907–3:5031: Surface panel, Border, 16px radius, 22px/600 title. Esc, scrim and Tab are trapped; destructive dialogs focus the safe button."
        title="Dialog"
      >
        <div className="flex flex-wrap gap-3">
          {DIALOGS.map(([key, label]) => (
            <Button
              key={key}
              onClick={() => {
                setDialog(key);
              }}
              variant="secondary"
            >
              {label}
            </Button>
          ))}
        </div>
      </Section>

      <Section
        note="448×76 from 3:5051: Surface, Border, 12px radius, 13px/600 tone title + 12px body. Max 3, auto-dismiss after 4s, polite live region."
        title="Toast"
      >
        <div className="flex flex-wrap gap-3">
          <Button
            onClick={() => {
              toast({
                title: "Download completed",
                description: "Alpine escape.mp4 is ready.",
                tone: "success",
              });
            }}
            variant="secondary"
          >
            Success toast
          </Button>
          <Button
            onClick={() => {
              toast({
                title: "Folder updated",
                description: "New files save to Movies/VYDEXIO.",
                tone: "info",
                icon: "folder",
              });
            }}
            variant="secondary"
          >
            Info toast
          </Button>
          <Button
            onClick={() => {
              toast({
                title: "Couldn’t connect",
                description: "Check your connection and retry.",
                tone: "warning",
              });
            }}
            variant="secondary"
          >
            Warning toast
          </Button>
        </div>
      </Section>

      <Section
        note="3:5084 (280×234), 3:10112 (280×380) and 3:10127 (264×268). Elevated surface, Arrow keys/Home/End, Esc and outside click close."
        title="Menus"
      >
        <div className="flex flex-wrap items-start gap-4">
          <FileActionsMenu
            onDeleteFile={() => {
              toast({ title: "Delete local file…", tone: "danger" });
            }}
            trigger={<Button variant="secondary">File actions</Button>}
          />
          <DateSortMenu
            onSelect={(option) => {
              toast({ title: `Sort: ${option}`, tone: "info" });
            }}
            trigger={<Button variant="secondary">Date &amp; sort</Button>}
          />
          <QueueActionsMenu
            onCancel={() => {
              setDialog("cancel");
            }}
            trigger={<Button variant="secondary">Queue actions</Button>}
          />
        </div>
      </Section>

      <Section
        note="3:4679 and 3:4885: Surface panel, 40px icon, 24px/600 title, 14px body, optional 176×40 action."
        title="EmptyState"
      >
        <div className="grid gap-6 xl:grid-cols-2">
          <EmptyState
            actionLabel="Start a download"
            description="Completed downloads will appear here, ready to find again."
            icon="history"
            title="No downloads yet"
          />
          <EmptyState
            actionLabel="New Download"
            description="Downloaded media will appear here. All files stay on this device."
            icon="library"
            title="Your library is ready to grow"
          />
        </div>
      </Section>

      <ConfirmCancelDownloadDialog onClose={closeDialog} open={dialog === "cancel"} />
      <ConfirmDeleteFileDialog onClose={closeDialog} open={dialog === "delete"} />
      <ChangeDownloadFolderDialog onClose={closeDialog} open={dialog === "folder"} />
      <UnsupportedLinkDialog onClose={closeDialog} open={dialog === "unsupported"} />
      <DownloadCompletedDialog onClose={closeDialog} open={dialog === "completed"} />
      <DownloadFailedDialog onClose={closeDialog} open={dialog === "failed"} />
      <UpdateAvailableDialog onClose={closeDialog} open={dialog === "update"} />
      <SourceRestrictionDialog onClose={closeDialog} open={dialog === "restricted"} />
    </div>
  );
}
