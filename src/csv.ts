import Papa from "papaparse";
export type Sheet = { headers: string[]; rows: string[][]; records: number[] };
export function parseCSV(text: string): Sheet {
  const result = Papa.parse<string[]>(text, {
    delimiter: ",",
    skipEmptyLines: true,
  });
  const [first = [], ...rows] = result.data;
  const headers = first.map((name) => name.trim());
  if (result.errors.length) {
    const problem = result.errors[0];
    throw Error("CSV record " + ((problem.row ?? 0) + 1) + ": " + problem.message);
  }
  if (!headers.length || headers.some((h) => !h))
    throw Error("Record 1 needs a name for every column");
  if (new Set(headers).size !== headers.length) throw Error("Duplicate column name in record 1");
  rows.forEach((row, i) => {
    if (row.length !== headers.length) throw Error("Wrong number of fields in record " + (i + 2));
  });
  return { headers, rows, records: rows.map((_, i) => i + 2) };
}
