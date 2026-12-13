import { describe, expect, it } from "vitest";
import { estimateAudioBytes, formatDuration, formatMediaSize } from "@/lib/format";
import type { AudioTarget, MediaFormat } from "@/types/ipc";
import {
  extensionFromUrl,
  initialState,
  newDownloadReducer,
  outputFileName,
  recommendedFormatId,
  selectedAudio,
  selectedFormat,
  sortFormats,
  submitBlocker,
  type OkResult,
  type ReadyState,
} from "./reducer";

function format(id: string, overrides: Partial<MediaFormat> = {}): MediaFormat {
  return {
    id,
    label: `${id} · MP4`,
    container: "mp4",
    hasAudio: true,
    estimateOnly: false,
    ...overrides,
  };
}

const AUDIO: AudioTarget[] = [
  { id: "original", label: "Original audio · AAC", container: "m4a", codec: "AAC" },
  { id: "mp3-320", label: "MP3 · 320 kbps", container: "mp3", codec: "MP3", bitrateKbps: 320 },
];

function okResult(overrides: Partial<OkResult> = {}): OkResult {
  return {
    state: "ok",
    mediaKind: "video",
    title: "Alpine escape — Official film",
    sourceSite: "media.example.org",
    durationSec: 272,
    formats: [
      format("v-2160", { height: 2160, bitrateKbps: 18_000, estimateOnly: true }),
      format("v-1080", { height: 1080, bitrateKbps: 8_000 }),
      format("v-1080-noaudio", { height: 1080, bitrateKbps: 7_400, hasAudio: false }),
      format("v-720", { height: 720, bitrateKbps: 4_500, estimateOnly: true }),
    ],
    audioTargets: AUDIO,
    canonicalUrl: "https://media.example.org/alpine-escape.mp4",
    ...overrides,
  };
}

function readyWith(overrides: Partial<ReadyState> = {}): ReadyState {
  return {
    result: okResult(),
    tab: "video",
    selectedFormatId: "v-1080",
    selectedAudioId: "original",
    submitting: false,
    submitError: null,
    ...overrides,
  };
}

function analyzing(url = "https://media.example.org/alpine-escape.mp4") {
  return newDownloadReducer(initialState(url), { type: "analyze", requestId: 1 });
}

describe("format helpers", () => {
  it("formats durations and omits unknown ones", () => {
    expect(formatDuration(272)).toBe("04:32");
    expect(formatDuration(59)).toBe("00:59");
    expect(formatDuration(3_723)).toBe("1:02:03");
    expect(formatDuration(undefined)).toBeUndefined();
    expect(formatDuration(-1)).toBeUndefined();
  });

  it("prefixes estimates with ~ and keeps exact sizes bare", () => {
    expect(formatMediaSize(248_000_000, false)).toBe("248 MB");
    expect(formatMediaSize(118_000_000, true)).toBe("~118 MB");
    expect(formatMediaSize(undefined, true)).toBeUndefined();
  });

  it("estimates compressed audio from duration and bitrate only", () => {
    expect(estimateAudioBytes(272, 320)).toBeCloseTo(10_880_000);
    expect(estimateAudioBytes(272, undefined)).toBeUndefined();
  });
});

describe("recommendedFormatId", () => {
  it("chooses the best 1080p format that keeps audio", () => {
    expect(recommendedFormatId(okResult().formats)).toBe("v-1080");
  });

  it("ignores 4K, silent rows and falls back rather than returning nothing", () => {
    const formats = [
      format("v-2160", { height: 2160, bitrateKbps: 18_000 }),
      format("v-1080-noaudio", { height: 1080, hasAudio: false }),
    ];
    expect(recommendedFormatId(formats)).toBe("v-2160");
    expect(recommendedFormatId([])).toBeNull();
  });

  it("sorts best-first without mutating the input", () => {
    const formats = okResult().formats;
    const sorted = sortFormats(formats);
    expect(sorted.map((entry) => entry.id)).toEqual([
      "v-2160",
      "v-1080",
      "v-1080-noaudio",
      "v-720",
    ]);
    expect(formats.map((entry) => entry.id)[0]).toBe("v-2160");
  });
});

describe("newDownloadReducer", () => {
  it("starts idle with the URL it was given", () => {
    const state = initialState("https://example.com/a.mp4");
    expect(state.phase).toBe("idle");
    expect(state.url).toBe("https://example.com/a.mp4");
  });

  it("rejects an empty or invalid URL before any request", () => {
    const empty = newDownloadReducer(initialState("  "), { type: "analyze", requestId: 1 });
    expect(empty.phase).toBe("idle");
    expect(empty.inputError).toMatch(/Paste a media link/);

    const ftp = newDownloadReducer(initialState("ftp://example.com/a.mp4"), {
      type: "analyze",
      requestId: 1,
    });
    expect(ftp.phase).toBe("idle");
    expect(ftp.inputError).toMatch(/http/);
  });

  it("moves to analyzing and clears a previous failure", () => {
    const state = analyzing();
    expect(state.phase).toBe("analyzing");
    expect(state.requestId).toBe(1);
    expect(state.ready).toBeNull();
  });

  it("opens the video tab with the recommended format and first audio target", () => {
    const state = newDownloadReducer(analyzing(), {
      type: "resolved",
      requestId: 1,
      result: okResult(),
    });
    expect(state.phase).toBe("ready");
    expect(state.ready?.tab).toBe("video");
    expect(state.ready?.selectedFormatId).toBe("v-1080");
    expect(state.ready?.selectedAudioId).toBe("original");
  });

  it("opens an audio-only result on the audio tab", () => {
    const state = newDownloadReducer(analyzing("https://example.com/sound.mp3"), {
      type: "resolved",
      requestId: 1,
      result: okResult({ mediaKind: "audio", formats: [] }),
    });
    expect(state.ready?.tab).toBe("audio");
    expect(state.ready?.selectedFormatId).toBeNull();
  });

  it("maps designed failure results onto their phases", () => {
    const restricted = newDownloadReducer(analyzing(), {
      type: "resolved",
      requestId: 1,
      result: { state: "restricted", reason: "drm" },
    });
    expect(restricted.phase).toBe("restricted");
    expect(restricted.failure?.reason).toBe("drm");

    const unavailable = newDownloadReducer(analyzing(), {
      type: "resolved",
      requestId: 1,
      result: { state: "unavailable" },
    });
    expect(unavailable.phase).toBe("unavailable");

    const unsupported = newDownloadReducer(analyzing(), {
      type: "resolved",
      requestId: 1,
      result: { state: "unsupported" },
    });
    expect(unsupported.phase).toBe("unsupported");
  });

  it("treats an empty format and audio list as unsupported", () => {
    const state = newDownloadReducer(analyzing(), {
      type: "resolved",
      requestId: 1,
      result: okResult({ formats: [], audioTargets: [] }),
    });
    expect(state.phase).toBe("unsupported");
    expect(state.ready).toBeNull();
  });

  it("keeps a network error as a retryable error phase", () => {
    const error = { code: "E_NETWORK" as const, message: "Offline", retryable: true };
    const state = newDownloadReducer(analyzing(), { type: "failed", requestId: 1, error });
    expect(state.phase).toBe("error");
    expect(state.failure?.error).toEqual(error);
  });

  it("ignores replies for a superseded or canceled request", () => {
    const canceled = newDownloadReducer(analyzing(), { type: "cancel" });
    expect(canceled.phase).toBe("idle");
    expect(canceled.url).toBe("https://media.example.org/alpine-escape.mp4");

    const stale = newDownloadReducer(canceled, {
      type: "resolved",
      requestId: 1,
      result: okResult(),
    });
    expect(stale.phase).toBe("idle");
    expect(stale.ready).toBeNull();

    const current = newDownloadReducer(analyzing(), { type: "analyze", requestId: 2 });
    const late = newDownloadReducer(current, {
      type: "failed",
      requestId: 1,
      error: { code: "E_NETWORK", message: "late", retryable: true },
    });
    expect(late.phase).toBe("analyzing");
  });

  it("resets to idle but keeps the URL for editing", () => {
    const ready = newDownloadReducer(analyzing(), {
      type: "resolved",
      requestId: 1,
      result: okResult(),
    });
    const idle = newDownloadReducer(ready, { type: "reset" });
    expect(idle.phase).toBe("idle");
    expect(idle.url).toBe(ready.url);
  });

  it("switches tabs and resets that tab to its default", () => {
    const ready = newDownloadReducer(analyzing(), {
      type: "resolved",
      requestId: 1,
      result: okResult(),
    });
    const picked = newDownloadReducer(ready, { type: "select-audio", targetId: "mp3-320" });
    expect(picked.ready?.selectedAudioId).toBe("mp3-320");

    const audio = newDownloadReducer(picked, { type: "tab", tab: "audio" });
    expect(audio.ready?.tab).toBe("audio");
    expect(audio.ready?.selectedAudioId).toBe("original");

    const video = newDownloadReducer(
      newDownloadReducer(audio, { type: "select-format", formatId: "v-720" }),
      { type: "tab", tab: "video" },
    );
    expect(video.ready?.selectedFormatId).toBe("v-1080");
  });

  it("refuses to start without an explicit selection and blocks doubles", () => {
    const bare = readyWith({ selectedFormatId: null });
    expect(submitBlocker(bare)).toMatch(/Choose a video format/);
    expect(
      newDownloadReducer({ ...initialState(), phase: "ready", ready: bare }, { type: "submit" }),
    ).toMatchObject({ ready: { submitting: false } });

    const ready = readyWith();
    const starting = newDownloadReducer(
      { ...initialState(), phase: "ready", ready },
      {
        type: "submit",
      },
    );
    expect(starting.ready?.submitting).toBe(true);
    expect(submitBlocker(starting.ready as ReadyState)).toMatch(/starting/);

    const failed = newDownloadReducer(starting, {
      type: "submit-failed",
      message: "Disk is full.",
    });
    expect(failed.ready?.submitting).toBe(false);
    expect(failed.ready?.submitError).toBe("Disk is full.");
  });

  it("flags a stale selection instead of submitting it", () => {
    expect(submitBlocker(readyWith({ selectedFormatId: "gone" }))).toMatch(/no longer available/);
    expect(submitBlocker(readyWith({ tab: "audio", selectedAudioId: "gone" }))).toMatch(
      /no longer available/,
    );
  });

  it("derives the output name from the chosen container", () => {
    const ready = readyWith();
    expect(outputFileName(ready)).toBe("Alpine escape — Official film.mp4");
    expect(
      outputFileName(
        readyWith({
          tab: "audio",
          selectedAudioId: "mp3-320",
          result: okResult({ mediaKind: "audio" }),
        }),
      ),
    ).toBe("Alpine escape — Official film.mp3");
    expect(
      outputFileName(
        readyWith({
          tab: "audio",
          selectedAudioId: null,
          result: okResult({
            mediaKind: "audio",
            formats: [],
            canonicalUrl: "https://example.com/sound.opus?token=1",
          }),
        }),
      ),
    ).toBe("Alpine escape — Official film.opus");
  });

  it("reads extensions only from clean URL paths", () => {
    expect(extensionFromUrl("https://example.com/a/b/clip.MP4?x=1")).toBe("mp4");
    expect(extensionFromUrl("https://example.com/clip")).toBeUndefined();
    expect(extensionFromUrl("not a url")).toBeUndefined();
  });

  it("exposes the selected format and target by id", () => {
    const ready = readyWith();
    expect(selectedFormat(ready)?.id).toBe("v-1080");
    expect(selectedAudio(ready)?.id).toBe("original");
    expect(selectedFormat(readyWith({ selectedFormatId: null }))).toBeUndefined();
  });
});
