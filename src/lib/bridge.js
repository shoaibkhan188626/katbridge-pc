import { invoke as tauriInvoke } from "@tauri-apps/api/core";

// Tauri v2 invoke, with the global bridge as fallback (withGlobalTauri).
export function invoke(cmd, args) {
  if (window.__TAURI__?.core?.invoke) return window.__TAURI__.core.invoke(cmd, args);
  return tauriInvoke(cmd, args);
}

export const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem("katbridge." + k);
      return v === null ? d : JSON.parse(v);
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem("katbridge." + k, JSON.stringify(v));
    } catch {}
  },
};

export const inr = (n) =>
  "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });

export const fmtClock = (ts) =>
  new Date(ts).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

export const fmtT = (s) =>
  isFinite(s) ? Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0") : "0:00";

export const fmtRate = (bps) =>
  bps > 1048576 ? (bps / 1048576).toFixed(1) + " MB/s" : Math.round(bps / 1024) + " KB/s";

export function fmtGB(v) {
  const n = Number(v);
  if (!isFinite(n)) return String(v);
  return n > 1e6 ? (n / 1e9).toFixed(1) + " GB" : n.toFixed(1) + " GB";
}

export const pick = (o, keys) => {
  for (const k of keys) if (o && o[k] !== undefined && o[k] !== null) return o[k];
  return "—";
};
