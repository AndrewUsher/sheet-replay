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
  function exportCSV(escapeFormulae: boolean) {
    const text = Papa.unparse([result.headers, ...result.rows], { escapeFormulae });
    download(text, name.replace(/\.csv$/i, "") + "-cleaned.csv", "text/csv;charset=utf-8");
  }
  return (
    <div>
      <button type="button" className="primary" onClick={() => exportCSV(false)}>
        {!result.rows.length
          ? "Download headers only"
          : result.warnings.length
            ? "Download with warnings"
            : "Download CSV"}
      </button>
      <details>
        <summary>CSV download options</summary>
        <p>
          The main download preserves exact cell values. Spreadsheet-safe CSV prefixes formula-like
          values with an apostrophe so spreadsheet apps can treat them as text.
        </p>
        <button type="button" onClick={() => exportCSV(true)}>
          {!result.rows.length
            ? "Download spreadsheet-safe headers only"
            : result.warnings.length
              ? "Download spreadsheet-safe CSV with warnings"
              : "Download spreadsheet-safe CSV"}
        </button>
      </details>
    </div>
  );
}
