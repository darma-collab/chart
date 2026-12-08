import { useCallback, useEffect, useRef, useState } from "react";
import { normalize, type AppData } from "./model";

interface DesktopBridge {
  load(): Promise<unknown | null>;
  save(json: string): Promise<{ ok: boolean; error?: string }>;
  saveSync(json: string): void;
  savePng(dataUrl: string, fileName: string): Promise<{ ok: boolean; path?: string; canceled?: boolean }>;
  dataDir(): Promise<string>;
  openDataDir(): Promise<void>;
}

declare global {
  interface Window {
    desktop?: DesktopBridge;
  }
}

const LS_KEY = "chart-generator-data";
export const desktop = () => window.desktop;

async function loadRaw(): Promise<unknown | null> {
  if (window.desktop) return window.desktop.load();
  const s = localStorage.getItem(LS_KEY);
  return s ? JSON.parse(s) : null;
}

async function saveRaw(json: string) {
  if (window.desktop) {
    const r = await window.desktop.save(json);
    if (!r.ok) throw new Error(r.error || "Save failed");
  } else {
    localStorage.setItem(LS_KEY, json);
  }
}

export type SaveStatus =
  | { state: "idle" }
  | { state: "saving" }
  | { state: "saved"; at: number }
  | { state: "error"; message: string };

const SAVE_DELAY = 400;

/**
 * Holds all app data and writes it to disk shortly after every change,
 * plus a synchronous flush when the window closes.
 */
export function usePersistentData() {
  const [data, setDataState] = useState<AppData | null>(null);
  const [status, setStatus] = useState<SaveStatus>({ state: "idle" });
  const timer = useRef<number | null>(null);
  const pending = useRef<string | null>(null);
  const current = useRef<AppData | null>(null);

  useEffect(() => {
    const apply = (d: AppData) => {
      current.current = d;
      setDataState(d);
    };
    loadRaw()
      .then((raw) => apply(normalize(raw)))
      .catch(() => apply(normalize(null)));
  }, []);

  const flush = useCallback(async () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    const json = pending.current;
    if (json == null) return;
    pending.current = null;
    try {
      await saveRaw(json);
      setStatus(pending.current == null ? { state: "saved", at: Date.now() } : { state: "saving" });
    } catch (e) {
      pending.current = pending.current ?? json;
      setStatus({ state: "error", message: (e as Error).message });
    }
  }, []);

  const setData = useCallback(
    (updater: (d: AppData) => AppData) => {
      const prev = current.current;
      if (!prev) return;
      const next = updater(prev);
      if (next === prev) return;
      current.current = next;
      setDataState(next);
      pending.current = JSON.stringify(next);
      setStatus({ state: "saving" });
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(flush, SAVE_DELAY);
    },
    [flush],
  );

  useEffect(() => {
    const onUnload = () => {
      if (pending.current == null) return;
      if (window.desktop) window.desktop.saveSync(pending.current);
      else localStorage.setItem(LS_KEY, pending.current);
      pending.current = null;
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, []);

  return { data, setData, status };
}
