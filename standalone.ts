import { readFile } from "node:fs/promises";
import { transformWithOxc, type Plugin } from "vite";

// Compile the same pure engine once at build time. Never ship a compiler to the browser.
export const standalone: Plugin = {
  name: "recipe-engine-source",
  async load(id) {
    if (!id.endsWith("/engine.ts?standalone")) return;
    const file = id.split("?")[0];
    this.addWatchFile(file);
    const { code } = await transformWithOxc(await readFile(file, "utf8"), file, {
      lang: "ts",
      target: "es2022",
    });
    return "export default " + JSON.stringify(code);
  },
};
