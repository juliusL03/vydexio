import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/toast/Toast";
import { BrowserPanel } from "./BrowserPanel";
import { isDisplayableBrowserUrl } from "./browser-url";

function renderPanel(onAnalyze = vi.fn()) {
  render(
    <ToastProvider>
      <BrowserPanel onAnalyze={onAnalyze} />
    </ToastProvider>,
  );
  return onAnalyze;
}

describe("BrowserPanel", () => {
  it("passes the current address to onAnalyze when Analyze is clicked", async () => {
    const onAnalyze = renderPanel();
    const user = userEvent.setup();
    const url = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";

    await user.clear(screen.getByRole("textbox", { name: "Current page URL" }));
    await user.type(screen.getByRole("textbox", { name: "Current page URL" }), url);
    await user.click(screen.getByRole("button", { name: "Analyze" }));

    expect(onAnalyze).toHaveBeenCalledWith(url);
  });

  it("disables Analyze for invalid or empty URLs", async () => {
    renderPanel();
    const user = userEvent.setup();
    const field = screen.getByRole("textbox", { name: "Current page URL" });

    await user.clear(field);
    expect(screen.getByRole("button", { name: "Analyze" })).toBeDisabled();

    await user.type(field, "not a link");
    expect(screen.getByRole("button", { name: "Analyze" })).toBeDisabled();
  });

  it("ignores YouTube background auth/cookie iframe URLs", () => {
    expect(
      isDisplayableBrowserUrl(
        "https://accounts.youtube.com/RotateCookiesPage?origin=https://www.youtube.com&yt_pid=1",
      ),
    ).toBe(false);
    expect(isDisplayableBrowserUrl("https://accounts.google.com/ServiceLogin")).toBe(false);
    expect(isDisplayableBrowserUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe(true);
    expect(isDisplayableBrowserUrl("not a url")).toBe(false);
  });
});
