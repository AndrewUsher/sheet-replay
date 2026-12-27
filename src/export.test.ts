import { test, expect } from "vitest";
import { orders, fixture } from "./fixtures";
import { moduleSource } from "./export";
import { run } from "./engine";
test("standalone module has matching results and diagnostics", async () => {
  const recipe = structuredClone(orders);
  recipe.name = 'quoted "name" with a newline\n and a backtick `';
  const url = "data:text/javascript;base64," + Buffer.from(moduleSource(recipe)).toString("base64");
  const { default: replay } = await import(/* @vite-ignore */ url);
  for (const input of [fixture("monday-1"), fixture("monday-2"), fixture("expected")]) {
    expect(replay(input.headers, input.rows)).toEqual(run(input, recipe));
  }
});
