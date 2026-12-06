export type AttributeType = "text" | "textarea" | "number" | "select";

export interface CategoryAttribute {
  id: string;
  category_id: string;
  key: string;
  label: string;
  type: AttributeType;
  options: string[] | null;
  is_filterable: boolean;
  is_required: boolean;
  sort_order: number;
}

export interface StoreCategory {
  id: string;
  name: string;
  slug: string;
  variant_label: string;
  variant_presets: string[];
  sort_order: number;
  category_attributes: CategoryAttribute[];
}

export function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "department";
}

export function attributeKey(label: string): string {
  const key = label
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return key || "field";
}

export function readAttributes(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, string> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (raw == null) continue;
    const text = String(raw).trim();
    if (text) out[key] = text;
  }
  return out;
}

export function readStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item).trim()).filter(Boolean);
}

interface RawField {
  id?: unknown;
  category_id?: unknown;
  key?: unknown;
  label?: unknown;
  type?: unknown;
  options?: unknown;
  is_filterable?: unknown;
  is_required?: unknown;
  sort_order?: unknown;
}

interface RawCategory {
  id?: unknown;
  name?: unknown;
  slug?: unknown;
  variant_label?: unknown;
  variant_presets?: unknown;
  sort_order?: unknown;
  category_attributes?: unknown;
}

export function normalizeCategories(rows: unknown): StoreCategory[] {
  if (!Array.isArray(rows)) return [];
  return rows
    .map((row) => {
      const category = row as RawCategory;
      const attributes = Array.isArray(category.category_attributes) ? category.category_attributes : [];
      return {
        id: String(category.id),
        name: String(category.name ?? ""),
        slug: String(category.slug ?? ""),
        variant_label: String(category.variant_label ?? "Option"),
        variant_presets: readStringList(category.variant_presets),
        sort_order: Number(category.sort_order ?? 0),
        category_attributes: attributes.map((item) => {
          const field = item as RawField;
          const type = String(field.type ?? "text");
          return {
            id: String(field.id),
            category_id: String(field.category_id),
            key: String(field.key),
            label: String(field.label ?? ""),
            type: (["text", "textarea", "number", "select"].includes(type) ? type : "text") as AttributeType,
            options: readStringList(field.options),
            is_filterable: Boolean(field.is_filterable),
            is_required: Boolean(field.is_required),
            sort_order: Number(field.sort_order ?? 0),
          };
        }),
      } satisfies StoreCategory;
    })
    .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
}

export function sortAttributes(attributes: CategoryAttribute[]): CategoryAttribute[] {
  return [...attributes].sort((a, b) => a.sort_order - b.sort_order || a.label.localeCompare(b.label));
}

export function filledAttributes(
  attributes: CategoryAttribute[],
  values: Record<string, string>,
): Array<{ label: string; value: string }> {
  return sortAttributes(attributes).flatMap((field) => {
    const value = values[field.key]?.trim();
    return value ? [{ label: field.label, value }] : [];
  });
}

export function productMatchesAttributeFilter(
  values: Record<string, string>,
  variantLabels: string[],
  key: string,
  selected: string,
): boolean {
  if (values[key] === selected) return true;
  if (key === "for_audience" && variantLabels.some((label) => label === selected)) return true;
  return false;
}
