import { expect, test } from "vitest";
import css from "./tokens.css?raw";

const block = (selector: string) => css.slice(css.indexOf(`${selector} {`)).split("}")[0] ?? "";
const tokens = (source: string, pick: 0 | 1): Record<string, string> =>
  Object.fromEntries([...source.matchAll(/--([\w-]+): (?:light-dark\((#\w{6}), (#\w{6})\)|(#\w{6}));/g)].map((m) => [m[1], m[4] ?? m[2 + pick]]));

const luminance = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a = "", b = "") => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

const states = ["ok", "warn", "critical", "queue"];
const pairs = [
  ...["ink", "ink-muted"].flatMap((ink) => ["paper", "surface", "sunken"].map((surface) => [ink, surface])),
  ...states.flatMap((state) => [[state, "surface"], [state, `${state}-soft`]]),
  ["queue-ink", "queue"],
  ["surface", "critical"],
];

test.each([
  ["day", tokens(block(":root"), 0)],
  ["night", tokens(block(":root"), 1)],
  ["sage", tokens(block(':root[data-theme="sage"]'), 0)],
  ["dusk", tokens(block(':root[data-theme="dusk"]'), 1)],
])("%s is readable everywhere (WCAG AA)", (_, theme) => {
  const failing = pairs.map(([a = "", b = ""]) => `${a} on ${b}: ${contrast(theme[a], theme[b]).toFixed(2)}`).filter((line) => !(Number(line.split(": ")[1]) >= 4.5));
  expect(failing).toEqual([]);
});
