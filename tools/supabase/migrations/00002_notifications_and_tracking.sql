-- Migration: 00002_notifications_and_tracking.sql
-- Creates tracked_items and notifications tables with RLS and indices.

-- 1. Create tracked_items table
CREATE TABLE public.tracked_items (
  id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  product_url text NOT NULL,
  product_name text NOT NULL,
  target_price numeric(10, 2) NOT NULL,
  last_checked_price numeric(10, 2),
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Index for tracked_items lookup
CREATE INDEX idx_tracked_items_user_id ON public.tracked_items(user_id);

-- Enable RLS on tracked_items
ALTER TABLE public.tracked_items ENABLE ROW LEVEL SECURITY;

-- RLS policies for tracked_items
CREATE POLICY "Users can view their own tracked items."
  ON public.tracked_items FOR SELECT
  USING ( auth.uid() = user_id );

CREATE POLICY "Users can insert their own tracked items."
  ON public.tracked_items FOR INSERT
  WITH CHECK ( auth.uid() = user_id );

CREATE POLICY "Users can update their own tracked items."
  ON public.tracked_items FOR UPDATE
  USING ( auth.uid() = user_id );

CREATE POLICY "Users can delete their own tracked items."
  ON public.tracked_items FOR DELETE
  USING ( auth.uid() = user_id );


-- 2. Create notifications table
CREATE TABLE public.notifications (
  id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  type text CHECK (type IN ('price_drop', 'alternative', 'sentiment', 'system')) NOT NULL,
  is_read boolean DEFAULT false NOT NULL,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Indices for notifications
CREATE INDEX idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX idx_notifications_created_at ON public.notifications(created_at DESC);

-- Enable RLS on notifications
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- RLS policies for notifications
CREATE POLICY "Users can view their own notifications."
  ON public.notifications FOR SELECT
  USING ( auth.uid() = user_id );

CREATE POLICY "Users can insert their own notifications."
  ON public.notifications FOR INSERT
  WITH CHECK ( auth.uid() = user_id );

CREATE POLICY "Users can update their own notifications."
  ON public.notifications FOR UPDATE
  USING ( auth.uid() = user_id );
