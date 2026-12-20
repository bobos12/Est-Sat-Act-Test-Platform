import { test } from "node:test";
import assert from "node:assert/strict";
import { periodText, saleActive, seasonSitting, type Sitting } from "./pricing.ts";

const sittings: Sitting[] = [
  { name: "EST May 2027", track: "EST", sits_on: "2027-05-08" },
  { name: "EST January 2027", track: "EST", sits_on: "2027-01-09" },
  { name: "SAT March 2027", track: "SAT", sits_on: "2027-03-13" },
];

test("season pass runs to the next sitting at least 14 days away", () => {
  assert.equal(seasonSitting(sittings, new Date("2026-12-14T10:00:00Z"))?.name, "EST January 2027");
  // 13 days before the January sitting: too close, so the next one
  assert.equal(seasonSitting(sittings, new Date("2026-12-27T10:00:00Z"))?.name, "SAT March 2027");
  // exactly 14 days before still counts
  assert.equal(seasonSitting(sittings, new Date("2026-12-26T10:00:00Z"))?.name, "EST January 2027");
});

test("season pass uses Cairo dates", () => {
  // 23:30 UTC on 26 Dec is already 27 Dec in Cairo (UTC+2)
  assert.equal(seasonSitting(sittings, new Date("2026-12-26T23:30:00Z"))?.name, "SAT March 2027");
});

test("season pass filters by track and returns null when nothing is far enough", () => {
  assert.equal(seasonSitting(sittings, new Date("2026-12-14T10:00:00Z"), "SAT")?.name, "SAT March 2027");
  assert.equal(seasonSitting(sittings, new Date("2027-05-01T10:00:00Z")), null);
  assert.equal(seasonSitting([], new Date()), null);
});

test("a sale counts only before its end and below the regular price", () => {
  const now = Date.parse("2026-12-14T10:00:00Z");
  const plan = { price_cents: 45000, sale_price_cents: 35000, sale_ends_at: "2026-12-20T22:00:00Z" };
  assert.equal(saleActive(plan, now), true);
  assert.equal(saleActive({ ...plan, sale_ends_at: "2026-12-14T09:59:59Z" }, now), false);
  assert.equal(saleActive({ ...plan, sale_price_cents: null }, now), false);
  assert.equal(saleActive({ ...plan, sale_price_cents: 45000 }, now), false);
});

test("period text", () => {
  assert.equal(periodText({ period: "days", period_days: 7, interval_months: 1 }), "7 days");
  assert.equal(periodText({ period: "months", period_days: null, interval_months: 1 }), "month");
  assert.equal(periodText({ period: "months", period_days: null, interval_months: 12 }), "year");
  assert.equal(periodText({ period: "sitting", period_days: null, interval_months: 3 }, sittings[1]), "until 9 Jan 2027");
});

test("admin times are Cairo times, winter and summer", async () => {
  const { cairoLocalToIso, isoToCairoLocal } = await import("./pricing.ts");
  assert.equal(cairoLocalToIso("2026-12-20T23:59"), "2026-12-20T21:59:00.000Z"); // UTC+2
  assert.equal(cairoLocalToIso("2027-07-10T12:00"), "2027-07-10T09:00:00.000Z"); // UTC+3 (summer)
  assert.equal(isoToCairoLocal("2026-12-20T21:59:00.000Z"), "2026-12-20T23:59");
});
