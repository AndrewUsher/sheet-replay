import { test } from "vitest";
import assert from "node:assert/strict";
import { run, required, plan, type Step } from "./engine.ts";
import { parseCSV } from "./csv.ts";
const execute = (text: string, ...steps: Step[]) => run(parseCSV(text), { version: 1, steps });
test("draft copies input and rejects unknown versions", () => {
  const input = parseCSV("A\nx");
  const out = execute("A\nx");
  assert.deepEqual(out.rows, input.rows);
  run(input, { version: 1, steps: [] }).rows[0][0] = "y";
  assert.equal(input.rows[0][0], "x");
  assert.ok(run(input, { version: 2 as 1, steps: [] }).error);
});
test("preflight walks zero-row dependencies", () => {
  const steps: Step[] = [
    { id: "1", type: "Rename", column: "A", to: "Name" },
    { id: "2", type: "Split", column: "Name", delimiter: " ", left: "First", right: "Last" },
    { id: "3", type: "Remove", columns: ["Last"] },
  ];
  assert.deepEqual(required(steps), ["A"]);
  assert.equal(plan(["B", "A"], steps).error, undefined);
  assert.equal(execute("B", ...steps).broken, 0);
  assert.equal(execute("A", ...steps, steps[2]).broken, 3);
});
test("remove and rename preserve surviving values", () => {
  const steps: Step[] = [
    { id: "1", type: "Remove", columns: ["B", "D"] },
    { id: "2", type: "Rename", column: "C", to: "Z" },
  ];
  const r = execute("A,B,C,D\n1,2,3,4", ...steps);
  assert.deepEqual(r.headers, ["A", "Z"]);
  assert.deepEqual(r.rows, [["1", "3"]]);
  assert.ok(execute("A,B,C", ...steps).error);
  assert.ok(execute("C,Z", steps[1]).error);
});
test("trim before exact exclusion", () => {
  const a: Step = { id: "1", type: "Trim", columns: ["X"] },
    b: Step = { id: "2", type: "Exclude", column: "X", value: "C" };
  const text = "X\n C \nc\n A  B ";
  assert.deepEqual(execute(text, a, b).rows, [["c"], ["A  B"]]);
  assert.deepEqual(execute(text, b, a).records, [2, 3, 4]);
});
test("split once, preserve incomplete values", () => {
  const s: Step = {
    id: "1",
    type: "Split",
    column: "X",
    delimiter: " ",
    left: "First",
    right: "Last",
  };
  const text =
    "X,Y\nMary van Buren,1\nCher,2\n,3\nLee ,4\n  Ana   de  la Cruz  ,5\nJo\tPark,6\nAli\u00a0Khan,7";
  const r = execute(text, s);
  assert.deepEqual(r.rows, [
    ["Mary", "van Buren", "1"],
    ["Cher", "", "2"],
    ["", "", "3"],
    ["Lee ", "", "4"],
    ["Ana", "de  la Cruz", "5"],
    ["Jo", "Park", "6"],
    ["Ali", "Khan", "7"],
  ]);
  assert.equal(r.warnings.length, 2);
  assert.ok(execute("X,Last", s).error);
  assert.deepEqual(execute(text, { ...s, literalDelimiter: true }).rows.slice(4), [
    ["  Ana   de  la Cruz  ", "", "5"],
    ["Jo\tPark", "", "6"],
    ["Ali\u00a0Khan", "", "7"],
  ]);
  assert.deepEqual(execute("X\na::b::c", { ...s, delimiter: "::" }).rows, [["a", "b::c"]]);
});
test("strict dates preserve invalid and empty values", () => {
  const date: Step = { id: "1", type: "Date", column: "Date", format: "DD/MM/YYYY" };
  const r = execute("Date,X\n03/04/2026,x\n29/02/2024,x\n29/02/2025,x\nTBC,x\n,x", date);
  assert.deepEqual(
    r.rows.map((row) => row[0]),
    ["2026-04-03", "2024-02-29", "29/02/2025", "TBC", ""],
  );
  assert.deepEqual(r.counts, [2]);
  assert.equal(r.warnings.length, 2);
  assert.equal(
    execute("Date\n03/04/2026", { ...date, format: "MM/DD/YYYY" }).rows[0][0],
    "2026-03-04",
  );
});
test("explicit output order appends additional fields", () => {
  const s: Step = { id: "1", type: "Reorder", columns: ["A", "B"] };
  const r = execute("C,B,D,A\n3,2,4,1", s);
  assert.deepEqual(r.extra, ["C", "D"]);
  assert.deepEqual(r.rows, [["1", "2", "3", "4"]]);
  assert.deepEqual(execute("A,B", s).headers, ["A", "B"]);
});
import { orders, fixture } from "./fixtures";
test("the same seven Steps clean both Mondays", () => {
  const first = run(fixture("monday-1"), orders);
  assert.equal(first.rows.length, 2);
  assert.equal(first.rows[0][3], "2026-04-03");
  const second = run(fixture("monday-2"), orders),
    expected = fixture("expected");
  assert.deepEqual(second.rows, expected.rows);
  assert.deepEqual(second.headers, expected.headers);
  assert.deepEqual(second.records, [2, 3, 5]);
  assert.deepEqual(
    second.warnings.map((w) => w.value),
    ["TBC"],
  );
});
