import Papa from "papaparse";
import type { Result } from "./engine";
export function download(text: string, name: string, type: string) {
  const link = document.createElement("a");
  const url = URL.createObjectURL(new Blob([text], { type }));
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function Download({ result, name }: { result: Result; name: string }) {
  if (result.error) return null;
  function exportCSV() {
    const text = Papa.unparse([result.headers, ...result.rows]);
    download(text, name.replace(/\.csv$/i, "") + "-cleaned.csv", "text/csv;charset=utf-8");
  }
  return (
    <button type="button" className="primary" onClick={exportCSV}>
      {!result.rows.length
        ? "Download headers only"
        : result.warnings.length
          ? "Download with warnings"
          : "Download CSV"}
    </button>
  );
}
