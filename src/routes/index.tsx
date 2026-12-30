import { Replay } from "../Replay";
import type { Recipe } from "../engine";
import { Library } from "../Library";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import FileUp from "lucide-react/icons/file-up";
import Logo from "lucide-react/icons/sheet";
import ShieldCheck from "lucide-react/icons/shield-check";
import sample from "../../docs/demo/monday-1.csv?raw";
import type { Delimiter, Sheet } from "../csv";
import { openCSV } from "../openCSV";
import { Editor } from "../Editor";

export const Route = createFileRoute("/")({ component: Home });
function Home() {
  function cancelReplay() {
    cancelRead();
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
  const read = useRef<AbortController>(undefined);
  const [pending, setPending] = useState("");
  useEffect(() => () => read.current?.abort(), []);
  function cancelRead() {
    read.current?.abort();
    setPending("");
  }
  async function open(f?: File, separator = delimiter) {
    if (!f) return;
    read.current?.abort();
    const controller = new AbortController();
    read.current = controller;
    setPending(f.name);
    setError("");
    try {
      const sheet = await openCSV(f, separator, controller.signal);
      if (!controller.signal.aborted) {
        setDelimiter(",");
        setFile({ name: f.name, sheet });
      }
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (read.current === controller) setPending("");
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
                cancelRead();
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
            {pending && (
              <div>
                <output>Reading {pending}…</output>
                <button type="button" onClick={cancelRead}>
                  Cancel file read
                </button>
              </div>
            )}
            {error && <p role="alert">{error}</p>}
          </section>
          {!recipe && (
            <Library
              replay={(r) => {
                cancelRead();
                setError("");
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
