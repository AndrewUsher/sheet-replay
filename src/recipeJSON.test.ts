import { test, expect } from "vitest";
import { importDrafts, libraryJSON, recipeJSON, parseRecipe } from "./recipeJSON";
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
test("library backup contains only portable recipes", () => {
  const first = { ...orders, sourceHeaders: fixture("monday-1").headers };
  const second = { ...orders, name: "Other", id: "other" };
  expect(JSON.parse(libraryJSON([first, second]))).toEqual({
    version: 1,
    recipes: [first, second].map((r) => JSON.parse(recipeJSON(r))),
  });
});
test("resolve conflicts within a backup and against existing recipes", () => {
  const drafts = importDrafts(libraryJSON([orders, orders]), [orders.name]);
  expect(drafts.map((r) => r.recipe.name)).toEqual([orders.name + " (2)", orders.name + " (3)"]);
  expect(drafts[0].recipe.id).not.toBe(drafts[1].recipe.id);
});
test("reject empty, incompatible and partially invalid backups", () => {
  expect(() => importDrafts('{"version":1,"recipes":[]}', [])).toThrow(/no recipes/);
  expect(() => importDrafts('{"version":2,"recipes":[]}', [])).toThrow(/version/);
  expect(() => importDrafts(JSON.stringify({ version: 1, recipes: [orders, null] }), [])).toThrow(
    /Recipe 2/,
  );
});

test("portable recipes can exclude unexpected source columns", () => {
  const sourceHeaders = fixture("monday-1").headers;
  const input = fixture("monday-2");
  input.headers.push("Region");
  for (const row of input.rows) row.push("West");
  const saved = { ...orders, sourceHeaders };
  expect(run(input, saved).headers).toContain("Region");
  const copy = parseRecipe(recipeJSON({ ...saved, excludeNewColumns: true }));
  const result = run(input, copy);
  expect(result.extra).toEqual(["Region"]);
  expect(result.headers).not.toContain("Region");
  expect(result.rows).toEqual(fixture("expected").rows);
});

test("a portable recipe preserves an explicitly literal space delimiter", () => {
  const steps = [
    {
      id: "1",
      type: "Split",
      column: "Name",
      delimiter: " ",
      literalDelimiter: true,
      left: "First",
      right: "Last",
    },
  ] as const;
  const copy = parseRecipe(recipeJSON({ ...orders, steps: [...steps] }));
  expect(copy.steps).toEqual(steps);
});
