# SheetReplay

Clean a supplier CSV once. Save the steps as a Recipe and replay them next week, even when the columns move.

## Run locally

Use Node.js 26 LTS and pnpm 12.31.0. No credentials, environment file or connected services are needed.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:3000](http://localhost:3000). Use one UTF-8 file with unique, nonempty column headers. Comma is the default delimiter. Choose Semicolon or Tab before opening a file that uses one of those separators. All fields are strings. Preview rows and warnings use logical CSV record numbers. Blank records are skipped but still count toward the number, and a line break inside a quoted cell stays in the same record. Files are processed in memory, so large inputs are limited by the browser’s available memory.

## Try both Mondays

1. Choose **Try sample** to open [Monday 1](docs/demo/monday-1.csv). Click the Cancelled cell and apply the exclusion.
2. Click Internal ID, choose Remove, select Agent and Notes too, and apply. Trim Customer Name, then split it on the first space using the default output labels.
3. Rename Order Date to Ordered on. Format it from DD/MM/YYYY. Choose **Save column order** and apply.
4. Save the seven steps as **Supplier orders**. Reload the page, choose **Replay** and open [Monday 2](docs/demo/monday-2.csv).
5. Inspect the warning for Ali Khan, compare Before and After and download the result. Expect [three orders](docs/demo/expected.csv), including Ali’s original TBC value.

A missing input or conflicting output blocks Replay. Choose another file or edit the steps and save a copy. Columns absent from the original file are retained and flagged by default. In the editor, choose **Exclude new columns on Replay** to save a recipe that omits those fields from the cleaned file. Replay lists the excluded columns and still shows them in Before.

## Share or restore a recipe

Choose **Export recipe** on a saved recipe. **Download JSON** creates a backup that another SheetReplay user can import. **Download JavaScript** creates a module for use in scripts. Both contain rule settings, including headers and literal filter values.

Under **Saved recipes**, choose **Import recipe**, select the JSON file, review the steps and choose **Save imported recipe**. When a name matches a saved recipe, **Keep both** suggests a numbered copy by default. Choose **Skip** to leave it out or **Replace** to overwrite the saved steps when you submit.

Choose **Export all recipes** for a single JSON backup of every readable recipe. Use **Import recipe** to open that backup, select the recipes you want, review the names and steps, then save the selection together. Use **Clear selection** to start with none checked or **Select all** to restore all checkboxes. When two or more selected recipes match saved names, use **Apply to all** to set one choice for those conflicts. You can still change individual choices before importing. Unchecked recipes keep their previous choices. If any entry fails validation or storage, nothing is imported. Damaged or incompatible library entries are excluded from export.

## What stays on this device

Closing the file or reloading clears the active workspace. Saved Recipes live in this browser profile’s IndexedDB for this site. They include source headers, settings and filter values. Review these before sharing an exported module. Clearing site data deletes Recipes. Downloaded files remain on disk.

## Verify changes

```sh
pnpm check
pnpm test
pnpm build
pnpm exec playwright install chromium firefox webkit --only-shell
pnpm e2e
```

The browser suite starts the production build on port 4174. The core workflow runs in Chromium, Firefox and WebKit. Run `pnpm e2e --project chromium` to use Chromium alone. Rebuild after changes. Use `pnpm test:watch` for Vitest and `pnpm format` for Oxfmt. The check command verifies formatting, Biome lint and TypeScript.

## Benchmark Replay

Run `node scripts/benchmark-replay.mjs` with Node.js 24 or newer. The script generates tall and wide sheets, warms up the engine, and times five runs of six mixed steps. Input generation and CSV parsing are outside the measurement.

Example baseline from v26.15.1 · darwin/arm64 · Apple M1 Pro:

| Input                     |   Median |          Range |
| ------------------------- | -------: | -------------: |
| 100,000 rows × 12 columns | 159.1 ms | 143.5–171.1 ms |
| 10,000 rows × 200 columns |  55.1 ms |   54.3–76.6 ms |

## Reference

- [Standalone JavaScript example](docs/javascript.md)
- [Product walkthrough and rule semantics](docs/product.md)
- [Glossary](GLOSSARY.md)
- [Local processing](docs/adr/0001-local-processing.md) and [column resolution](docs/adr/0002-replay-rules.md)
