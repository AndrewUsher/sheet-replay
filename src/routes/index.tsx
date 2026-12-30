import { Replay } from "../Replay";
import type { Recipe } from "../engine";
import { Library } from "../Library";
import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { FileUp, ShieldCheck, Sheet as Logo } from "lucide-react";
import sample from "../../docs/demo/monday-1.csv?raw";
import { readCSV, type Delimiter, type Sheet } from "../csv";
import { Editor } from "../Editor";

export const Route = createFileRoute("/")({ component: Home });
function Home() {
  function cancelReplay() {
    readVersion.current++;
    select(undefined);
    setError("");
  }
  function closeFile() {
    setFile(undefined);
    cancelReplay();
  }
  const [recipe, select] = useState<Recipe>();
  const [file, setFile] = useState<{ name: string; sheet: Sheet }>();
  const [error, setError] = useState("");
  const [delimiter, setDelimiter] = useState<Delimiter>(",");
  const input = useRef<HTMLInputElement>(null);
  const readVersion = useRef(0);
  async function open(f?: File, separator = delimiter) {
    if (!f) return;
    const version = ++readVersion.current;
    setError("");
    try {
      const sheet = await readCSV(f, separator);
      if (version === readVersion.current) setFile({ name: f.name, sheet });
    } catch (e) {
      if (version === readVersion.current) setError(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <main>
      <header>
        <strong>
          <Logo size={26} /> SheetReplay
        </strong>
        <small>
          <ShieldCheck size={17} /> Files stay in this browser
        </small>
      </header>
      {file ? (
        <>
          <h1>{file.name}</h1>
          {recipe ? (
            <Replay
              closeFile={closeFile}
              name={file.name}
              sheet={file.sheet}
              recipe={recipe}
              retry={() => setFile(undefined)}
            />
          ) : (
            <Editor closeFile={closeFile} name={file.name} sheet={file.sheet} replay={select} />
          )}
        </>
      ) : (
        <div className="home">
          <h1>
            Clean a CSV once.
            <br />
            Replay it every week.
          </h1>
          {recipe && (
            <div className="bar">
              <strong>Replay · {recipe.name}</strong>
              <button type="button" onClick={cancelReplay}>
                Cancel replay
              </button>
            </div>
          )}
          <section
            className="drop"
            aria-label="Open CSV"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const files = e.dataTransfer.files;
              if (files.length > 1) {
                readVersion.current++;
                setError("Drop one CSV at a time, or use Choose CSV.");
                return;
              }
              open(files[0]);
            }}
          >
            <FileUp size={36} />
            <h2>Drop a CSV here</h2>
            <p>One UTF-8 file with column headers</p>
            <label>
              Delimiter
              <select value={delimiter} onChange={(e) => setDelimiter(e.target.value as Delimiter)}>
                <option value=",">Comma</option>
                <option value=";">Semicolon</option>
                <option value={"\t"}>Tab</option>
              </select>
            </label>
            <input
              hidden
              ref={input}
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                open(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <button type="button" className="primary" onClick={() => input.current?.click()}>
              Choose CSV
            </button>
            <button type="button" onClick={() => open(new File([sample], "monday-1.csv"), ",")}>
              Try sample
            </button>
            {error && <p role="alert">{error}</p>}
          </section>
          {!recipe && (
            <Library
              replay={(r) => {
                select(r);
                input.current?.click();
              }}
            />
          )}
        </div>
      )}
    </main>
  );
}
