import { useEffect, useState, type FormEvent } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  sortAttributes,
  type AttributeType,
  type StoreCategory,
} from "@/lib/catalog";
import {
  adminDeleteAttribute,
  adminDeleteCategory,
  adminSaveAttribute,
  adminSaveCategory,
} from "@/functions/admin.functions";

interface AdminCategoriesProps {
  categories: StoreCategory[];
  categoriesReady: boolean;
  onRefresh: () => Promise<void>;
}

const FIELD_TYPES: Array<{ id: AttributeType; label: string }> = [
  { id: "text", label: "Short text" },
  { id: "textarea", label: "Long text" },
  { id: "number", label: "Number" },
  { id: "select", label: "Choice" },
];

export function AdminCategories({ categories, categoriesReady, onRefresh }: AdminCategoriesProps) {
  const [selectedId, setSelectedId] = useState(categories[0]?.id ?? "");
  const selected = categories.find((category) => category.id === selectedId) ?? categories[0];
  const [name, setName] = useState("");
  const [departmentName, setDepartmentName] = useState("");
  const [variantLabel, setVariantLabel] = useState("Option");
  const [presets, setPresets] = useState("");
  const [saving, setSaving] = useState(false);
  const [fieldLabel, setFieldLabel] = useState("");
  const [fieldType, setFieldType] = useState<AttributeType>("select");
  const [fieldOptions, setFieldOptions] = useState("");
  const [fieldFilterable, setFieldFilterable] = useState(true);
  const [fieldRequired, setFieldRequired] = useState(false);

  useEffect(() => {
    if (!selected) return;
    setDepartmentName(selected.name);
    setVariantLabel(selected.variant_label);
    setPresets(selected.variant_presets.join(", "));
  }, [selected?.id]);

  async function createDepartment(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const created = await adminSaveCategory({
        data: {
          name,
          variantLabel,
          variantPresets: presets.split(",").map((item) => item.trim()).filter(Boolean),
        },
      });
      setName("");
      setPresets("");
      await onRefresh();
      setSelectedId(created.id);
      toast.success("Department added.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add the department.");
    } finally {
      setSaving(false);
    }
  }

  async function saveSelected(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      await adminSaveCategory({
        data: {
          id: selected.id,
          name: departmentName,
          variantLabel,
          variantPresets: presets.split(",").map((item) => item.trim()).filter(Boolean),
        },
      });
      await onRefresh();
      toast.success("Department saved.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the department.");
    } finally {
      setSaving(false);
    }
  }

  async function removeDepartment() {
    if (!selected) return;
    if (!window.confirm(`Delete ${selected.name}? Its fields will be removed.`)) return;
    setSaving(true);
    try {
      await adminDeleteCategory({ data: { categoryId: selected.id } });
      setSelectedId("");
      await onRefresh();
      toast.success("Department deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete the department.");
    } finally {
      setSaving(false);
    }
  }

  async function addField(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      await adminSaveAttribute({
        data: {
          categoryId: selected.id,
          label: fieldLabel,
          type: fieldType,
          options: fieldOptions.split(",").map((item) => item.trim()).filter(Boolean),
          isFilterable: fieldFilterable,
          isRequired: fieldRequired,
        },
      });
      setFieldLabel("");
      setFieldOptions("");
      await onRefresh();
      toast.success("Field added.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add the field.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleField(id: string, patch: { isFilterable?: boolean; isRequired?: boolean }) {
    const field = selected?.category_attributes.find((item) => item.id === id);
    if (!field || !selected) return;
    try {
      await adminSaveAttribute({
        data: {
          id: field.id,
          categoryId: selected.id,
          label: field.label,
          type: field.type,
          options: field.options ?? [],
          isFilterable: patch.isFilterable ?? field.is_filterable,
          isRequired: patch.isRequired ?? field.is_required,
        },
      });
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update the field.");
    }
  }

  async function removeField(attributeId: string) {
    try {
      await adminDeleteAttribute({ data: { attributeId } });
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not remove the field.");
    }
  }

  if (!categoriesReady) {
    return (
      <p className="rounded-md border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
        Departments are not in the database yet. Run supabase/dynamic_categories.sql in the Supabase SQL Editor, then refresh.
      </p>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
      <div className="space-y-2">
        {categories.map((category) => (
          <button
            key={category.id}
            type="button"
            onClick={() => {
              setSelectedId(category.id);
              setVariantLabel(category.variant_label);
              setPresets(category.variant_presets.join(", "));
            }}
            className={`block w-full rounded-md px-3 py-2 text-left text-sm ${
              selected?.id === category.id ? "bg-primary text-primary-foreground" : "bg-card hover:bg-surface"
            }`}
          >
            {category.name}
          </button>
        ))}
        <form onSubmit={createDepartment} className="space-y-2 border-t border-border pt-4">
          <Label htmlFor="new-dept">New department</Label>
          <Input id="new-dept" value={name} onChange={(e) => setName(e.target.value)} placeholder="Sunglasses" required />
          <Button type="submit" disabled={saving} className="w-full rounded-full text-xs tracking-[0.12em] uppercase">
            <Plus className="mr-1 h-3.5 w-3.5" />
            Add
          </Button>
        </form>
      </div>

      {selected ? (
        <div className="space-y-6">
          <form onSubmit={saveSelected} className="grid gap-4 rounded-md border border-border bg-card p-5 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="dept-name">Department name</Label>
              <Input id="dept-name" value={departmentName} onChange={(e) => setDepartmentName(e.target.value)} required />
              <p className="text-sm text-muted-foreground">
                Fields left blank on a product stay hidden. Versions are how a customer chooses a price.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="variant-label">Version name</Label>
              <Input
                id="variant-label"
                value={variantLabel}
                onChange={(e) => setVariantLabel(e.target.value)}
                placeholder="Size"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="variant-presets">Default versions</Label>
              <Input
                id="variant-presets"
                value={presets}
                onChange={(e) => setPresets(e.target.value)}
                placeholder="50ml, 100ml"
              />
            </div>
            <div className="flex items-center gap-2 sm:col-span-2">
              <Button type="submit" disabled={saving} className="rounded-full text-xs tracking-[0.12em] uppercase">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save department"}
              </Button>
              <Button type="button" variant="outline" onClick={() => void removeDepartment()} className="rounded-full">
                Delete
              </Button>
            </div>
          </form>

          <div className="space-y-3">
            {sortAttributes(selected.category_attributes).map((field) => (
              <div key={field.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card px-4 py-3">
                <div>
                  <p className="text-sm text-foreground">{field.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {field.type}
                    {field.options?.length ? ` · ${field.options.join(", ")}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <label className="flex items-center gap-2">
                    <Switch
                      checked={field.is_filterable}
                      onCheckedChange={(checked) => void toggleField(field.id, { isFilterable: checked })}
                    />
                    Filter
                  </label>
                  <label className="flex items-center gap-2">
                    <Switch
                      checked={field.is_required}
                      onCheckedChange={(checked) => void toggleField(field.id, { isRequired: checked })}
                    />
                    Required
                  </label>
                  <button type="button" onClick={() => void removeField(field.id)} aria-label={`Remove ${field.label}`}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={addField} className="grid gap-3 rounded-md border border-border bg-card p-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="field-label">New field</Label>
              <Input id="field-label" value={fieldLabel} onChange={(e) => setFieldLabel(e.target.value)} placeholder="Strap material" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="field-type">Type</Label>
              <select
                id="field-type"
                value={fieldType}
                onChange={(e) => setFieldType(e.target.value as AttributeType)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {FIELD_TYPES.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.label}
                  </option>
                ))}
              </select>
            </div>
            {fieldType === "select" && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="field-options">Choices, separated by commas</Label>
                <Input
                  id="field-options"
                  value={fieldOptions}
                  onChange={(e) => setFieldOptions(e.target.value)}
                  placeholder="Leather, Steel, Mesh"
                  required
                />
              </div>
            )}
            <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={fieldFilterable} onCheckedChange={setFieldFilterable} />
                Show as a storefront filter
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={fieldRequired} onCheckedChange={setFieldRequired} />
                Required
              </label>
              <Button type="submit" disabled={saving} className="rounded-full text-xs tracking-[0.12em] uppercase">
                Add field
              </Button>
            </div>
          </form>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Add a department to define its fields.</p>
      )}
    </div>
  );
}
