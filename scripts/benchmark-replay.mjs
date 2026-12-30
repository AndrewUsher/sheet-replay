import { cpus } from "node:os";
import { run } from "../src/engine.ts";

console.log(`${process.version} · ${process.platform}/${process.arch} · ${cpus()[0]?.model}`);
for (const { name, height, width } of [
  { name: "Tall CSV", height: 100_000, width: 12 },
  { name: "Wide CSV", height: 10_000, width: 200 },
]) {
  const headers = [
    "Status",
    "Customer",
    "Date",
    ...Array.from({ length: width - 3 }, (_, index) => "Field " + (index + 1)),
  ];
  const records = Array.from({ length: height }, (_, index) => index + 2);
  const rows = records.map((record) => [
    record % 10 === 0 ? "Cancelled" : "Open",
    " Mary van Buren ",
    record % 101 === 0 ? "TBC" : "21/04/2026",
    ...headers.slice(3).map(() => String(record)),
  ]);
  const steps = [
    { id: "1", type: "Exclude", column: "Status", value: "Cancelled" },
    { id: "2", type: "Trim", columns: ["Customer"] },
    { id: "3", type: "Split", column: "Customer", delimiter: " ", left: "First", right: "Last" },
    { id: "4", type: "Date", column: "Date", format: "DD/MM/YYYY" },
    { id: "5", type: "Remove", columns: [headers.at(-1)] },
    { id: "6", type: "Reorder", columns: ["Date", "First", "Last", "Status"] },
  ];
  const sheet = { headers, rows, records };
  const recipe = { version: 1, steps, sourceHeaders: headers };
  const warmup = run(sheet, recipe);
  if (warmup.error || warmup.rows.length !== height * 0.9)
    throw Error(warmup.error ?? "Unexpected benchmark output");
  const samples = Array.from({ length: 5 }, () => {
    const start = performance.now();
    run(sheet, recipe);
    return performance.now() - start;
  }).sort((a, b) => a - b);
  console.log(
    `${name} · ${height} rows × ${width} columns · ${steps.map((step) => step.type).join(", ")}`,
  );
  console.log(
    `Median ${samples[2].toFixed(1)} ms · range ${samples[0].toFixed(1)}–${samples.at(-1).toFixed(1)} ms (5 runs)`,
  );
}
