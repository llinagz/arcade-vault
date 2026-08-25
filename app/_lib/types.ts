export type Categoria = "TODOS" | "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";

export type Game = {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: Exclude<Categoria, "TODOS">;
  cover: string; // clase CSS de portada, ej. "cover-bricks"
  color: "cyan" | "magenta" | "yellow" | "green";
  best: number;
  plays: string; // ej. "12.4K"
};

export type ScoreRow = {
  rank: number;
  name: string;
  score: number;
  date: string; // "DD/MM/AAAA"
};

export type SessionUser = {
  name: string;
};

export type ScoreEntry = {
  game: string; // Game.id
  score: number;
  name: string;
  at: number; // Date.now()
};
