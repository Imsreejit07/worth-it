-- Create Enum Types
CREATE TYPE admin_role_type AS ENUM ('super_admin', 'admin', 'moderator', 'support', 'analytics');
CREATE TYPE broadcast_status_type AS ENUM ('draft', 'scheduled', 'queuing', 'sending', 'sent', 'partial_failure', 'failed', 'cancelled');

-- 1. Admin Roles
CREATE TABLE IF NOT EXISTS public.admin_roles (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    role admin_role_type NOT NULL DEFAULT 'support',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.admin_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view all roles" ON public.admin_roles
    FOR SELECT USING (true); 

CREATE POLICY "Super admins can modify roles" ON public.admin_roles
    FOR ALL USING (
        (SELECT role FROM public.admin_roles WHERE user_id = auth.uid()) = 'super_admin'
    );

-- 2. Audit Logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    target_id TEXT,
    details JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read audit logs" ON public.audit_logs
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.admin_roles WHERE user_id = auth.uid())
    );

CREATE POLICY "Admins can insert audit logs" ON public.audit_logs
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM public.admin_roles WHERE user_id = auth.uid())
    );

-- 3. Broadcast Jobs Queue
CREATE TABLE IF NOT EXISTS public.broadcast_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    target_audience JSONB DEFAULT '{}'::jsonb,
    status broadcast_status_type NOT NULL DEFAULT 'draft',
    scheduled_for TIMESTAMP WITH TIME ZONE,
    metrics JSONB DEFAULT '{}'::jsonb,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.broadcast_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage broadcasts" ON public.broadcast_jobs
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admin_roles WHERE user_id = auth.uid())
    );

-- Seed the initial super admin
INSERT INTO public.admin_roles (user_id, role)
SELECT id, 'super_admin'::admin_role_type
FROM auth.users
WHERE email = 'admin@worthit.com'
ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role;
