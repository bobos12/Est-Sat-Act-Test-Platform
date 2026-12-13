import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { scaledScore } from "./score.ts";

const SAT_SQL = join(import.meta.dirname, "../../supabase/content/sat/sql");
const pct = (correct: number, total: number) => Math.round((10000 * correct) / total) / 100;

// The official SAT raw -> scaled tables shipped in the content SQL.
const satTables = readdirSync(SAT_SQL)
  .filter((f) => f.endsWith(".sql"))
  .flatMap((f) => [...readFileSync(join(SAT_SQL, f), "utf8").matchAll(/'(\[\[\d+, \d+\](?:, \[\d+, \d+\])*\])'::jsonb/g)])
  .map((m) => JSON.parse(m[1]) as [number, number][]);

test("EST: 0 correct gives the minimum, 200", () => {
  assert.equal(scaledScore(pct(0, 50), 0, null), 200);
});

test("EST: all correct gives 800", () => {
  assert.equal(scaledScore(pct(50, 50), 50, null), 800);
});

test("EST: score never decreases as correct answers increase", () => {
  for (const total of [44, 50, 54, 15]) {
    let prev = 0;
    for (let c = 0; c <= total; c++) {
      const s = scaledScore(pct(c, total), c, null);
      assert.ok(s >= prev, `${c}/${total} gave ${s} < ${prev}`);
      assert.ok(s >= 200 && s <= 800);
      prev = s;
    }
  }
});

test("EST: linear midpoint (25/50 = 500)", () => {
  assert.equal(scaledScore(pct(25, 50), 25, null), 500);
});

test("SAT: every official table has been found", () => {
  assert.ok(satTables.length >= 8, `found ${satTables.length}`);
});

test("SAT: 0 correct gives 200 and all correct gives 800 on every official table", () => {
  for (const t of satTables) {
    const total = t.length - 1;
    assert.equal(scaledScore(0, 0, t), 200);
    assert.equal(scaledScore(100, total, t), 800);
  }
});

test("SAT: score never decreases as correct answers increase", () => {
  for (const t of satTables) {
    let prev = 0;
    for (let c = 0; c < t.length; c++) {
      const s = scaledScore(pct(c, t.length - 1), c, t);
      assert.ok(s >= prev, `${c} correct gave ${s} < ${prev}`);
      prev = s;
    }
  }
});

test("Out-of-range input is clamped", () => {
  assert.equal(scaledScore(-5, 0, null), 200);
  assert.equal(scaledScore(140, 60, null), 800);
  assert.equal(scaledScore(100, 99, satTables[0]), 800);
});
