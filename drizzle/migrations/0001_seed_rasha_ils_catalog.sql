UPDATE public.store_settings
SET
  store_name = 'Rasha',
  currency_symbol = '₪',
  currency_code = 'ILS',
  default_country_code = '+972',
  delivery_fee = 25.00,
  free_delivery_threshold = 350.00,
  contact_phone = '+972 50-000-0000',
  whatsapp_number = '972500000000',
  store_address = 'Boutique Studio · Local Pickup Available',
  hero_tagline = 'Complimentary local delivery on orders over ₪350',
  updated_at = now()
WHERE id = 1;

-- Seed 6 minimalist luxury fragrances
WITH inserted_products AS (
  INSERT INTO public.products (
    id, name, brand, category, scent_family, concentration,
    description, top_notes, heart_notes, base_notes, scent_notes,
    image_url, gallery_urls, is_active, is_archived
  ) VALUES
  (
    '11111111-1111-4111-8111-111111111101',
    'Oud Velour',
    'Rasha Privé',
    'Niche/Oud',
    'Oriental',
    'Extrait de Parfum',
    'Smoked Cambodian oud softened by warm saffron, black rose, and golden labdanum. Long-lasting evening presence with a dry, velvety trail.',
    'Saffron, Pink Pepper, Bergamot',
    'Damask Rose, Smoked Incense',
    'Cambodian Oud, Ambergris, Labdanum',
    'saffron pink pepper bergamot damask rose smoked incense cambodian oud ambergris labdanum',
    '/images/oud-velour.png',
    ARRAY['/images/oud-velour.png'],
    true,
    false
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'Santal Blanc',
    'Maison Ligne',
    'Unisex',
    'Woody',
    'Eau de Parfum',
    'Creamy Mysore sandalwood layered over cool cardamom and crushed iris root. Quiet, skin-close warmth crafted for daily wear.',
    'Green Cardamom, Violet Leaf',
    'Iris Butter, White Tea',
    'Mysore Sandalwood, Cedarwood, Skin Musk',
    'cardamom violet leaf iris white tea sandalwood cedarwood musk',
    '/images/santal-blanc.png',
    ARRAY['/images/santal-blanc.png'],
    true,
    false
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    'Néroli Lumière',
    'Atelier Cote',
    'Women',
    'Floral',
    'Eau de Parfum',
    'Sun-warmed bitter orange blossom and Mediterranean jasmine resting on sheer white musk. Crisp, luminous, and effortlessly refined.',
    'Calabrian Bergamot, Bitter Orange',
    'Tunisian Neroli, Sambac Jasmine',
    'White Musk, Blond Woods, Ambrette',
    'bergamot bitter orange neroli jasmine white musk ambrette',
    '/images/neroli-lumiere.png',
    ARRAY['/images/neroli-lumiere.png'],
    true,
    false
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    'Vétiver Noir',
    'Maison Ligne',
    'Men',
    'Fresh',
    'Eau de Toilette',
    'Crisp grapefruit rind and crushed juniper berries grounded by earthy Haitian vetiver and smoked cedar.',
    'Grapefruit, Crushed Juniper, Elemi',
    'Clary Sage, Black Pepper',
    'Haitian Vetiver, Dry Cedar, Oakmoss',
    'grapefruit juniper sage black pepper vetiver cedar oakmoss',
    '/images/vetiver-noir.png',
    ARRAY['/images/vetiver-noir.png'],
    true,
    false
  ),
  (
    '11111111-1111-4111-8111-111111111105',
    'Ambre Vanille',
    'Rasha Privé',
    'Women',
    'Sweet',
    'Eau de Parfum',
    'Toasted Madagascar vanilla bean wrapped in resinous benzoin, tonka, and a delicate whisper of roasted almond.',
    'Roasted Almond, Mandarin Peel',
    'Heliotrope, Benzoin Tears',
    'Madagascar Vanilla, Tonka Bean, Warm Amber',
    'almond mandarin heliotrope benzoin vanilla tonka amber sweet',
    '/images/ambre-vanille.png',
    ARRAY['/images/ambre-vanille.png'],
    true,
    false
  ),
  (
    '11111111-1111-4111-8111-111111111106',
    'The Discovery Coffret',
    'Rasha Privé',
    'Gift Sets',
    'Oriental',
    'Extrait de Parfum',
    'Four signature 15ml travel atomizers presented in a linen-lined minimalist gift box — Oud Velour, Santal Blanc, Néroli Lumière, and Ambre Vanille.',
    'Bergamot, Saffron, Cardamom',
    'Neroli, Rose, Iris, Benzoin',
    'Oud, Sandalwood, Vanilla, Musk',
    'gift set discovery coffret oud sandalwood neroli vanilla travel',
    '/images/discovery-coffret.png',
    ARRAY['/images/discovery-coffret.png'],
    true,
    false
  )
  ON CONFLICT (id) DO NOTHING
  RETURNING id
)
INSERT INTO public.product_variants (product_id, size_label, price, stock_quantity, sort_order)
SELECT v.product_id, v.size_label, v.price, v.stock_quantity, v.sort_order
FROM (VALUES
  ('11111111-1111-4111-8111-111111111101'::UUID, '50ml', 320.00, 8, 1),
  ('11111111-1111-4111-8111-111111111101'::UUID, '100ml', 490.00, 4, 2),
  ('11111111-1111-4111-8111-111111111102'::UUID, '50ml', 240.00, 12, 1),
  ('11111111-1111-4111-8111-111111111102'::UUID, '100ml', 380.00, 6, 2),
  ('11111111-1111-4111-8111-111111111103'::UUID, '50ml', 230.00, 10, 1),
  ('11111111-1111-4111-8111-111111111103'::UUID, '100ml', 360.00, 2, 2),
  ('11111111-1111-4111-8111-111111111104'::UUID, '50ml', 210.00, 14, 1),
  ('11111111-1111-4111-8111-111111111104'::UUID, '100ml', 330.00, 7, 2),
  ('11111111-1111-4111-8111-111111111105'::UUID, '50ml', 260.00, 9, 1),
  ('11111111-1111-4111-8111-111111111105'::UUID, '100ml', 410.00, 2, 2),
  ('11111111-1111-4111-8111-111111111106'::UUID, '4 × 15ml Set', 340.00, 5, 1)
) AS v(product_id, size_label, price, stock_quantity, sort_order)
WHERE EXISTS (SELECT 1 FROM inserted_products ip WHERE ip.id = v.product_id);
