import type { Sheet } from "./csv.ts";
export type Step = { id: string } & (
  | { type: "Rename"; column: string; to: string }
  | { type: "Remove" | "Trim" | "Reorder"; columns: string[] }
  | {
      type: "Split";
      column: string;
      delimiter: string;
      literalDelimiter?: true;
      left: string;
      right: string;
    }
  | { type: "Exclude"; column: string; value: string }
  | { type: "Date"; column: string; format: "DD/MM/YYYY" | "MM/DD/YYYY" | "YYYY-MM-DD" }
);
export function splitsOnWhitespace(step: Extract<Step, { type: "Split" }>) {
  return step.delimiter === " " && !step.literalDelimiter;
}

export type Recipe = {
  sourceHeaders?: string[];
  excludeNewColumns?: boolean;
  id: string;
  name: string;
  updated: number;
  version: 1;
  steps: Step[];
};
export type Warning = {
  record: number;
  column: string;
  value: string;
  reason: string;
  step: number;
};
export type Result = Sheet & {
  warnings: Warning[];
  counts: number[];
  extra: string[];
  error?: string;
  broken?: number;
};
export function runRows(
  headers: unknown,
  rows: unknown,
  recipe: Pick<Recipe, "version" | "steps" | "sourceHeaders" | "excludeNewColumns">,
): Result {
  function invalid(error: string): Result {
    return { headers: [], rows: [], records: [], warnings: [], counts: [], extra: [], error };
  }

  if (!Array.isArray(headers) || !headers.length)
    return invalid("Provide at least one column header.");
  const names = new Set<string>();
  for (const header of headers) {
    if (typeof header !== "string" || !header.trim() || header.trim() !== header)
      return invalid("Headers must be nonempty, trimmed strings.");
    if (names.has(header)) return invalid("Duplicate column " + header);
    names.add(header);
  }
  if (!Array.isArray(rows)) return invalid("Provide an array of rows.");
  for (const [index, row] of rows.entries()) {
    if (!Array.isArray(row) || row.length !== headers.length)
      return invalid("Wrong number of fields in record " + (index + 2));
    for (const value of row) {
      if (typeof value !== "string")
        return invalid("Expected string values in record " + (index + 2));
    }
  }
  return run({ headers, rows, records: rows.map((_, index) => index + 2) }, recipe);
}

export function run(
  input: Sheet,
  recipe: Pick<Recipe, "version" | "steps" | "sourceHeaders" | "excludeNewColumns">,
): Result {
  const result: Result = {
    headers: input.headers.slice(),
    rows: input.rows.map((r) => r.slice()),
    records: input.records.slice(),
    counts: [],
    warnings: [],
    extra: [],
  };
  if (recipe.version !== 1) return { ...result, error: "Unsupported Recipe version" };
  const inputs = new Set(recipe.sourceHeaders ?? required(recipe.steps));
  result.extra = input.headers.filter((h) => !inputs.has(h));
  if (recipe.excludeNewColumns && result.extra.length) {
    const keep = result.headers.flatMap((header, index) => (inputs.has(header) ? [index] : []));
    if (!keep.length) return { ...result, error: "No recognized incoming columns" };
    result.headers = keep.map((index) => input.headers[index]);
    result.rows = input.rows.map((row) => keep.map((index) => row[index]));
  }
  const { error, broken, stages } = plan(result.headers, recipe.steps);
  if (error) return { ...result, error, broken };
  for (const { step: s, before, after } of stages) {
    let count = 0;
    const indices = after.map((name) => before.indexOf(name));
    const rows: string[][] = [],
      records: number[] = [];
    result.rows.forEach((row, i) => {
      const record = result.records[i];
      let next = row;
      switch (s.type) {
        case "Date": {
          const j = before.indexOf(s.column),
            value = row[j];
          if (!value) break;
          const iso = s.format === "YYYY-MM-DD";
          const match = iso
            ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
            : /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
          if (match) {
            const [, a, b, c] = match;
            const date = iso
              ? value
              : [c, ...(s.format === "DD/MM/YYYY" ? [b, a] : [a, b])].join("-");
            const parsed = new Date(date + "T00:00:00Z");
            if (Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date) {
              next = row.slice();
              next[j] = date;
              count++;
              break;
            }
          }
          result.warnings.push({
            record,
            column: s.column,
            value,
            reason: "Expected " + s.format,
            step: result.counts.length + 1,
          });
          break;
        }
        case "Split": {
          const j = before.indexOf(s.column);
          const value = row[j];
          const whitespace = splitsOnWhitespace(s);
          const text = whitespace ? value.trim() : value;
          const match = whitespace ? /\s+/.exec(text) : null;
          const at = whitespace ? (match?.index ?? -1) : text.indexOf(s.delimiter);
          const end = at + (match?.[0].length ?? s.delimiter.length);
          const valid = at > 0 && end < text.length;
          if (valid) count++;
          else if (value)
            result.warnings.push({
              record,
              column: s.column,
              value,
              reason: "Expected two parts",
              step: result.counts.length + 1,
            });
          next = [
            ...row.slice(0, j),
            valid ? text.slice(0, at) : value,
            valid ? text.slice(end) : "",
            ...row.slice(j + 1),
          ];
          break;
        }
        case "Trim":
          next = row.map((v, j) => (s.columns.includes(before[j]) ? v.trim() : v));
          if (next.some((v, j) => v !== row[j])) count++;
          break;
        case "Exclude":
          if (row[before.indexOf(s.column)] === s.value) {
            count++;
            return;
          }
          break;
        case "Reorder":
        case "Remove":
          next = indices.map((j) => row[j]);
          count++;
          break;
        case "Rename":
          count++;
          break;
      }
      rows.push(next);
      records.push(record);
    });
    result.rows = rows;
    result.records = records;
    result.headers = after;
    result.counts.push(count);
  }
  return result;
}

export function required(steps: Step[]) {
  const generated = new Set<string>(),
    inputs = new Set<string>();
  for (const s of steps) {
    for (const name of "columns" in s ? s.columns : [s.column])
      if (!generated.has(name)) inputs.add(name);
    if (s.type === "Rename") generated.add(s.to);
    if (s.type === "Split") {
      generated.add(s.left);
      generated.add(s.right);
    }
  }
  return [...inputs];
}

export function plan(source: string[], steps: Step[]) {
  let headers = source.slice();
  const stages: { step: Step; before: string[]; after: string[] }[] = [];
  for (const [i, s] of steps.entries()) {
    const names = "columns" in s ? s.columns : [s.column];
    const fail = (message: string) => ({
      stages,
      error: "Step " + (i + 1) + " (" + s.type + "): " + message,
      broken: i,
    });
    if (!names.length || new Set(names).size !== names.length)
      return fail("Select distinct columns");
    for (const name of names) if (!headers.includes(name)) return fail("Missing column " + name);
    const before = headers;
    switch (s.type) {
      case "Remove":
        headers = before.filter((h) => !s.columns.includes(h));
        break;
      case "Rename":
        headers = before.map((h) => (h === s.column ? s.to : h));
        break;
      case "Split":
        if (!s.delimiter) return fail("Enter a delimiter");
        headers = before.flatMap((h) => (h === s.column ? [s.left, s.right] : [h]));
        break;
      case "Reorder":
        headers = [...s.columns, ...before.filter((h) => !s.columns.includes(h))];
        break;
      case "Trim":
      case "Exclude":
      case "Date":
        break;
      default:
        return fail("Unsupported rule");
    }
    if (!headers.length) return fail("Keep at least one column");
    for (const h of headers) {
      if (!h.trim() || h.trim() !== h) return fail("Enter a name without surrounding spaces");
      if (headers.indexOf(h) !== headers.lastIndexOf(h)) return fail("Duplicate column " + h);
    }
    stages.push({ step: s, before, after: headers });
  }
  return { stages, error: undefined, broken: undefined };
}
