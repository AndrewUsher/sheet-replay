import { standalone } from "./standalone";
import { defineConfig } from "vitest/config";
export default defineConfig({ plugins: [standalone], test: { include: ["src/**/*.test.ts"] } });
