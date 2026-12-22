import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { convertFileSrc, isTauri } from "@tauri-apps/api/core";
import { useToast } from "@/components/ui/toast/toast-context";
import type { PlaylistItem } from "@/types/ipc";

function mediaSrc(path: string): string {
  return isTauri() ? convertFileSrc(path) : path;
}

function buildOrder(length: number, shuffleOn: boolean, keepIndex: number) {
  const indices = Array.from({ length }, (_, i) => i);
  if (!shuffleOn) return indices;
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = indices[i]!;
    indices[i] = indices[j]!;
    indices[j] = tmp;
  }
  if (keepIndex >= 0) {
    const pos = indices.indexOf(keepIndex);
    if (pos > 0) {
      indices.splice(pos, 1);
      indices.unshift(keepIndex);
    }
  }
  return indices;
}

export type PlayerContextValue = {
  queue: PlaylistItem[];
  queueOrder: number[];
  currentPos: number;
  currentItem: PlaylistItem | null;
  playing: boolean;
  shuffle: boolean;
  muted: boolean;
  volume: number;
  currentTime: number;
  duration: number;
  playFromList: (list: PlaylistItem[], startIndex: number, shuffleOn?: boolean) => void;
  togglePlayPause: () => void;
  playTrackAtPos: (pos: number) => void;
  next: () => void;
  previous: () => void;
  seek: (time: number) => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  stop: () => void;
};

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function usePlayer(): PlayerContextValue {
  const value = useContext(PlayerContext);
  if (!value) throw new Error("usePlayer must be used within PlayerProvider");
  return value;
}

export function usePlayerOptional(): PlayerContextValue | null {
  return useContext(PlayerContext);
}

export function PlayerProvider({ children }: { readonly children: ReactNode }) {
  const { toast } = useToast();
  const mediaRef = useRef<HTMLVideoElement | null>(null);

  const [queue, setQueue] = useState<PlaylistItem[]>([]);
  const [queueOrder, setQueueOrder] = useState<number[]>([]);
  const [currentPos, setCurrentPos] = useState<number>(-1);
  const [playing, setPlaying] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolumeState] = useState(0.8);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const seekingRef = useRef(false);

  const currentItem: PlaylistItem | null = useMemo(() => {
    if (currentPos < 0 || currentPos >= queueOrder.length) return null;
    const idx = queueOrder[currentPos];
    if (idx === undefined) return null;
    return queue[idx] ?? null;
  }, [currentPos, queueOrder, queue]);

  const playTrackAtPos = useCallback((pos: number) => {
    setCurrentPos(pos);
    setPlaying(true);
    setCurrentTime(0);
    setDuration(0);
  }, []);

  const playFromList = useCallback(
    (list: PlaylistItem[], startIndex: number, shuffleOn?: boolean) => {
      const playable = list.filter((i) => !i.missing);
      if (playable.length === 0) {
        toast({ title: "No playable items in this list.", tone: "warning" });
        return;
      }
      const startItem = list[startIndex];
      const playableIndex = startItem ? playable.findIndex((p) => p.id === startItem.id) : -1;
      const safeStart = playableIndex >= 0 ? playableIndex : 0;
      const useShuffle = shuffleOn ?? shuffle;
      const order = buildOrder(playable.length, useShuffle, safeStart);
      const pos = order.indexOf(safeStart);
      setQueue(playable);
      setQueueOrder(order);
      setCurrentPos(pos >= 0 ? pos : 0);
      setPlaying(true);
      setCurrentTime(0);
      setDuration(0);
    },
    [shuffle, toast],
  );

  const togglePlayPause = useCallback(() => {
    const el = mediaRef.current;
    if (!el || !currentItem) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      void el.play().catch(() => {
        toast({ title: "Could not play this file.", tone: "danger" });
        setPlaying(false);
      });
    }
  }, [currentItem, playing, toast]);

  const next = useCallback(() => {
    if (queueOrder.length === 0) return;
    const nextPos = currentPos + 1;
    if (nextPos < queueOrder.length) {
      playTrackAtPos(nextPos);
    } else {
      setPlaying(false);
      setCurrentTime(0);
      const el = mediaRef.current;
      if (el) {
        el.pause();
        el.currentTime = 0;
      }
    }
  }, [currentPos, playTrackAtPos, queueOrder.length]);

  const previous = useCallback(() => {
    const el = mediaRef.current;
    if (el && el.currentTime > 3) {
      el.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    if (queueOrder.length === 0) return;
    const prevPos = currentPos - 1;
    if (prevPos >= 0) {
      playTrackAtPos(prevPos);
    } else if (el) {
      el.currentTime = 0;
      setCurrentTime(0);
    }
  }, [currentPos, playTrackAtPos, queueOrder.length]);

  const seek = useCallback((time: number) => {
    const el = mediaRef.current;
    if (!el) return;
    el.currentTime = time;
    setCurrentTime(time);
  }, []);

  const setVolume = useCallback((v: number) => {
    setVolumeState(v);
    if (v > 0) setMuted(false);
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((m) => !m);
  }, []);

  const toggleShuffle = useCallback(() => {
    setShuffle((prev) => {
      const nextShuffle = !prev;
      if (queue.length === 0) return nextShuffle;
      const currentIdx = currentPos >= 0 ? (queueOrder[currentPos] ?? -1) : -1;
      const order = buildOrder(queue.length, nextShuffle, currentIdx);
      const pos = currentIdx >= 0 ? order.indexOf(currentIdx) : 0;
      setQueueOrder(order);
      setCurrentPos(pos >= 0 ? pos : 0);
      return nextShuffle;
    });
  }, [currentPos, queue, queueOrder]);

  const stop = useCallback(() => {
    const el = mediaRef.current;
    if (el) {
      el.pause();
      el.removeAttribute("src");
      el.load();
    }
    setPlaying(false);
    setCurrentPos(-1);
    setQueue([]);
    setQueueOrder([]);
    setCurrentTime(0);
    setDuration(0);
  }, []);

  // Load/swap source when current item changes.
  useEffect(() => {
    const el = mediaRef.current;
    if (!el) return;
    if (!currentItem) {
      el.removeAttribute("src");
      el.load();
      return;
    }
    const src = mediaSrc(currentItem.path);
    if (el.getAttribute("data-path") === currentItem.path) return;
    el.setAttribute("data-path", currentItem.path);
    el.src = src;
    el.load();
    el.volume = muted ? 0 : volume;
    if (playing) {
      void el.play().catch(() => {
        toast({ title: "Could not play this file in-app.", tone: "danger" });
        setPlaying(false);
      });
    }
  }, [currentItem, muted, playing, toast, volume]);

  // Sync play/pause when toggled for same source.
  useEffect(() => {
    const el = mediaRef.current;
    if (!el || !currentItem) return;
    if (el.getAttribute("data-path") !== currentItem.path) return;
    if (playing) {
      void el.play().catch(() => {
        /* handled */
      });
    } else {
      el.pause();
    }
  }, [playing, currentItem]);

  // Sync volume/mute.
  useEffect(() => {
    const el = mediaRef.current;
    if (!el) return;
    el.muted = muted;
    el.volume = volume;
  }, [muted, volume]);

  const value = useMemo<PlayerContextValue>(
    () => ({
      queue,
      queueOrder,
      currentPos,
      currentItem,
      playing,
      shuffle,
      muted,
      volume,
      currentTime,
      duration,
      playFromList,
      togglePlayPause,
      playTrackAtPos,
      next,
      previous,
      seek,
      setVolume,
      toggleMute,
      toggleShuffle,
      stop,
    }),
    [
      queue,
      queueOrder,
      currentPos,
      currentItem,
      playing,
      shuffle,
      muted,
      volume,
      currentTime,
      duration,
      playFromList,
      togglePlayPause,
      playTrackAtPos,
      next,
      previous,
      seek,
      setVolume,
      toggleMute,
      toggleShuffle,
      stop,
    ],
  );

  return (
    <PlayerContext.Provider value={value}>
      {children}
      {/* Persistent in-app media element (never unmounts across route changes). */}
      <video
        ref={mediaRef}
        className="hidden"
        onTimeUpdate={() => {
          const el = mediaRef.current;
          if (!el || seekingRef.current) return;
          setCurrentTime(el.currentTime || 0);
          setDuration(Number.isFinite(el.duration) ? el.duration : 0);
        }}
        onLoadedMetadata={() => {
          const el = mediaRef.current;
          if (!el) return;
          setDuration(Number.isFinite(el.duration) ? el.duration : 0);
        }}
        onDurationChange={() => {
          const el = mediaRef.current;
          if (!el) return;
          setDuration(Number.isFinite(el.duration) ? el.duration : 0);
        }}
        onEnded={() => next()}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => {
          if (mediaRef.current?.getAttribute("data-path")) {
            toast({ title: "This file can't be played in-app.", tone: "danger" });
            setPlaying(false);
          }
        }}
        playsInline
        preload="metadata"
      />
    </PlayerContext.Provider>
  );
}

// Expose seeking ref setter via context? Not needed; seek() sets time directly.
export function usePlayerSeekingRef() {
  // no-op placeholder (kept simple)
  return null;
}
