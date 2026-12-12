import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "./Toast";
import { useToast, type ToastTone } from "./toast-context";

function Harness() {
  const { toast } = useToast();
  const push = (title: string, tone: ToastTone = "success") => {
    toast({ title, description: `${title} description`, tone });
  };

  return (
    <>
      <button onClick={() => push("Saved")} type="button">
        One
      </button>
      <button onClick={() => push("Second")} type="button">
        Two
      </button>
      <button onClick={() => push("Third", "warning")} type="button">
        Three
      </button>
      <button onClick={() => push("Fourth", "danger")} type="button">
        Four
      </button>
    </>
  );
}

function setup() {
  render(
    <ToastProvider>
      <Harness />
    </ToastProvider>,
  );
}

afterEach(() => {
  vi.useRealTimers();
});

describe("Toast", () => {
  it("announces a toast in a polite live region", async () => {
    setup();

    await userEvent.click(screen.getByRole("button", { name: "One" }));

    expect(screen.getByText("Saved")).toBeInTheDocument();
    expect(screen.getByText("Saved description")).toBeInTheDocument();
    expect(screen.getByText("Saved").closest("[aria-live]")).toHaveAttribute("aria-live", "polite");
  });

  it("auto-dismisses after four seconds", () => {
    vi.useFakeTimers();
    setup();

    fireEvent.click(screen.getByRole("button", { name: "One" }));
    expect(screen.getByText("Saved")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(3999);
    });
    expect(screen.getByText("Saved")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  });

  it("keeps at most three toasts, dropping the oldest", async () => {
    setup();

    await userEvent.click(screen.getByRole("button", { name: "One" }));
    await userEvent.click(screen.getByRole("button", { name: "Two" }));
    await userEvent.click(screen.getByRole("button", { name: "Three" }));
    await userEvent.click(screen.getByRole("button", { name: "Four" }));

    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
    expect(screen.getByText("Second")).toBeInTheDocument();
    expect(screen.getByText("Third")).toBeInTheDocument();
    expect(screen.getByText("Fourth")).toBeInTheDocument();
  });

  it("dismisses on request", async () => {
    setup();

    await userEvent.click(screen.getByRole("button", { name: "One" }));
    await userEvent.click(screen.getByRole("button", { name: "Dismiss notification" }));

    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  });

  it("throws when used outside the provider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => render(<Harness />)).toThrow("useToast must be used inside a ToastProvider");

    spy.mockRestore();
  });
});
