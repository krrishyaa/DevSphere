export function formatDate(value: string | null | undefined, options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) {
  if (!value) return "No date";
  return new Intl.DateTimeFormat(undefined, options).format(new Date(`${value.slice(0, 10)}T12:00:00`));
}

export function relativeTime(value: string) {
  const minutes = Math.round((new Date(value).getTime() - Date.now()) / 60_000);
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  if (Math.abs(minutes) < 60) return formatter.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return formatter.format(hours, "hour");
  return formatter.format(Math.round(hours / 24), "day");
}

export function humanize(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

const LANGUAGE_COLORS: Record<string, string> = {
  typescript: "#3178c6",
  javascript: "#f1e05a",
  python: "#3572A5",
  react: "#61dafb",
  rust: "#dea584",
  go: "#00ADD8",
  golang: "#00ADD8",
  java: "#b07219",
  "c#": "#178600",
  "c++": "#f34b7d",
  css: "#563d7c",
  html: "#e34c26",
  postgresql: "#336791",
  postgres: "#336791",
  sql: "#e38c00",
  fastapi: "#009688",
  tailwind: "#38bdf8",
  "tailwind css": "#38bdf8",
  docker: "#2496ed",
  node: "#5fa04e",
  "node.js": "#5fa04e",
  nextjs: "#8b949e",
  "next.js": "#8b949e",
  vite: "#646cff",
};

export function getTechColor(label: string): string {
  const key = label.trim().toLowerCase();
  if (LANGUAGE_COLORS[key]) return LANGUAGE_COLORS[key];
  const palette = ["#2f81f7", "#3fb950", "#d29922", "#a371f7", "#39c5cf", "#db61a2"];
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return palette[hash % palette.length];
}
