-- Departments, their fields, and per-product specs.
-- Safe to run more than once.

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name varchar(80) not null,
  slug varchar(80) not null unique,
  variant_label varchar(80) not null default 'Option',
  variant_presets jsonb not null default '[]'::jsonb,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.category_attributes (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete cascade,
  key text not null,
  label text not null,
  type text not null check (type in ('text', 'textarea', 'number', 'select')),
  options jsonb,
  is_filterable boolean not null default false,
  is_required boolean not null default false,
  sort_order int not null default 0,
  unique (category_id, key)
);

alter table public.products add column if not exists category_id uuid references public.categories(id);
alter table public.products add column if not exists attributes jsonb not null default '{}'::jsonb;

grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;
grant all on public.categories to service_role;

grant select on public.category_attributes to anon, authenticated;
grant insert, update, delete on public.category_attributes to authenticated;
grant all on public.category_attributes to service_role;

alter table public.categories enable row level security;
alter table public.category_attributes enable row level security;

drop policy if exists "Anyone can view categories" on public.categories;
create policy "Anyone can view categories"
  on public.categories for select to anon, authenticated using (true);

drop policy if exists "Admins manage categories" on public.categories;
create policy "Admins manage categories"
  on public.categories for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Anyone can view category attributes" on public.category_attributes;
create policy "Anyone can view category attributes"
  on public.category_attributes for select to anon, authenticated using (true);

drop policy if exists "Admins manage category attributes" on public.category_attributes;
create policy "Admins manage category attributes"
  on public.category_attributes for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

insert into public.categories (name, slug, variant_label, variant_presets, sort_order)
values
  ('Perfume', 'perfume', 'Size', '["50ml","100ml"]'::jsonb, 1),
  ('Bakhoor', 'bakhoor', 'Weight / Pack', '["50g Jar","100g Box"]'::jsonb, 2),
  ('Watches', 'watches', 'Version / Color', '["Men","Women"]'::jsonb, 3),
  ('Gifts', 'gifts', 'Option', '["Standard Box"]'::jsonb, 4)
on conflict (slug) do update
set name = excluded.name,
    variant_label = excluded.variant_label,
    variant_presets = excluded.variant_presets,
    sort_order = excluded.sort_order;

insert into public.category_attributes (category_id, key, label, type, options, is_filterable, is_required, sort_order)
select c.id, v.key, v.label, v.type, v.options, v.is_filterable, false, v.sort_order
from public.categories c
join (
  values
    ('perfume', 'for_audience', 'For', 'select', '["Men","Women","Unisex"]'::jsonb, true, 1),
    ('perfume', 'scent_family', 'Scent Family', 'select', '["Woody","Oud","Floral","Fresh & Citrus","Sweet & Vanilla","Oriental / Spicy"]'::jsonb, true, 2),
    ('perfume', 'concentration', 'Concentration', 'select', '["Extrait de Parfum","Eau de Parfum","Eau de Toilette","Perfume Oil"]'::jsonb, true, 3),
    ('perfume', 'top_notes', 'Top Notes', 'text', null, false, 4),
    ('perfume', 'heart_notes', 'Heart Notes', 'text', null, false, 5),
    ('perfume', 'base_notes', 'Base Notes', 'text', null, false, 6),
    ('bakhoor', 'bakhoor_form', 'Form', 'select', '["Oud Wood Chips","Ma''amoul","Powder","Incense Sticks","Bakhoor Set"]'::jsonb, true, 1),
    ('bakhoor', 'scent_profile', 'Scent Profile', 'select', '["Cambodi / Hindi Oud","Rose & Musk","Sandalwood","Amber & Saffron","Sweet & Vanilla","Floral"]'::jsonb, true, 2),
    ('bakhoor', 'origin_grade', 'Origin / Grade', 'text', null, false, 3),
    ('bakhoor', 'key_notes', 'Key Notes', 'text', null, false, 4),
    ('watches', 'for_audience', 'For', 'select', '["Men","Women","Unisex","Couple Set"]'::jsonb, true, 1),
    ('watches', 'strap_material', 'Strap Material', 'select', '["Leather","Stainless Steel","Mesh","Silicone","Ceramic"]'::jsonb, true, 2),
    ('watches', 'movement', 'Movement', 'select', '["Quartz","Automatic","Digital / Smart"]'::jsonb, true, 3),
    ('watches', 'case_color', 'Case Color', 'select', '["Silver","Gold","Rose Gold","Black","Two-Tone"]'::jsonb, true, 4),
    ('watches', 'specs', 'Case Size & Water Resistance', 'text', null, false, 5),
    ('gifts', 'occasion', 'Occasion', 'select', '["Mother''s Day","Wedding / Engagement","Birthday","Eid / Holiday","Anniversary","Graduation","General Gift"]'::jsonb, true, 1),
    ('gifts', 'for_audience', 'For', 'select', '["Women","Men","Mother","Couple","Unisex"]'::jsonb, true, 2),
    ('gifts', 'gift_type', 'Gift Type', 'select', '["Perfume Gift Set","Bakhoor & Mabkhara Set","Watch & Perfume Box","Luxury Hamper"]'::jsonb, true, 3),
    ('gifts', 'whats_inside', 'What''s Inside', 'textarea', null, false, 4)
) as v(slug, key, label, type, options, is_filterable, sort_order)
  on c.slug = v.slug
on conflict (category_id, key) do update
set label = excluded.label,
    type = excluded.type,
    options = excluded.options,
    is_filterable = excluded.is_filterable,
    sort_order = excluded.sort_order;

update public.products p
set
  category_id = case
    when p.category = 'Gift Sets' then (select id from public.categories where slug = 'gifts')
    else (select id from public.categories where slug = 'perfume')
  end,
  attributes = case
    when p.category = 'Gift Sets' then jsonb_build_object('occasion', 'General Gift', 'gift_type', 'Perfume Gift Set')
    else jsonb_strip_nulls(jsonb_build_object(
      'for_audience', case when p.category in ('Men', 'Women', 'Unisex') then p.category else null end,
      'scent_family', case p.scent_family
        when 'Fresh' then 'Fresh & Citrus'
        when 'Sweet' then 'Sweet & Vanilla'
        when 'Oriental' then 'Oriental / Spicy'
        when 'Woody' then 'Woody'
        when 'Floral' then 'Floral'
        else nullif(p.scent_family, '')
      end,
      'concentration', nullif(p.concentration, ''),
      'top_notes', nullif(p.top_notes, ''),
      'heart_notes', nullif(p.heart_notes, ''),
      'base_notes', nullif(p.base_notes, '')
    ))
  end
where p.category_id is null;
