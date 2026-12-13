import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/toast/Toast";
import { createFixtureOverview, fixtureQueue, resetFixtures } from "@/lib/fixtures";
import { BootstrapContext, type BootstrapState } from "@/providers/bootstrap-context";
import type { OverviewData } from "@/types/overview";
import { NewDownloadPage } from ".";

const VIDEO_URL = "https://media.example.org/alpine-escape.mp4";
const AUDIO_URL = "https://media.example.org/designing-with-sound.mp3";

const READY = (name: RegExp | string) => screen.findByRole("heading", { name });

function renderPage(
  options: {
    entry?: string;
    data?: OverviewData;
    bootstrap?: boolean;
  } = {},
) {
  const data = options.data ?? createFixtureOverview("normal");
  const state: BootstrapState = {
    data,
    loading: false,
    error: null,
    refresh: () => {},
  };
  const page = (
    <Routes>
      <Route element={<NewDownloadPage />} path="/new-download" />
      <Route element={<div>Queue page</div>} path="/queue" />
      <Route element={<div>Overview page</div>} path="/" />
    </Routes>
  );
  return render(
    <MemoryRouter initialEntries={[options.entry ?? "/new-download"]}>
      <ToastProvider>
        {options.bootstrap === false ? (
          page
        ) : (
          <BootstrapContext.Provider value={state}>{page}</BootstrapContext.Provider>
        )}
      </ToastProvider>
    </MemoryRouter>,
  );
}

async function openVideoReady(user: ReturnType<typeof userEvent.setup>) {
  renderPage({ entry: `/new-download?url=${encodeURIComponent(VIDEO_URL)}` });
  await READY("Ready when you are.");
  return user;
}

beforeEach(() => {
  resetFixtures();
  window.history.replaceState({}, "", "/");
});

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, "clipboard");
  window.history.replaceState({}, "", "/");
});

describe("New Download idle state", () => {
  it("renders the designed copy, disables Analyze on empty input and validates schemes", async () => {
    const user = userEvent.setup();
    renderPage();

    expect(
      screen.getByRole("heading", { name: "One link. All your options." }),
    ).toBeInTheDocument();
    expect(screen.getByText("Direct MP4, WebM and source formats")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Analyze" })).toBeDisabled();

    await user.type(
      screen.getByPlaceholderText("Paste a media URL here..."),
      "ftp://example.com/a.mp4",
    );
    await user.click(screen.getByRole("button", { name: "Analyze" }));

    expect(screen.getByRole("alert")).toHaveTextContent(/http:\/\/ and https:\/\//);
    expect(
      screen.getByRole("heading", { name: "One link. All your options." }),
    ).toBeInTheDocument();
  });

  it("rejects links with embedded credentials", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(
      screen.getByPlaceholderText("Paste a media URL here..."),
      "https://user:secret@example.com/a.mp4",
    );
    await user.click(screen.getByRole("button", { name: "Analyze" }));

    expect(screen.getByRole("alert")).toHaveTextContent(/username or password/);
  });

  it("shows a toast when the clipboard cannot be read", async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { readText: vi.fn().mockRejectedValue(new Error("denied")) },
    });
    renderPage();

    await user.click(screen.getByRole("button", { name: "Paste" }));

    expect(await screen.findByText("Clipboard permission denied")).toBeInTheDocument();
  });
});

describe("New Download analysis loop", () => {
  it("auto-analyzes ?url= and shows the designed ready state", async () => {
    renderPage({ entry: `/new-download?url=${encodeURIComponent(VIDEO_URL)}` });

    expect(await READY("Ready when you are.")).toBeInTheDocument();
    expect(screen.getByText("LINK ANALYZED SUCCESSFULLY")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Analysis complete. Choose a format, then start the download.",
    );
    expect(
      screen.getByRole("heading", { name: "Alpine escape — Official film" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/04:32\s+·\s+248 MB\s+·\s+1920 × 1080/)).toBeInTheDocument();
    expect(screen.getByText(/Source: media\.example\.org\s+·\s+Direct MP4/)).toBeInTheDocument();
    expect(screen.getAllByText("Recommended")).toHaveLength(1);
    expect(screen.getByTestId("output-file-name")).toHaveTextContent(
      "Alpine escape — Official film.mp4",
    );
    expect(screen.getByText(/VYDEXIO does not bypass source restrictions/)).toBeInTheDocument();
  });

  it("analyzes manually and can start over with the URL preserved", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByPlaceholderText("Paste a media URL here..."), VIDEO_URL);
    await user.click(screen.getByRole("button", { name: "Analyze" }));
    expect(await READY("Ready when you are.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Analyze another link" }));

    expect(
      screen.getByRole("heading", { name: "One link. All your options." }),
    ).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Paste a media URL here...")).toHaveValue(VIDEO_URL);
  });

  it("cancels an in-flight analysis back to idle", async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, "", "/?analyzeDelay=60000");
    renderPage();

    await user.type(screen.getByPlaceholderText("Paste a media URL here..."), VIDEO_URL);
    await user.click(screen.getByRole("button", { name: "Analyze" }));
    expect(screen.getByRole("heading", { name: "Checking your link" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(
      screen.getByRole("heading", { name: "One link. All your options." }),
    ).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Paste a media URL here...")).toHaveValue(VIDEO_URL);
  });

  it("renders unsupported and returns to idle on Use another link", async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, "", "/?analyze=unsupported");
    renderPage({ entry: `/new-download?url=${encodeURIComponent(VIDEO_URL)}` });

    expect(await screen.findByText("This link isn’t supported")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("This link is not supported.");
    expect(
      screen.getByText("Try a direct MP4, WebM, MP3 or another supported media URL."),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Use another link" }));
    expect(
      screen.getByRole("heading", { name: "One link. All your options." }),
    ).toBeInTheDocument();
  });

  it("renders restricted sources without a retry affordance", async () => {
    window.history.replaceState({}, "", "/?analyze=restricted");
    renderPage({ entry: `/new-download?url=${encodeURIComponent(VIDEO_URL)}` });

    expect(await screen.findByText("This source restricts downloads")).toBeInTheDocument();
    expect(
      screen.getByText("VYDEXIO does not bypass DRM, sign-in requirements or source restrictions."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
  });

  it("renders unavailable with Try again and network errors with Retry", async () => {
    window.history.replaceState({}, "", "/?analyze=unavailable");
    const { unmount } = renderPage({ entry: `/new-download?url=${encodeURIComponent(VIDEO_URL)}` });
    expect(await screen.findByText("This media is unavailable")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    unmount();

    window.history.replaceState({}, "", "/?analyze=error");
    renderPage({ entry: `/new-download?url=${encodeURIComponent(VIDEO_URL)}` });
    expect(await screen.findByText("Couldn’t check that link")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});

describe("New Download selection and submission", () => {
  it("switches tabs and warns about formats without audio", async () => {
    const user = userEvent.setup();
    await openVideoReady(user);

    await user.click(screen.getByRole("radio", { name: /1080p · MP4 · H\.264 · no audio/ }));
    expect(screen.getByRole("note")).toHaveTextContent(/no audio track/);

    await user.click(screen.getByRole("tab", { name: "Audio" }));
    expect(screen.getByText("MP3 · 320 kbps · compressed")).toBeInTheDocument();
    expect(screen.getAllByText("Lossy → lossy re-encode.")).toHaveLength(2);
    expect(screen.getByTestId("output-file-name")).toHaveTextContent(
      "Alpine escape — Official film.m4a",
    );

    await user.click(screen.getByRole("tab", { name: "Video" }));
    expect(screen.getByText("1080p · MP4 · H.264")).toBeInTheDocument();
  });

  it("updates the footer with estimated sizes and audio conversions", async () => {
    const user = userEvent.setup();
    await openVideoReady(user);

    const footer = screen.getByRole("heading", { name: "Save to your device" }).closest("section");
    expect(footer).not.toBeNull();
    expect(within(footer as HTMLElement).getByText("248 MB")).toBeInTheDocument();
    expect(within(footer as HTMLElement).getByText("Original file")).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: /720p · MP4/ }));
    expect(within(footer as HTMLElement).getByText("~118 MB")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Audio" }));
    await user.click(screen.getByRole("radio", { name: /MP3 · 320 kbps/ }));
    expect(within(footer as HTMLElement).getByText("~10.9 MB")).toBeInTheDocument();
    expect(within(footer as HTMLElement).getByText("MP3 conversion")).toBeInTheDocument();
    expect(screen.getByTestId("output-file-name")).toHaveTextContent(
      "Alpine escape — Official film.mp3",
    );
  });

  it("creates exactly one waiting job on a double click and opens the queue", async () => {
    const user = userEvent.setup();
    await openVideoReady(user);

    await user.dblClick(screen.getByRole("button", { name: "Download" }));

    expect(await screen.findByText("Queue page")).toBeInTheDocument();
    await waitFor(() => {
      expect(fixtureQueue()).toHaveLength(1);
    });
    const [job] = fixtureQueue();
    expect(job).toMatchObject({
      title: "Alpine escape — Official film",
      status: "waiting",
      mediaKind: "video",
      formatId: "v-1080",
      sourceSite: "media.example.org",
    });
  });

  it("renders the audio-first result for an audio source", async () => {
    window.history.replaceState({}, "", "/?analyze=audio");
    renderPage({ entry: `/new-download?url=${encodeURIComponent(AUDIO_URL)}` });

    expect(await READY("Ready when you are.")).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Video" })).not.toBeInTheDocument();
    expect(screen.getByText("M4A · 256 kbps · compressed")).toBeInTheDocument();
    expect(screen.getByTestId("output-file-name")).toHaveTextContent("Designing with sound.m4a");

    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /MP3 · 320 kbps/ }));
    expect(screen.getByTestId("output-file-name")).toHaveTextContent("Designing with sound.mp3");
  });

  it("shows the configured download folder from bootstrap", async () => {
    const fixture = createFixtureOverview("normal");
    const data: OverviewData = {
      ...fixture,
      bootstrap: {
        ...fixture.bootstrap,
        settings: { ...fixture.bootstrap.settings, downloadFolder: "/Users/me/Media" },
      },
    };
    renderPage({ data, entry: `/new-download?url=${encodeURIComponent(VIDEO_URL)}` });

    await READY("Ready when you are.");
    expect(screen.getByText("~/Media")).toBeInTheDocument();
  });
});
