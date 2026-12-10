import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { detectWindowPlatform, type WindowPlatform } from "./platform";

type WindowAction = "minimize" | "maximize" | "close";

function runWindowAction(action: WindowAction): void {
  if (!isTauri()) {
    return;
  }

  const window = getCurrentWindow();
  const task =
    action === "minimize"
      ? window.minimize()
      : action === "maximize"
        ? window.toggleMaximize()
        : window.close();

  void task.catch(() => {
    // A refused window action must never break the shell.
  });
}

const captionButtons = [
  { action: "minimize", glyph: "−", label: "Minimize" },
  { action: "maximize", glyph: "□", label: "Maximize" },
  { action: "close", glyph: "×", label: "Close" },
] as const;

type WindowControlsProps = {
  readonly platform?: WindowPlatform | undefined;
};

/**
 * Window controls `3:362` (63×24).
 *
 * macOS keeps the decorated window's native traffic lights, so the header
 * renders nothing there. Windows/Linux draw the designed caption cluster and
 * call the Tauri window API through the `core:window` allowlist.
 */
export function WindowControls({ platform = detectWindowPlatform() }: WindowControlsProps) {
  if (platform === "macos") {
    return null;
  }

  return (
    <div aria-label="Window controls" className="flex h-6 w-[63px]" role="group">
      {captionButtons.map((button) => (
        <button
          key={button.action}
          aria-label={button.label}
          className={[
            "flex h-6 flex-1 items-center justify-center text-[16px] leading-none text-text-secondary transition-colors duration-[120ms]",
            button.action === "close"
              ? "hover:bg-error hover:text-white"
              : "hover:bg-elevated hover:text-text",
          ].join(" ")}
          onClick={() => {
            runWindowAction(button.action);
          }}
          title={button.label}
          type="button"
        >
          <span aria-hidden="true">{button.glyph}</span>
        </button>
      ))}
    </div>
  );
}
