import { z } from "zod";
import type { Recipe } from "./engine";

const label = z.string().trim().min(1);
const single = { id: label, column: label };
export const savedRecipe: z.ZodType<Recipe> = z.object({
  id: label,
  name: label,
  sourceHeaders: z.array(label).optional(),
  excludeNewColumns: z.boolean().optional(),
  updated: z.number().int(),
  version: z.literal(1),
  steps: z
    .array(
      z.discriminatedUnion("type", [
        z.object({ ...single, type: z.literal("Rename"), to: label }),
        z.object({
          ...single,
          type: z.literal("Split"),
          delimiter: z.string().min(1),
          literalDelimiter: z.literal(true).optional(),
          left: label,
          right: label,
        }),
        z.object({
          ...single,
          type: z.literal("Date"),
          format: z.enum(["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"]),
        }),
        z.object({ ...single, type: z.literal("Exclude"), value: z.string() }),
        z.object({
          id: label,
          type: z.enum(["Trim", "Remove", "Reorder"]),
          columns: z.array(label).min(1),
        }),
      ]),
    )
    .min(1)
    .refine((steps) => new Set(steps.map((s) => s.id)).size === steps.length),
});
export function readRecipes(values: unknown[]) {
  const valid: Recipe[] = [],
    invalid: { id: IDBValidKey; name: string }[] = [];
  for (const value of values) {
    const parsed = savedRecipe.safeParse(value);
    if (parsed.success) valid.push(parsed.data);
    else {
      // The store key path requires an id, even for records written by newer versions.
      const record = value as { id: IDBValidKey; name?: unknown };
      invalid.push({
        id: record.id,
        name: typeof record.name === "string" ? record.name : "Unnamed recipe",
      });
    }
  }
  return { valid, invalid };
}
