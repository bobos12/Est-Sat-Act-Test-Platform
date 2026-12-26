import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { ar } from "./ar.ts";
import { arClient } from "./ar-client.ts";

const files = readdirSync("src", { recursive: true, encoding: "utf8" })
  .filter((f) => /\.tsx?$/.test(f) && !f.endsWith(".test.ts"))
  .map((f) => ({ f, text: readFileSync(`src/${f}`, "utf8") }))
  .filter(({ text }) => /getT\(|useT\(| t: T\b/.test(text));
const keys = (text: string) => [...text.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse(`"${m[1]}"`) as string);

test("every translated string has Arabic, and client components have theirs in ar-client", () => {
  const missing: string[] = [];
  for (const { f, text } of files) {
    const client = text.includes("useT()");
    for (const k of keys(text)) if (!(k in arClient) && (client || !(k in ar))) missing.push(`${f}: ${k}`);
  }
  assert.deepEqual(missing, []);
});

test("Arabic keeps the same {placeholders} as the English", () => {
  const vars = (s: string) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();
  const bad = Object.entries({ ...ar, ...arClient }).filter(([en, text]) => vars(text).some((v) => !vars(en).includes(v)));
  assert.deepEqual(bad, []);
});
