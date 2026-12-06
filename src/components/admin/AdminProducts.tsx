import { useState, type ChangeEvent, type FormEvent } from "react";
import { Archive, Edit2, Loader2, Minus, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  CONCENTRATIONS,
  PRODUCT_CATEGORIES,
  SCENT_FAMILIES,
  formatMoney,
} from "@/lib/format";
import {
  adminArchiveProduct,
  adminQuickUpdateStock,
  adminSaveProduct,
  adminToggleProductActive,
  adminUploadProductImage,
  type AdminProductWithVariants,
  type ProductVariantInput,
} from "@/functions/admin.functions";

interface AdminProductsProps {
  products: AdminProductWithVariants[];
  currencySymbol: string;
  onRefresh: () => Promise<void>;
}

interface ProductFormState {
  id?: string;
  name: string;
  brand: string;
  category: string;
  scent_family: string;
  concentration: string;
  description: string;
  top_notes: string;
  heart_notes: string;
  base_notes: string;
  image_url: string;
  is_active: boolean;
  variants: ProductVariantInput[];
}

const EMPTY_FORM: ProductFormState = {
  name: "",
  brand: "Rasha Privé",
  category: "Unisex",
  scent_family: "Woody",
  concentration: "Eau de Parfum",
  description: "",
  top_notes: "",
  heart_notes: "",
  base_notes: "",
  image_url: "/images/santal-blanc.png",
  is_active: true,
  variants: [
    { size_label: "50ml", price: 240, stock_quantity: 10, sort_order: 1 },
    { size_label: "100ml", price: 380, stock_quantity: 5, sort_order: 2 },
  ],
};

export function AdminProducts({ products, currencySymbol, onRefresh }: AdminProductsProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  function openCreate() {
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEdit(product: AdminProductWithVariants) {
    setForm({
      id: product.id,
      name: product.name,
      brand: product.brand,
      category: product.category,
      scent_family: product.scent_family,
      concentration: product.concentration,
      description: product.description,
      top_notes: product.top_notes,
      heart_notes: product.heart_notes,
      base_notes: product.base_notes,
      image_url: product.image_url,
      is_active: product.is_active,
      variants: product.product_variants.map((v, idx) => ({
        id: v.id,
        size_label: v.size_label,
        price: Number(v.price),
        stock_quantity: v.stock_quantity,
        sort_order: idx + 1,
      })),
    });
    setModalOpen(true);
  }

  async function handleImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const reader = new FileReader();
      const base64Data = await new Promise<string>((resolve, reject) => {
        reader.onload = () => {
          const res = String(reader.result ?? "");
          resolve(res.includes(",") ? res.split(",")[1]! : res);
        };
        reader.onerror = () => reject(new Error("Could not read file."));
        reader.readAsDataURL(file);
      });
      const uploaded = await adminUploadProductImage({
        data: { fileName: file.name, contentType: file.type, base64Data },
      });
      setForm((prev) => ({ ...prev, image_url: uploaded.url }));
      toast.success("Image uploaded.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await adminSaveProduct({
        data: {
          ...(form.id ? { id: form.id } : {}),
          name: form.name,
          brand: form.brand,
          category: form.category,
          scent_family: form.scent_family,
          concentration: form.concentration,
          description: form.description,
          top_notes: form.top_notes,
          heart_notes: form.heart_notes,
          base_notes: form.base_notes,
          image_url: form.image_url,
          gallery_urls: [form.image_url],
          is_active: form.is_active,
          variants: form.variants,
        },
      });
      await onRefresh();
      setModalOpen(false);
      toast.success(form.id ? "Perfume updated." : "Perfume added to catalog.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save perfume.");
    } finally {
      setSaving(false);
    }
  }

  async function handleStockDelta(variantId: string, nextQty: number) {
    if (nextQty < 0) return;
    setBusyId(variantId);
    try {
      await adminQuickUpdateStock({ data: { variantId, stockQuantity: nextQty } });
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update stock.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleActive(productId: string, isActive: boolean) {
    setBusyId(productId);
    try {
      await adminToggleProductActive({ data: { productId, isActive } });
      await onRefresh();
      toast.success(isActive ? "Perfume is live in storefront." : "Perfume moved to Draft.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update visibility.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleArchive(product: AdminProductWithVariants) {
    if (!window.confirm(`Archive "${product.name}"? Past order history will stay intact.`)) return;
    setBusyId(product.id);
    try {
      await adminArchiveProduct({ data: { productId: product.id } });
      await onRefresh();
      toast.success(`${product.name} archived.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not archive perfume.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{products.length} fragrance(s) in catalog</p>
        <Button onClick={openCreate} className="rounded-full px-5 text-xs tracking-[0.14em] uppercase">
          <Plus className="mr-1.5 h-4 w-4" />
          Add Perfume
        </Button>
      </div>

      <div className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card">
        {products.map((product) => (
          <div
            key={product.id}
            className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
          >
            <div className="flex items-center gap-4">
              <img
                src={product.image_url}
                alt={product.name}
                className="h-16 w-12 shrink-0 rounded-sm bg-surface object-cover"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display text-xl text-foreground">{product.name}</p>
                  {!product.is_active && (
                    <span className="rounded-full border border-border bg-surface px-2 py-0.5 text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                      Draft
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {product.brand} · {product.category} · {product.concentration}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Quick stock adjusters per size */}
              <div className="flex flex-wrap gap-2">
                {product.product_variants.map((v) => (
                  <div
                    key={v.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 text-xs"
                  >
                    <span className="font-medium text-foreground">{v.size_label}</span>
                    <span className="text-muted-foreground">
                      {formatMoney(Number(v.price), currencySymbol)}
                    </span>
                    <button
                      type="button"
                      disabled={busyId === v.id || v.stock_quantity <= 0}
                      onClick={() => void handleStockDelta(v.id, v.stock_quantity - 1)}
                      aria-label={`Decrease ${v.size_label} stock`}
                      className="ml-1 flex h-5 w-5 items-center justify-center rounded-full hover:bg-surface disabled:opacity-40"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span
                      className={`min-w-5 text-center font-medium ${
                        v.stock_quantity <= 3 ? "text-destructive" : "text-foreground"
                      }`}
                    >
                      {v.stock_quantity}
                    </span>
                    <button
                      type="button"
                      disabled={busyId === v.id}
                      onClick={() => void handleStockDelta(v.id, v.stock_quantity + 1)}
                      aria-label={`Increase ${v.size_label} stock`}
                      className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-surface disabled:opacity-40"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <Switch
                  checked={product.is_active}
                  disabled={busyId === product.id}
                  onCheckedChange={(checked) => void handleToggleActive(product.id, checked)}
                  aria-label={`Toggle ${product.name} active`}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => openEdit(product)}
                  aria-label={`Edit ${product.name}`}
                >
                  <Edit2 className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={busyId === product.id}
                  onClick={() => void handleArchive(product)}
                  aria-label={`Archive ${product.name}`}
                >
                  <Archive className="h-4 w-4 text-muted-foreground" />
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add / Edit Perfume Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto bg-card">
          <DialogHeader>
            <DialogTitle className="font-display text-3xl font-normal">
              {form.id ? "Edit Perfume" : "Add New Perfume"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Manage fragrance metadata, studio image, and size variants.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-5 pt-2">
            {/* Image Upload */}
            <div className="flex items-center gap-4">
              <img
                src={form.image_url}
                alt="Preview"
                className="h-24 w-20 rounded-sm border border-border bg-surface object-cover"
              />
              <div className="space-y-2">
                <Label htmlFor="prod-img-upload">Product Photo</Label>
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="prod-img-upload"
                    className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-border bg-background px-4 text-xs font-medium hover:bg-surface"
                  >
                    {uploading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    <span>{uploading ? "Uploading..." : "Upload Image"}</span>
                  </label>
                  <input
                    id="prod-img-upload"
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prod-name">Perfume Name</Label>
                <Input
                  id="prod-name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-brand">Brand</Label>
                <Input
                  id="prod-brand"
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="prod-cat">Category</Label>
                <select
                  id="prod-cat"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  {PRODUCT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-fam">Scent Family</Label>
                <select
                  id="prod-fam"
                  value={form.scent_family}
                  onChange={(e) => setForm({ ...form, scent_family: e.target.value })}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  {SCENT_FAMILIES.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-conc">Concentration</Label>
                <select
                  id="prod-conc"
                  value={form.concentration}
                  onChange={(e) => setForm({ ...form, concentration: e.target.value })}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  {CONCENTRATIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-desc">Description</Label>
              <Textarea
                id="prod-desc"
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="prod-top">Top Notes</Label>
                <Input
                  id="prod-top"
                  placeholder="Bergamot, Saffron"
                  value={form.top_notes}
                  onChange={(e) => setForm({ ...form, top_notes: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-heart">Heart Notes</Label>
                <Input
                  id="prod-heart"
                  placeholder="Rose, Jasmine"
                  value={form.heart_notes}
                  onChange={(e) => setForm({ ...form, heart_notes: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-base">Base Notes</Label>
                <Input
                  id="prod-base"
                  placeholder="Oud, Vanilla"
                  value={form.base_notes}
                  onChange={(e) => setForm({ ...form, base_notes: e.target.value })}
                />
              </div>
            </div>

            {/* Size Variants */}
            <div className="space-y-3 border-t border-border pt-4">
              <div className="flex items-center justify-between">
                <Label>Sizes, Prices ({currencySymbol}) & Stock</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setForm({
                      ...form,
                      variants: [
                        ...form.variants,
                        {
                          size_label: "",
                          price: 0,
                          stock_quantity: 0,
                          sort_order: form.variants.length + 1,
                        },
                      ],
                    })
                  }
                  className="rounded-full text-xs"
                >
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Add Size
                </Button>
              </div>

              <div className="space-y-2">
                {form.variants.map((variant, idx) => (
                  <div key={idx} className="grid grid-cols-12 items-center gap-2">
                    <Input
                      placeholder="50ml"
                      value={variant.size_label}
                      onChange={(e) => {
                        const next = [...form.variants];
                        next[idx] = { ...variant, size_label: e.target.value };
                        setForm({ ...form, variants: next });
                      }}
                      required
                      className="col-span-4"
                    />
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Price"
                      value={variant.price}
                      onChange={(e) => {
                        const next = [...form.variants];
                        next[idx] = { ...variant, price: Number(e.target.value) };
                        setForm({ ...form, variants: next });
                      }}
                      required
                      className="col-span-4"
                    />
                    <Input
                      type="number"
                      min="0"
                      step="1"
                      placeholder="Stock"
                      value={variant.stock_quantity}
                      onChange={(e) => {
                        const next = [...form.variants];
                        next[idx] = { ...variant, stock_quantity: parseInt(e.target.value, 10) || 0 };
                        setForm({ ...form, variants: next });
                      }}
                      required
                      className="col-span-3"
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={form.variants.length <= 1}
                      onClick={() =>
                        setForm({
                          ...form,
                          variants: form.variants.filter((_, i) => i !== idx),
                        })
                      }
                      className="col-span-1"
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-border pt-4">
              <div className="flex items-center gap-2">
                <Switch
                  id="prod-active"
                  checked={form.is_active}
                  onCheckedChange={(checked) => setForm({ ...form, is_active: checked })}
                />
                <Label htmlFor="prod-active" className="text-sm font-normal">
                  Visible in Storefront (Active)
                </Label>
              </div>
              <Button
                type="submit"
                disabled={saving || uploading}
                className="rounded-full px-6 text-xs tracking-[0.14em] uppercase"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Perfume"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}