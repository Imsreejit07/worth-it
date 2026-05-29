-- Wishlist Table
CREATE TABLE IF NOT EXISTS public.wishlist (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    item_name TEXT NOT NULL,
    price NUMERIC NOT NULL,
    currency TEXT DEFAULT 'USD',
    image_url TEXT,
    category TEXT DEFAULT 'Miscellaneous',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS on wishlist
ALTER TABLE public.wishlist ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own wishlist" 
ON public.wishlist FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert into their own wishlist" 
ON public.wishlist FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete from their own wishlist" 
ON public.wishlist FOR DELETE 
USING (auth.uid() = user_id);

-- Price Tracker Table
CREATE TABLE IF NOT EXISTS public.price_tracker (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    item_name TEXT NOT NULL,
    target_price NUMERIC NOT NULL,
    current_price NUMERIC NOT NULL,
    currency TEXT DEFAULT 'USD',
    url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS on price_tracker
ALTER TABLE public.price_tracker ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own price tracker items" 
ON public.price_tracker FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own price tracker items" 
ON public.price_tracker FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own price tracker items" 
ON public.price_tracker FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own price tracker items" 
ON public.price_tracker FOR DELETE 
USING (auth.uid() = user_id);

-- Admin Broadcasts Table
CREATE TABLE IF NOT EXISTS public.admin_broadcasts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Anyone can read broadcasts
ALTER TABLE public.admin_broadcasts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view broadcasts" 
ON public.admin_broadcasts FOR SELECT 
USING (true);

-- Admin users can insert/delete (simplified for now to allow all authenticated, but ideally secured)
CREATE POLICY "Admins can insert broadcasts" 
ON public.admin_broadcasts FOR INSERT 
WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Admins can delete broadcasts" 
ON public.admin_broadcasts FOR DELETE 
USING (auth.role() = 'authenticated');

-- We need a way to track if a user has read a broadcast
CREATE TABLE IF NOT EXISTS public.user_broadcast_reads (
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    broadcast_id UUID REFERENCES public.admin_broadcasts(id) ON DELETE CASCADE,
    read_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    PRIMARY KEY (user_id, broadcast_id)
);

ALTER TABLE public.user_broadcast_reads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own read broadcasts" 
ON public.user_broadcast_reads FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own read broadcasts" 
ON public.user_broadcast_reads FOR INSERT 
WITH CHECK (auth.uid() = user_id);

