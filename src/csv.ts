import Papa from "papaparse";
export type Sheet = { headers: string[]; rows: string[][]; records: number[] };
export type Delimiter = "," | ";" | "\t";
export function parseCSV(text: string, delimiter: Delimiter = ","): Sheet {
  const result = Papa.parse<string[]>(text, {
    delimiter,
  });
  // Count logical records, including skipped blanks. Quoted line breaks stay in a field.
  const [header, ...data] = result.data
    .map((row, index) => ({ row, record: index + 1 }))
    .filter(({ row }) => row.length !== 1 || row[0] !== "");
  const first = header?.row ?? [];
  const headerRecord = header?.record ?? 1;
  const headers = first.map((name) => name.trim());
  if (result.errors.length) {
    const problem = result.errors[0];
    throw Error("CSV record " + ((problem.row ?? 0) + 1) + ": " + problem.message);
  }
  if (!headers.length || headers.some((h) => !h))
    throw Error("Record " + headerRecord + " needs a name for every column");
  if (new Set(headers).size !== headers.length)
    throw Error("Duplicate column name in record " + headerRecord);
  for (const { row, record } of data) {
    if (row.length !== headers.length) throw Error("Wrong number of fields in record " + record);
  }
  return { headers, rows: data.map(({ row }) => row), records: data.map(({ record }) => record) };
}

export async function readCSV(file: File, delimiter: Delimiter) {
  const bytes = await file.arrayBuffer();
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw Error("This file is not valid UTF-8. Save it as a UTF-8 CSV and try again.");
  }
  return parseCSV(text, delimiter);
}
