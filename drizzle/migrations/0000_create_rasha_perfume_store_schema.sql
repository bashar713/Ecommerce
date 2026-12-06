-- 1. Roles enum & user_roles table
CREATE TYPE public.app_role AS ENUM ('admin', 'customer');

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own roles"
  ON public.user_roles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

REVOKE EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) TO authenticated, service_role;

-- 2. Profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  phone VARCHAR(24),
  full_name VARCHAR(120) NOT NULL DEFAULT '',
  default_address TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX profiles_phone_unique_idx
  ON public.profiles (phone)
  WHERE phone IS NOT NULL AND phone <> '';

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Admins can view all profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, phone, full_name, default_address)
  VALUES (
    NEW.id,
    NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data->>'phone', '')), ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'default_address', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 3. Store settings singleton table
CREATE TABLE public.store_settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  store_name VARCHAR(100) NOT NULL DEFAULT 'Rasha',
  currency_symbol VARCHAR(10) NOT NULL DEFAULT '$',
  currency_code VARCHAR(10) NOT NULL DEFAULT 'USD',
  default_country_code VARCHAR(8) NOT NULL DEFAULT '+1',
  delivery_fee NUMERIC(10, 2) NOT NULL DEFAULT 5.00 CHECK (delivery_fee >= 0),
  free_delivery_threshold NUMERIC(10, 2) NOT NULL DEFAULT 100.00 CHECK (free_delivery_threshold >= 0),
  contact_phone VARCHAR(30) NOT NULL DEFAULT '+1 (555) 019-2834',
  whatsapp_number VARCHAR(24) NOT NULL DEFAULT '15550192834',
  store_address TEXT NOT NULL DEFAULT '142 Mercer Street, Boutique Atelier',
  hero_tagline TEXT NOT NULL DEFAULT 'Complimentary local delivery on orders over $100',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.store_settings TO anon, authenticated;
GRANT INSERT, UPDATE ON public.store_settings TO authenticated;
GRANT ALL ON public.store_settings TO service_role;

ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view store settings"
  ON public.store_settings
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Admins can update store settings"
  ON public.store_settings
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.store_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 4. Products table
CREATE TABLE public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(150) NOT NULL,
  brand VARCHAR(100) NOT NULL,
  category VARCHAR(50) NOT NULL,
  scent_family VARCHAR(50) NOT NULL DEFAULT 'Woody',
  concentration VARCHAR(50) NOT NULL DEFAULT 'Eau de Parfum',
  description TEXT NOT NULL DEFAULT '',
  top_notes TEXT NOT NULL DEFAULT '',
  heart_notes TEXT NOT NULL DEFAULT '',
  base_notes TEXT NOT NULL DEFAULT '',
  scent_notes TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  gallery_urls TEXT[] NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.products TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT ALL ON public.products TO service_role;

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view active non-archived products"
  ON public.products
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true AND is_archived = false);

CREATE POLICY "Admins can view all products"
  ON public.products
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert products"
  ON public.products
  FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update products"
  ON public.products
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete products"
  ON public.products
  FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- 5. Product variants table
CREATE TABLE public.product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  size_label VARCHAR(50) NOT NULL,
  price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  stock_quantity INT NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  sort_order INT NOT NULL DEFAULT 0
);

CREATE INDEX product_variants_product_id_idx ON public.product_variants (product_id);

GRANT SELECT ON public.product_variants TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.product_variants TO authenticated;
GRANT ALL ON public.product_variants TO service_role;

ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view variants of active products"
  ON public.product_variants
  FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id AND p.is_active = true AND p.is_archived = false
    )
  );

CREATE POLICY "Admins can view all variants"
  ON public.product_variants
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert variants"
  ON public.product_variants
  FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update variants"
  ON public.product_variants
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete variants"
  ON public.product_variants
  FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- 6. Orders table
CREATE TABLE public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number BIGINT GENERATED ALWAYS AS IDENTITY (START WITH 1001) UNIQUE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  customer_name VARCHAR(120) NOT NULL,
  customer_phone VARCHAR(24) NOT NULL,
  delivery_method VARCHAR(20) NOT NULL CHECK (delivery_method IN ('delivery', 'pickup')),
  delivery_address TEXT NOT NULL DEFAULT '',
  delivery_notes TEXT NOT NULL DEFAULT '',
  payment_method VARCHAR(20) NOT NULL DEFAULT 'COD' CHECK (payment_method IN ('COD', 'CARD')),
  payment_status VARCHAR(20) NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'paid')),
  order_status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (order_status IN ('pending', 'confirmed', 'out_for_delivery', 'delivered', 'cancelled')),
  subtotal NUMERIC(10, 2) NOT NULL CHECK (subtotal >= 0),
  delivery_fee NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
  total_amount NUMERIC(10, 2) NOT NULL CHECK (total_amount >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX orders_user_id_idx ON public.orders (user_id, created_at DESC);
CREATE INDEX orders_status_idx ON public.orders (order_status, created_at DESC);

GRANT SELECT, INSERT, UPDATE ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Customers can view their own orders"
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all orders"
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update orders"
  ON public.orders
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 7. Order items table
CREATE TABLE public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  product_name VARCHAR(150) NOT NULL,
  brand VARCHAR(100) NOT NULL DEFAULT '',
  size_label VARCHAR(50) NOT NULL,
  quantity INT NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0)
);

CREATE INDEX order_items_order_id_idx ON public.order_items (order_id);

GRANT SELECT, INSERT ON public.order_items TO authenticated;
GRANT ALL ON public.order_items TO service_role;

ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Customers can view their own order items"
  ON public.order_items
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND o.user_id = auth.uid()
    )
  );

CREATE POLICY "Admins can view all order items"
  ON public.order_items
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- 8. Atomic place_order RPC (validates stock, deducts stock, calculates totals from DB)
CREATE OR REPLACE FUNCTION public.place_order(
  _customer_name TEXT,
  _customer_phone TEXT,
  _delivery_method TEXT,
  _delivery_address TEXT,
  _delivery_notes TEXT,
  _payment_method TEXT,
  _items JSONB
)
RETURNS TABLE (order_id UUID, order_number BIGINT, total_amount NUMERIC)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_settings public.store_settings%ROWTYPE;
  v_subtotal NUMERIC(10, 2) := 0;
  v_delivery_fee NUMERIC(10, 2) := 0;
  v_total NUMERIC(10, 2) := 0;
  v_order_id UUID;
  v_order_number BIGINT;
  v_item JSONB;
  v_variant_id UUID;
  v_qty INT;
  v_variant RECORD;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to place an order';
  END IF;

  IF TRIM(COALESCE(_customer_name, '')) = '' THEN
    RAISE EXCEPTION 'Customer name is required';
  END IF;

  IF TRIM(COALESCE(_customer_phone, '')) = '' THEN
    RAISE EXCEPTION 'Customer phone is required';
  END IF;

  IF _delivery_method NOT IN ('delivery', 'pickup') THEN
    RAISE EXCEPTION 'Invalid delivery method';
  END IF;

  IF _delivery_method = 'delivery' AND TRIM(COALESCE(_delivery_address, '')) = '' THEN
    RAISE EXCEPTION 'Delivery address is required for local delivery';
  END IF;

  IF _payment_method <> 'COD' THEN
    RAISE EXCEPTION 'Only Cash on Delivery is currently enabled';
  END IF;

  IF _items IS NULL OR jsonb_typeof(_items) <> 'array' OR jsonb_array_length(_items) = 0 THEN
    RAISE EXCEPTION 'Order must contain at least one item';
  END IF;

  SELECT * INTO v_settings FROM public.store_settings WHERE id = 1;

  -- First pass: lock variants, verify stock, compute authoritative subtotal
  FOR v_item IN SELECT * FROM jsonb_array_elements(_items)
  LOOP
    v_variant_id := (v_item->>'variant_id')::UUID;
    v_qty := (v_item->>'quantity')::INT;

    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Invalid item quantity';
    END IF;

    SELECT pv.id, pv.product_id, pv.size_label, pv.price, pv.stock_quantity,
           p.name AS product_name, p.brand, p.is_active, p.is_archived
      INTO v_variant
      FROM public.product_variants pv
      JOIN public.products p ON p.id = pv.product_id
     WHERE pv.id = v_variant_id
       FOR UPDATE OF pv;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Selected fragrance size is no longer available';
    END IF;

    IF NOT v_variant.is_active OR v_variant.is_archived THEN
      RAISE EXCEPTION '% is currently unavailable', v_variant.product_name;
    END IF;

    IF v_variant.stock_quantity < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for % (%): only % left',
        v_variant.product_name, v_variant.size_label, v_variant.stock_quantity;
    END IF;

    v_subtotal := v_subtotal + (v_variant.price * v_qty);
  END LOOP;

  IF _delivery_method = 'delivery' THEN
    IF v_subtotal >= v_settings.free_delivery_threshold THEN
      v_delivery_fee := 0;
    ELSE
      v_delivery_fee := v_settings.delivery_fee;
    END IF;
  ELSE
    v_delivery_fee := 0;
  END IF;

  v_total := v_subtotal + v_delivery_fee;

  -- Ensure profile exists and update saved customer details
  INSERT INTO public.profiles (id, phone, full_name, default_address)
  VALUES (
    v_user_id,
    NULLIF(TRIM(_customer_phone), ''),
    TRIM(_customer_name),
    CASE WHEN _delivery_method = 'delivery' THEN TRIM(_delivery_address) ELSE '' END
  )
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    default_address = CASE
      WHEN _delivery_method = 'delivery' AND TRIM(_delivery_address) <> '' THEN TRIM(_delivery_address)
      ELSE public.profiles.default_address
    END,
    updated_at = now();

  -- Create order
  INSERT INTO public.orders (
    user_id, customer_name, customer_phone,
    delivery_method, delivery_address, delivery_notes,
    payment_method, payment_status, order_status,
    subtotal, delivery_fee, total_amount
  ) VALUES (
    v_user_id, TRIM(_customer_name), TRIM(_customer_phone),
    _delivery_method, COALESCE(TRIM(_delivery_address), ''), COALESCE(TRIM(_delivery_notes), ''),
    _payment_method, 'unpaid', 'pending',
    v_subtotal, v_delivery_fee, v_total
  )
  RETURNING id, public.orders.order_number INTO v_order_id, v_order_number;

  -- Second pass: deduct stock and snapshot order items
  FOR v_item IN SELECT * FROM jsonb_array_elements(_items)
  LOOP
    v_variant_id := (v_item->>'variant_id')::UUID;
    v_qty := (v_item->>'quantity')::INT;

    SELECT pv.id, pv.product_id, pv.size_label, pv.price, p.name AS product_name, p.brand
      INTO v_variant
      FROM public.product_variants pv
      JOIN public.products p ON p.id = pv.product_id
     WHERE pv.id = v_variant_id;

    UPDATE public.product_variants
       SET stock_quantity = stock_quantity - v_qty
     WHERE id = v_variant_id;

    INSERT INTO public.order_items (
      order_id, product_id, variant_id, product_name, brand, size_label, quantity, unit_price
    ) VALUES (
      v_order_id, v_variant.product_id, v_variant.id,
      v_variant.product_name, v_variant.brand, v_variant.size_label,
      v_qty, v_variant.price
    );
  END LOOP;

  RETURN QUERY SELECT v_order_id, v_order_number, v_total;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.place_order(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.place_order(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) TO authenticated, service_role;

-- 9. Atomic update_order_status RPC (restores stock on cancellation, re-deducts if un-cancelled)
CREATE OR REPLACE FUNCTION public.update_order_status(
  _order_id UUID,
  _new_status TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old_status TEXT;
  v_item RECORD;
  v_current_stock INT;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;

  IF _new_status NOT IN ('pending', 'confirmed', 'out_for_delivery', 'delivered', 'cancelled') THEN
    RAISE EXCEPTION 'Invalid order status';
  END IF;

  SELECT order_status INTO v_old_status
    FROM public.orders
   WHERE id = _order_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found';
  END IF;

  IF v_old_status = _new_status THEN
    RETURN;
  END IF;

  -- Transitioning into cancelled: restore variant stock
  IF v_old_status <> 'cancelled' AND _new_status = 'cancelled' THEN
    FOR v_item IN
      SELECT variant_id, quantity FROM public.order_items WHERE order_id = _order_id AND variant_id IS NOT NULL
    LOOP
      UPDATE public.product_variants
         SET stock_quantity = stock_quantity + v_item.quantity
       WHERE id = v_item.variant_id;
    END LOOP;
  END IF;

  -- Transitioning out of cancelled: verify and deduct stock again
  IF v_old_status = 'cancelled' AND _new_status <> 'cancelled' THEN
    FOR v_item IN
      SELECT variant_id, quantity, product_name, size_label
        FROM public.order_items
       WHERE order_id = _order_id AND variant_id IS NOT NULL
    LOOP
      SELECT stock_quantity INTO v_current_stock
        FROM public.product_variants
       WHERE id = v_item.variant_id
         FOR UPDATE;

      IF FOUND THEN
        IF v_current_stock < v_item.quantity THEN
          RAISE EXCEPTION 'Cannot reopen order: insufficient stock for % (%)', v_item.product_name, v_item.size_label;
        END IF;
        UPDATE public.product_variants
           SET stock_quantity = stock_quantity - v_item.quantity
         WHERE id = v_item.variant_id;
      END IF;
    END LOOP;
  END IF;

  UPDATE public.orders
     SET order_status = _new_status,
         payment_status = CASE WHEN _new_status = 'delivered' THEN 'paid' ELSE payment_status END,
         updated_at = now()
   WHERE id = _order_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.update_order_status(UUID, TEXT) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.update_order_status(UUID, TEXT) TO authenticated, service_role;
