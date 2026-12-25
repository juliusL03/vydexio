import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { App } from "@/App";

describe("theme switching", () => {
  it("applies the Settings theme selector immediately and syncs with the header toggle", async () => {
    window.location.hash = "#/settings";
    const user = userEvent.setup();
    render(<App />);

    const select = await screen.findByRole("combobox", { name: "Theme" });
    expect(select).toHaveValue("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");

    await user.selectOptions(select, "light");
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe("light");
    });
    expect(screen.getByRole("button", { name: "Switch to dark theme" })).toBeEnabled();
    expect(select).toHaveValue("light");

    await user.click(screen.getByRole("button", { name: "Switch to dark theme" }));
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe("dark");
    });
    expect(select).toHaveValue("dark");
  });
});
