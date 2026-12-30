import { test, expect } from "vitest";
import { orders, fixture } from "./fixtures";
import { moduleSource } from "./export";
import { run } from "./engine";
test("standalone module has matching results and diagnostics", async () => {
  const recipe = structuredClone(orders);
  recipe.name = 'quoted "name" with a newline\n and a backtick `';
  const source = moduleSource(recipe);
  expect(source).not.toContain('"updated":');
  expect(source).not.toContain('"id": "demo"');
  const url = "data:text/javascript;base64," + Buffer.from(source).toString("base64");
  const { default: replay } = await import(/* @vite-ignore */ url);
  for (const input of [fixture("monday-1"), fixture("monday-2"), fixture("expected")]) {
    expect(replay(input.headers, input.rows)).toEqual(run(input, recipe));
  }
});

test("standalone modules honor the saved new-column policy", async () => {
  const sourceHeaders = fixture("monday-1").headers;
  const recipe = { ...orders, sourceHeaders, excludeNewColumns: true };
  const input = fixture("monday-2");
  input.headers.push("Region");
  for (const row of input.rows) row.push("West");
  const url = "data:text/javascript;base64," + Buffer.from(moduleSource(recipe)).toString("base64");
  const { default: replay } = await import(/* @vite-ignore */ url);
  const result = replay(input.headers, input.rows);
  expect(result).toEqual(run(input, recipe));
  expect(result.headers).not.toContain("Region");
});

import guide from "../docs/javascript.md?raw";
test("the documented module example reproduces Monday 2", async () => {
  const url = "data:text/javascript;base64," + Buffer.from(moduleSource(orders)).toString("base64");
  const example = guide
    .split("```js")[1]
    .split("```")[0]
    .replace("./Supplier orders.mjs", url)
    .split("console.table")[0];
  const script =
    "data:text/javascript;base64," +
    Buffer.from(example + "\nexport default result").toString("base64");
  const { default: result } = await import(/* @vite-ignore */ script);
  expect(result.rows).toEqual(fixture("expected").rows);
  expect(result.warnings).toHaveLength(1);
});

test("standalone modules diagnose invalid inputs before running", async () => {
  const url = "data:text/javascript;base64," + Buffer.from(moduleSource(orders)).toString("base64");
  const { default: replay } = await import(/* @vite-ignore */ url);
  expect(replay(["A", "A"], []).error).toMatch(/Duplicate column A/);
  expect(replay([" A"], []).error).toMatch(/trimmed strings/);
  expect(replay(["A", "B"], [["one"]]).error).toMatch(/fields in record 2/);
  expect(replay(["A"], [[1]]).error).toMatch(/string values in record 2/);
});
