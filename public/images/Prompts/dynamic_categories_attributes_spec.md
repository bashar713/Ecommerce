# Dynamic Categories & Product Attributes Specification

## 1. Overview & Architecture

Replace hardcoded perfume-only fields with a **Category-Defined Schema + JSONB Attributes** architecture:

* **Departments (`categories`):** Top-level store sections (`Perfume`, `Bakhoor`, `Watches`, `Gifts`, plus any future departments added by the store owner).

* **Department Fields (`category_attributes`):** Dynamic, optional fields tied to each department.

* **Product Specs (`products.attributes` JSONB):** Stores the filled values per product (e.g., `{"for_audience": "Unisex", "scent_family": "Woody"}`).

* **Buyable Variants (`product_variants`):** Handles purchasable versions with separate prices and stock counts, labeled per department via `categories.variant_label`.

## 2. Categories Table Seed (`categories`)

| Category Name (`name`) | Slug (`slug`) | Variant Label (`variant_label`) | Default Variant Presets | 
| ----- | ----- | ----- | ----- | 
| **Perfume** | `perfume` | `Size` | `50ml`, `100ml` | 
| **Bakhoor** | `bakhoor` | `Weight / Pack` | `50g Jar`, `100g Box` | 
| **Watches** | `watches` | `Version / Color` | `Men`, `Women` *(or single default)* | 
| **Gifts** | `gifts` | `Option` | `Standard Box` *(hidden on UI if only 1)* | 

## 3. Department Fields Seed (`category_attributes`)

| Category | Attribute Key (`key`) | Display Label (`label`) | Input Type (`type`) | Allowed Choices (`options` JSON) | Filterable (`is_filterable`) | Required (`is_required`) | 
| ----- | ----- | ----- | ----- | ----- | ----- | ----- | 
| **Perfume** | `for_audience` | `For` | `select` | `["Men", "Women", "Unisex"]` | `true` | `false` | 
| **Perfume** | `scent_family` | `Scent Family` | `select` | `["Woody", "Oud", "Floral", "Fresh & Citrus", "Sweet & Vanilla", "Oriental / Spicy"]` | `true` | `false` | 
| **Perfume** | `concentration` | `Concentration` | `select` | `["Extrait de Parfum", "Eau de Parfum", "Eau de Toilette", "Perfume Oil"]` | `true` | `false` | 
| **Perfume** | `top_notes` | `Top Notes` | `text` | `null` | `false` | `false` | 
| **Perfume** | `heart_notes` | `Heart Notes` | `text` | `null` | `false` | `false` | 
| **Perfume** | `base_notes` | `Base Notes` | `text` | `null` | `false` | `false` | 
| **Bakhoor** | `bakhoor_form` | `Form` | `select` | `["Oud Wood Chips", "Ma'amoul", "Powder", "Incense Sticks", "Bakhoor Set"]` | `true` | `false` | 
| **Bakhoor** | `scent_profile` | `Scent Profile` | `select` | `["Cambodi / Hindi Oud", "Rose & Musk", "Sandalwood", "Amber & Saffron", "Sweet & Vanilla", "Floral"]` | `true` | `false` | 
| **Bakhoor** | `origin_grade` | `Origin / Grade` | `text` | `null` | `false` | `false` | 
| **Bakhoor** | `key_notes` | `Key Notes` | `text` | `null` | `false` | `false` | 
| **Watches** | `for_audience` | `For` | `select` | `["Men", "Women", "Unisex", "Couple Set"]` | `true` | `false` | 
| **Watches** | `strap_material` | `Strap Material` | `select` | `["Leather", "Stainless Steel", "Mesh", "Silicone", "Ceramic"]` | `true` | `false` | 
| **Watches** | `movement` | `Movement` | `select` | `["Quartz", "Automatic", "Digital / Smart"]` | `true` | `false` | 
| **Watches** | `case_color` | `Case Color` | `select` | `["Silver", "Gold", "Rose Gold", "Black", "Two-Tone"]` | `true` | `false` | 
| **Watches** | `specs` | `Case Size & Water Resistance` | `text` | `null` | `false` | `false` | 
| **Gifts** | `occasion` | `Occasion` | `select` | `["Mother's Day", "Wedding / Engagement", "Birthday", "Eid / Holiday", "Anniversary", "Graduation", "General Gift"]` | `true` | `false` | 
| **Gifts** | `for_audience` | `For` | `select` | `["Women", "Men", "Mother", "Couple", "Unisex"]` | `true` | `false` | 
| **Gifts** | `gift_type` | `Gift Type` | `select` | `["Perfume Gift Set", "Bakhoor & Mabkhara Set", "Watch & Perfume Box", "Luxury Hamper"]` | `true` | `false` | 
| **Gifts** | `whats_inside` | `What's Inside` | `textarea` | `null` | `false` | `false` | 

## 4. Implementation Rules for the AI Developer

1. * Update the variants section header dynamically using `categories.variant_label` (e.g., *Sizes, Prices (₪) & Stock* for Perfume, *Versions, Prices (₪) & Stock* for Watches).

2. **Admin Category & Field Management:**

   * Allow the owner to add new departments, rename labels, add/edit custom fields (`text`, `textarea`, `number`, `select`), and toggle `is_filterable`.

3. **Storefront Product Page & Filters:**

   * **Hide Empty Fields:** Only render attributes on the product page that have non-empty values in `products.attributes`.

   * **Hide Single-Variant Selector:** If `product_variants.length === 1`, hide the variant selector pills and show the price + **Add to Cart** button directly.

   * **Dynamic Filters:** Render storefront filter controls from `category_attributes` where `is_filterable = true` for the active department. When filtering by `for_audience` (`Men`, `Women`, `Unisex`), match both `products.attributes->>'for_audience'` and `product_variants.label` so dual-gender watch variants appear properly.