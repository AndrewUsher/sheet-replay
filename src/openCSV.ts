import type { Delimiter, Sheet } from "./csv";
import type { CSVResponse } from "./csv.worker";
import CSVWorker from "./csv.worker?worker&inline";

export function openCSV(file: File, delimiter: Delimiter, signal: AbortSignal) {
  return new Promise<Sheet>((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new CSVWorker();
    function cleanup() {
      worker.terminate();
      signal.removeEventListener("abort", abort);
    }
    function abort() {
      cleanup();
      reject(signal.reason);
    }
    signal.addEventListener("abort", abort, { once: true });
    worker.onmessage = ({ data }: MessageEvent<CSVResponse>) => {
      cleanup();
      if ("error" in data) reject(Error(data.error));
      else resolve(data.sheet);
    };
    worker.onerror = () => {
      cleanup();
      reject(Error("Could not read this CSV. Try opening it again."));
    };
    try {
      worker.postMessage({ file, delimiter });
    } catch (error) {
      cleanup();
      reject(error);
    }
  });
}
