import { test, expect } from "vitest";
import { recipeJSON, parseRecipe } from "./recipeJSON";
import { orders, fixture } from "./fixtures";
import { run } from "./engine";

test("a portable recipe replays independently of its local identity", () => {
  const json = recipeJSON({ ...orders, sourceHeaders: fixture("monday-1").headers });
  const copy = parseRecipe(json);
  expect(copy.id).not.toBe(orders.id);
  expect(parseRecipe(json).id).not.toBe(copy.id);
  expect(run(fixture("monday-2"), copy).rows).toEqual(fixture("expected").rows);
});
test("reject malformed, unsupported and broken recipes", () => {
  for (const text of [
    "null",
    "{",
    JSON.stringify({ ...orders, version: 2 }),
    JSON.stringify({ ...orders, steps: [] }),
    JSON.stringify({ ...orders, steps: [{ type: "unknown" }] }),
    JSON.stringify({ ...orders, sourceHeaders: ["Status"] }),
  ])
    expect(() => parseRecipe(text)).toThrow();
});
