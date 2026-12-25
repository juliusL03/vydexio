import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { ToastProvider } from "@/components/ui/toast/Toast";
import { BrowserPage } from ".";

function LocationProbe() {
  const location = useLocation();
  return <p data-testid="location">{`${location.pathname}${location.search}`}</p>;
}

describe("BrowserPage", () => {
  it("passes the analyzed link to New Download", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/browser"]}>
        <ToastProvider>
          <Routes>
            <Route path="/browser" element={<BrowserPage />} />
            <Route path="*" element={<LocationProbe />} />
          </Routes>
        </ToastProvider>
      </MemoryRouter>,
    );

    const url = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
    const field = screen.getByRole("textbox", { name: "Current page URL" });
    await user.clear(field);
    await user.type(field, url);
    await user.click(screen.getByRole("button", { name: "Analyze" }));

    expect(screen.getByTestId("location")).toHaveTextContent(
      `/new-download?url=${encodeURIComponent(url)}`,
    );
  });
});
