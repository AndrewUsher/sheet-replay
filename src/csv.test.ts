import { readFileSync } from "node:fs";
import { test } from "vitest";
import assert from "node:assert/strict";
import { parseCSV } from "./csv.ts";
test("CSV retains string values and logical record numbers", () => {
  assert.deepEqual(parseCSV('\ufeff ID ,Notes\n0001,"a,b"\n\n0002,"a\nb"'), {
    headers: ["ID", "Notes"],
    rows: [
      ["0001", "a,b"],
      ["0002", "a\nb"],
    ],
    records: [2, 4],
  });
  for (const n of [1, 2])
    assert.equal(
      parseCSV(readFileSync("docs/demo/monday-" + n + ".csv", "utf8")).rows.length,
      n + 2,
    );
});
test("bad files fail before editing", () => {
  for (const text of ["", "A, ", "A, A", "A,B\nx", 'A\n"oops'])
    assert.throws(() => parseCSV(text), /record/i);
  assert.deepEqual(parseCSV("A,B").rows, []);
});

test("width errors count blank records and quoted newlines consistently", () => {
  assert.throws(() => parseCSV('A,B\n1,"two\nlines"\n\nwrong'), /record 4/);
  assert.throws(() => parseCSV('A,B\n1,"two\nlines"\n\n2,"malformed'), /record 4/i);
});

test("explicit delimiters preserve quoted separator characters and line breaks", () => {
  for (const separator of [",", ";", "\t"] as const) {
    const text = `ID${separator}Note\n0001${separator}"a${separator}b\nc"`;
    assert.deepEqual(parseCSV(text, separator).rows, [["0001", `a${separator}b\nc`]]);
  }
});
