-- Migration: 00001_purchases.sql
-- Adds purchase history table for the dynamic "Brain" memory system.

CREATE TABLE public.purchases (
  id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  item_name text NOT NULL,
  price numeric(10, 2) NOT NULL,
  currency text DEFAULT 'USD',
  category text,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Index for fast user-based lookups
CREATE INDEX idx_purchases_user_id ON public.purchases(user_id);
CREATE INDEX idx_purchases_created_at ON public.purchases(created_at DESC);

-- Enable RLS
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;

-- Users can only view their own purchases
CREATE POLICY "Users can view their own purchases."
  ON public.purchases FOR SELECT
  USING ( auth.uid() = user_id );

-- Users can insert their own purchases
CREATE POLICY "Users can insert their own purchases."
  ON public.purchases FOR INSERT
  WITH CHECK ( auth.uid() = user_id );

-- Users can delete their own purchases
CREATE POLICY "Users can delete their own purchases."
  ON public.purchases FOR DELETE
  USING ( auth.uid() = user_id );
