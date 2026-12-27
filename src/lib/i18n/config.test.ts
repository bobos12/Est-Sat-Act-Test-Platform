import assert from "node:assert/strict";
import { test } from "node:test";
import { localizeHref, splitLang } from "./config.ts";

test("Arabic is the plain address, English is under /en, shared pages have one address", () => {
  assert.equal(localizeHref("ar", "/exams?track=est"), "/exams?track=est");
  assert.equal(localizeHref("en", "/exams?track=est"), "/en/exams?track=est");
  assert.equal(localizeHref("en", "/"), "/en");
  assert.equal(localizeHref("en", "/en/exams"), "/en/exams");
  assert.equal(localizeHref("en", "/results/1"), "/results/1");
  assert.equal(localizeHref("en", "/articles/est-math"), "/articles/est-math");
  assert.deepEqual(splitLang("/en/exams"), { lang: "en", path: "/exams" });
  assert.deepEqual(splitLang("/exams"), { lang: null, path: "/exams" });
});
