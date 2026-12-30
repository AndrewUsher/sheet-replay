# Use an exported Recipe

Open **Export recipe** on a saved Recipe and choose **Download JavaScript**. The file is a dependency-free ES module. It embeds the Recipe, including original headers, output names and literal filter values. Review those values before sharing it.

## Example

Save the seven-step walkthrough as **Supplier orders**. Put its downloaded module beside a script containing the following example. Run the script as an ES module.

```js
import replay from "./Supplier orders.mjs";

const headers = [
  "Status",
  "Agent",
  "Order Date",
  "Customer Name",
  "Notes",
  "Order ID",
  "Internal ID",
];
const rows = [
  ["Open", "CD", "21/04/2026", " Mary van Buren ", "Regular", "0010", "I4"],
  ["Open", "AB", "TBC", "Ali Khan", "", "0011", "I5"],
  ["Cancelled", "AB", "TBC", "Jo Park", "Duplicate", "0012", "I6"],
  ["Open", "CD", "04/05/2026", "Lin Chen", "", "0013", "I7"],
];

const result = replay(headers, rows);
if (result.error) throw new Error(result.error);
console.table(result.warnings);
console.table([result.headers, ...result.rows]);
```

Expect three output rows. Mary’s surname is `van Buren`. Ali’s date stays `TBC` and produces one Warning. Jo’s cancelled order is excluded before date conversion.

## Contract

- Pass trimmed, unique, nonempty header strings and arrays of equal-width string values. Keep IDs as strings. The caller handles CSV parsing and serialization. The module validates its inputs before running. For example, duplicate headers produce a duplicate-column error, a short row produces a field-count error, and a numeric cell produces a string-value error. Each row diagnostic identifies its record number.
- Check `error` first. A Blocking error prevents export. When present, `broken` is the zero-based index of the failed Step.
- On success, `headers` and `rows` hold the output. `records` tracks original record numbers, counting the header as 1. `counts` lists affected rows in Step order. `extra` lists new headers.
- Review `warnings` for retained values. Each contains the original record number, column, value, reason and one-based Step number. An empty result may still have headers.
