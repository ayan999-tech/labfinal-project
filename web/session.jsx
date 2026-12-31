import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  useCallback,
} from "react";
import { configureStore, createSlice } from "@reduxjs/toolkit";
const preview = createSlice({
  name: "preview",
  initialState: {},
  reducers: {
    omit: (state, { payload }) => {
      state[payload.key] = payload.id;
    },
    reset: () => ({}),
  },
});
export const store = configureStore({ reducer: preview.reducer });
export const { omit, reset } = preview.actions;
export const Dive = createContext(null);
export const useMission = () => useContext(Dive);
export const pct = (x) => (100 * x).toFixed(1) + "%";
export const fmt = (x) => x.toFixed(2);
const base = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
export async function api(path, body) {
  const token = sessionStorage.token;
  const r = await fetch(base + "/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token && path !== "login"
        ? { Authorization: "Bearer " + token }
        : {}),
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (r.status === 401 && path !== "login" && token === sessionStorage.token)
    window.dispatchEvent(new Event("expired"));
  const data = await r.json();
  if (!r.ok)
    throw Object.assign(
      Error([data.message || r.statusText].flat().join(". ")),
      { status: r.status },
    );
  return data;
}
export function useRead(url, live = false) {
  const [result, set] = useState({});
  const seq = useRef(0);
  const refresh = useCallback(async () => {
    const n = ++seq.current;
    try {
      const data = await api(url);
      if (n === seq.current) set({ url, data });
    } catch (e) {
      if (n === seq.current)
        set((prev) => ({
          url,
          data: prev.url === url ? prev.data : null,
          error: e.status
            ? e.message
            : "Disconnected. Check the service and retry.",
        }));
    }
  }, [url]);
  useEffect(() => {
    if (!url) return;
    refresh();
    const timer = live && setInterval(refresh, 4500);
    return () => {
      seq.current++;
      clearInterval(timer);
    };
  }, [refresh, live]);
  return { ...(result.url === url ? result : {}), refresh };
}
