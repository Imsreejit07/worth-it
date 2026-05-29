"use client";

import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { usePermissions, AdminRole } from '@/hooks/usePermissions';
import { Search, ChevronLeft, ChevronRight, MoreVertical, Shield, Trash2, User, Loader2, Eye, ShieldAlert, UserX } from 'lucide-react';
import { useRouter } from 'next/navigation';

const PAGE_SIZE = 15;

export default function UsersPage() {
  const { permissions, role: currentUserRole } = usePermissions();
  
  const [users, setUsers] = useState<any[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const router = useRouter();

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('profiles')
        .select('*', { count: 'exact' });

      if (search) {
        query = query.ilike('name', `%${search}%`);
      }

      const { data: profiles, count, error } = await query
        .order('created_at', { ascending: false })
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

      if (error) throw error;

      // Fetch roles for these users
      if (profiles && profiles.length > 0) {
        const userIds = profiles.map(p => p.id);
        const { data: rolesData } = await supabase
          .from('admin_roles')
          .select('user_id, role')
          .in('user_id', userIds);

        const rolesMap = new Map(rolesData?.map(r => [r.user_id, r.role]));
        
        const merged = profiles.map(p => ({
          ...p,
          admin_role: rolesMap.get(p.id) || null
        }));
        
        setUsers(merged);
      } else {
        setUsers([]);
      }
      
      if (count !== null) setTotalCount(count);
    } catch (err) {
      console.error('Failed to fetch users:', err);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    // Debounce search
    const timer = setTimeout(() => {
      setPage(0);
      fetchUsers();
    }, 300);
    return () => clearTimeout(timer);
  }, [search, fetchUsers]);

  const handleRoleChange = async (userId: string, newRole: AdminRole | 'user') => {
    setProcessingId(userId);
    try {
      if (newRole === 'user') {
        await supabase.from('admin_roles').delete().eq('user_id', userId);
      } else {
        await supabase.from('admin_roles').upsert({ user_id: userId, role: newRole });
      }
      
      // Log audit
      await supabase.from('audit_logs').insert({
        action: 'role_changed',
        target_id: userId,
        details: { new_role: newRole }
      });

      fetchUsers();
    } catch (err) {
      console.error(err);
      alert('Failed to update role.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleDelete = async (userId: string, userName: string) => {
    if (!window.confirm(`Are you sure you want to permanently delete ${userName || 'this user'}?`)) return;
    setProcessingId(userId);
    try {
      await supabase.from('profiles').delete().eq('id', userId);
      
      await supabase.from('audit_logs').insert({
        action: 'user_deleted',
        target_id: userId,
        details: { name: userName }
      });

      fetchUsers();
    } catch (err) {
      console.error(err);
      alert('Failed to delete user.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleSuspend = async (userId: string, currentStatus: string) => {
    setProcessingId(userId);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const newStatus = currentStatus === 'suspended' ? 'active' : 'suspended';
      await supabase.from('profiles').update({ status: newStatus }).eq('id', userId);
      
      await supabase.from('moderation_logs').insert({
        target_user_id: userId,
        moderator_id: session?.user.id,
        action: newStatus === 'suspended' ? 'suspended' : 'unsuspended',
        reason: `Quick action from Users table`
      });
      fetchUsers();
    } catch (err) {
      console.error(err);
      alert('Failed to update status.');
    } finally {
      setProcessingId(null);
      setOpenDropdownId(null);
    }
  };

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  return (
    <div className="p-8 max-w-7xl mx-auto w-full font-sans">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-8 gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white">Users</h1>
          <p className="text-sm text-gray-500 mt-1">Manage platform users, roles, and access.</p>
        </div>
        
        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            placeholder="Search users..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[#111111] border border-white/10 rounded-md py-2 pl-9 pr-4 text-sm text-white focus:outline-none focus:border-neon-green transition-colors"
          />
        </div>
      </div>

      <div className="bg-[#111111] border border-white/5 rounded-xl shadow-2xl overflow-hidden flex flex-col h-[calc(100vh-200px)]">
        <div className="flex-1 overflow-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-[#1a1a1a] border-b border-white/5 sticky top-0 z-10">
              <tr>
                <th className="px-6 py-3 font-semibold text-gray-400">User</th>
                <th className="px-6 py-3 font-semibold text-gray-400">Location</th>
                <th className="px-6 py-3 font-semibold text-gray-400">Joined</th>
                <th className="px-6 py-3 font-semibold text-gray-400">Role</th>
                <th className="px-6 py-3 font-semibold text-gray-400 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading && users.length === 0 ? (
                Array.from({ length: 10 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-6 py-4"><div className="h-4 bg-white/5 rounded w-32" /></td>
                    <td className="px-6 py-4"><div className="h-4 bg-white/5 rounded w-16" /></td>
                    <td className="px-6 py-4"><div className="h-4 bg-white/5 rounded w-24" /></td>
                    <td className="px-6 py-4"><div className="h-4 bg-white/5 rounded w-20" /></td>
                    <td className="px-6 py-4"><div className="h-4 bg-white/5 rounded w-8 ml-auto" /></td>
                  </tr>
                ))
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-16 text-center text-gray-500">
                    No users found.
                  </td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr key={user.id} className="hover:bg-white/[0.02] transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-[#1a1a1a] border border-white/10 flex items-center justify-center flex-shrink-0">
                          {user.admin_role ? <Shield className="w-4 h-4 text-neon-green" /> : <User className="w-4 h-4 text-gray-500" />}
                        </div>
                        <div>
                          <div className="font-medium text-gray-200">{user.name || 'Anonymous'}</div>
                          <div className="text-xs text-gray-500 font-mono mt-0.5">{user.id.split('-')[0]}...</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-gray-400">{user.country || 'Unknown'}</td>
                    <td className="px-6 py-4 text-gray-400">{new Date(user.created_at).toLocaleDateString()}</td>
                    <td className="px-6 py-4">
                      {permissions.canAssignRoles && user.id !== (supabase.auth as any).user?.id ? (
                        <select
                          value={user.admin_role || 'user'}
                          onChange={(e) => handleRoleChange(user.id, e.target.value as AdminRole)}
                          disabled={processingId === user.id}
                          className="bg-[#1a1a1a] border border-white/10 rounded px-2 py-1 text-xs font-semibold text-gray-300 focus:outline-none focus:border-neon-green"
                        >
                          <option value="user">Standard User</option>
                          <option value="support">Support</option>
                          <option value="analytics">Analytics</option>
                          <option value="moderator">Moderator</option>
                          <option value="admin">Admin</option>
                          <option value="super_admin">Super Admin</option>
                        </select>
                      ) : (
                        <span className={`px-2 py-1 rounded text-xs font-semibold ${user.admin_role ? 'bg-neon-green/10 text-neon-green' : 'bg-white/5 text-gray-400'}`}>
                          {user.admin_role ? user.admin_role.replace('_', ' ').toUpperCase() : 'USER'}
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2 transition-opacity">
                        <div className="relative">
                          <button 
                            onClick={() => setOpenDropdownId(openDropdownId === user.id ? null : user.id)}
                            className="p-1.5 text-gray-500 hover:text-white hover:bg-white/10 rounded transition-colors"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                          
                          {openDropdownId === user.id && (
                            <div className="absolute right-0 top-full mt-1 w-48 bg-[#1a1a1a] border border-white/10 rounded-lg shadow-xl py-1 z-50">
                              <button 
                                onClick={() => router.push(`/dashboard/users/${user.id}`)}
                                className="w-full text-left px-4 py-2 text-sm text-gray-300 hover:bg-white/5 hover:text-white flex items-center gap-2"
                              >
                                <Eye className="w-4 h-4" /> View Profile
                              </button>
                              
                              <button 
                                onClick={() => router.push(`/dashboard/moderation?userId=${user.id}`)}
                                className="w-full text-left px-4 py-2 text-sm text-gray-300 hover:bg-white/5 hover:text-white flex items-center gap-2"
                              >
                                <ShieldAlert className="w-4 h-4 text-yellow-500" /> Moderate User
                              </button>
                              
                              {permissions.canDeleteUser && user.admin_role !== 'super_admin' && (
                                <>
                                  <div className="h-px bg-white/5 my-1 mx-2" />
                                  <button 
                                    onClick={() => handleSuspend(user.id, user.status)}
                                    disabled={processingId === user.id}
                                    className="w-full text-left px-4 py-2 text-sm text-red-400 hover:bg-red-500/10 hover:text-red-300 flex items-center gap-2 disabled:opacity-50"
                                  >
                                    <UserX className="w-4 h-4" /> {user.status === 'suspended' ? 'Unsuspend' : 'Suspend Account'}
                                  </button>
                                  
                                  <button 
                                    onClick={() => {
                                      handleDelete(user.id, user.name);
                                      setOpenDropdownId(null);
                                    }}
                                    disabled={processingId === user.id}
                                    className="w-full text-left px-4 py-2 text-sm text-red-400 hover:bg-red-500/10 hover:text-red-300 flex items-center gap-2 disabled:opacity-50"
                                  >
                                    <Trash2 className="w-4 h-4" /> Delete Permanently
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="p-4 border-t border-white/5 bg-[#1a1a1a] flex items-center justify-between text-xs text-gray-400">
          <div>
            Showing <span className="text-white font-medium">{Math.min(page * PAGE_SIZE + 1, totalCount)}</span> to <span className="text-white font-medium">{Math.min((page + 1) * PAGE_SIZE, totalCount)}</span> of <span className="text-white font-medium">{totalCount}</span> users
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage(p => Math.max(0, p - 1))}
              disabled={page === 0}
              className="p-1.5 rounded hover:bg-white/10 disabled:opacity-30 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2">Page {page + 1} of {Math.max(1, totalPages)}</span>
            <button
              onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
              className="p-1.5 rounded hover:bg-white/10 disabled:opacity-30 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
