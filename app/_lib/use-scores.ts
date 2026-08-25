import type { ScoreEntry } from "./types";

export function addScore(entry: Omit<ScoreEntry, "at">) {
  try {
    const all: ScoreEntry[] = JSON.parse(localStorage.getItem("av_scores") || "[]");
    all.push({ ...entry, at: Date.now() });
    localStorage.setItem("av_scores", JSON.stringify(all));
  } catch {}
}
