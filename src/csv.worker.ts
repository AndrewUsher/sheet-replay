import { readCSV, type Delimiter, type Sheet } from "./csv";

export type CSVResponse = { sheet: Sheet } | { error: string };

self.onmessage = async ({ data }: MessageEvent<{ file: File; delimiter: Delimiter }>) => {
  try {
    self.postMessage({ sheet: await readCSV(data.file, data.delimiter) } satisfies CSVResponse);
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : String(error),
    } satisfies CSVResponse);
  }
};
