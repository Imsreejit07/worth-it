import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export type AdminRole = 'super_admin' | 'admin' | 'moderator' | 'support' | 'analytics';

export function usePermissions() {
  const [role, setRole] = useState<AdminRole | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadRole() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user) return;

        const { data, error } = await supabase
          .from('admin_roles')
          .select('role')
          .eq('user_id', session.user.id)
          .maybeSingle();

        if (error) {
          console.error('Supabase query error:', error);
        } else if (data) {
          setRole(data.role as AdminRole);
        }
      } catch (err) {
        console.error('Failed to load role:', err);
      } finally {
        setLoading(false);
      }
    }
    loadRole();
  }, []);

  const canBroadcast = role === 'super_admin' || role === 'admin';
  const canDeleteUser = role === 'super_admin' || role === 'admin' || role === 'moderator';
  const canViewAnalytics = role === 'super_admin' || role === 'admin' || role === 'analytics';
  const canAssignRoles = role === 'super_admin';

  return {
    role,
    loading,
    permissions: {
      canBroadcast,
      canDeleteUser,
      canViewAnalytics,
      canAssignRoles
    }
  };
}
