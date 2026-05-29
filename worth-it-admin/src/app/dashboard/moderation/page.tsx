"use client";

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { Search, AlertTriangle, ShieldAlert, History, UserX, UserCheck, MessageSquare, Clock, MapPin, DollarSign, Loader2 } from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';

export default function ModerationCenter() {
  const { permissions, role } = usePermissions();
  const [loading, setLoading] = useState(true);
  
  // Queue
  const [queue, setQueue] = useState<any[]>([]);
  
  // Selected User State
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  const [userStats, setUserStats] = useState({ scans: 0, total_spent: 0 });
  const [modTimeline, setModTimeline] = useState<any[]>([]);
  const [noteText, setNoteText] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    fetchQueue();
  }, []);

  const fetchQueue = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('flagged', true)
      .order('created_at', { ascending: false });
    if (data) setQueue(data);
    setLoading(false);
  };



  const selectUser = async (user: any) => {
    setSelectedUser(user);
    // Fetch stats
    const { count } = await supabase.from('purchases').select('*', { count: 'exact', head: true }).eq('user_id', user.id);
    const { data: purchases } = await supabase.from('purchases').select('price').eq('user_id', user.id);
    const totalSpent = purchases?.reduce((sum, p) => sum + p.price, 0) || 0;
    setUserStats({ scans: count || 0, total_spent: totalSpent });
    
    // Fetch timeline
    fetchTimeline(user.id);
  };

  const fetchTimeline = async (userId: string) => {
    const { data } = await supabase
      .from('moderation_logs')
      .select('*, moderator:moderator_id(email)')
      .eq('target_user_id', userId)
      .order('created_at', { ascending: false });
    if (data) setModTimeline(data);
  };

  const performAction = async (action: 'suspended' | 'unsuspended' | 'soft_deleted' | 'note_added') => {
    if (!selectedUser) return;
    setActionLoading(true);
    
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      // Update profile status if applicable
      if (action === 'suspended' || action === 'unsuspended' || action === 'soft_deleted') {
        const newStatus = action === 'unsuspended' ? 'active' : action.replace('_', '');
        await supabase.from('profiles').update({ status: newStatus }).eq('id', selectedUser.id);
        setSelectedUser({ ...selectedUser, status: newStatus });
      }

      // Add log
      await supabase.from('moderation_logs').insert({
        target_user_id: selectedUser.id,
        moderator_id: session?.user.id,
        action: action,
        reason: noteText || (action === 'note_added' ? 'No notes provided' : `Account ${action}`)
      });

      setNoteText('');
      fetchTimeline(selectedUser.id);
      
      fetchQueue();
    } catch (err) {
      console.error(err);
      alert('Action failed.');
    } finally {
      setActionLoading(false);
    }
  };

  if (!permissions.canDeleteUser && role !== 'admin' && role !== 'moderator') {
    return <div className="p-8 text-white">Access Denied. Moderation Center is restricted.</div>;
  }

  return (
    <div className="p-8 h-full flex flex-col font-sans">
      <div className="mb-6">
        <h1 className="text-2xl font-black tracking-tight text-white flex items-center gap-2">
          Moderation Center <span className="bg-red-500/20 text-red-500 border border-red-500/30 text-[10px] px-2 py-0.5 rounded-full uppercase">Ops Hub</span>
        </h1>
        <p className="text-sm text-gray-500 mt-1">Investigate accounts, enforce suspensions, and track moderation history.</p>
      </div>

      <div className="flex flex-1 gap-6 min-h-0">
        
        {/* Left Column: Queue & Search */}
        <div className="w-1/3 flex flex-col bg-[#111111] border border-white/5 rounded-xl overflow-hidden shadow-2xl min-h-0">
            <div className="flex-1 py-3 text-sm font-bold text-center text-red-400 border-b-2 border-red-500 bg-red-500/5 border-b border-white/10">
              Flagged Queue ({queue.length})
            </div>

          <div className="p-4 flex-1 overflow-y-auto">
            <div className="space-y-3">
                {loading ? (
                  <div className="py-8 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-red-500" /></div>
                ) : queue.length === 0 ? (
                  <div className="text-center text-gray-500 py-10">Queue is clear! 🎉</div>
                ) : queue.map(u => (
                  <button key={u.id} onClick={() => selectUser(u)} className={`w-full text-left p-3 rounded-lg border transition-colors ${selectedUser?.id === u.id ? 'bg-red-500/10 border-red-500/30' : 'bg-[#1a1a1a] border-red-500/10 hover:border-red-500/30'}`}>
                    <div className="flex justify-between items-center">
                      <div className="font-bold text-white text-sm">{u.name}</div>
                      <AlertTriangle className="w-4 h-4 text-red-500" />
                    </div>
                    <div className="text-xs text-gray-500 mt-1">{u.country || 'Unknown Region'}</div>
                  </button>
                ))}
              </div>
          </div>
        </div>

        {/* Right Column: User Details & Actions */}
        <div className="w-2/3 bg-[#111111] border border-white/5 rounded-xl shadow-2xl flex flex-col min-h-0 overflow-hidden">
          {selectedUser ? (
            <div className="flex flex-col h-full">
              {/* Profile Header */}
              <div className="p-6 border-b border-white/10 bg-[#0a0a0a]">
                <div className="flex justify-between items-start">
                  <div>
                    <h2 className="text-2xl font-black text-white">{selectedUser.name}</h2>
                    <div className="flex items-center gap-4 mt-2 text-sm text-gray-400">
                      <span className="flex items-center gap-1"><MapPin className="w-4 h-4" /> {selectedUser.country || 'Unknown'}</span>
                      <span className="flex items-center gap-1"><Clock className="w-4 h-4" /> Joined {new Date(selectedUser.created_at).toLocaleDateString()}</span>
                      <span className={`px-2 py-0.5 rounded text-xs font-bold ${selectedUser.status === 'suspended' ? 'bg-red-500/20 text-red-400' : 'bg-green-500/20 text-green-400'}`}>
                        {selectedUser.status.toUpperCase()}
                      </span>
                    </div>
                  </div>
                  
                  {/* Action Buttons */}
                  <div className="flex gap-2">
                    {selectedUser.status === 'suspended' ? (
                      <button onClick={() => performAction('unsuspended')} disabled={actionLoading} className="bg-green-600 hover:bg-green-500 text-white px-4 py-2 rounded-md text-sm font-bold flex items-center gap-2 transition-colors disabled:opacity-50">
                        <UserCheck className="w-4 h-4" /> Unsuspend
                      </button>
                    ) : (
                      <button onClick={() => performAction('suspended')} disabled={actionLoading} className="bg-red-600 hover:bg-red-500 text-white px-4 py-2 rounded-md text-sm font-bold flex items-center gap-2 transition-colors disabled:opacity-50">
                        <UserX className="w-4 h-4" /> Suspend
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 mt-6">
                  <div className="bg-[#1a1a1a] p-4 rounded-lg border border-white/5">
                    <div className="text-xs text-gray-500 uppercase font-bold mb-1">Total Scans</div>
                    <div className="text-xl font-black text-white">{userStats.scans}</div>
                  </div>
                  <div className="bg-[#1a1a1a] p-4 rounded-lg border border-white/5">
                    <div className="text-xs text-gray-500 uppercase font-bold mb-1">Total Tracked</div>
                    <div className="text-xl font-black text-white">${userStats.total_spent.toLocaleString()}</div>
                  </div>
                </div>
              </div>

              {/* Moderation Timeline & Notes */}
              <div className="flex-1 p-6 flex gap-6 min-h-0">
                <div className="w-1/2 flex flex-col">
                  <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <History className="w-4 h-4" /> Moderation Timeline
                  </h3>
                  <div className="flex-1 overflow-y-auto space-y-4 pr-2">
                    {modTimeline.length === 0 ? (
                      <div className="text-sm text-gray-600 italic">No previous moderation actions.</div>
                    ) : modTimeline.map(log => (
                      <div key={log.id} className="relative pl-4 border-l-2 border-white/10 py-1">
                        <div className="absolute -left-[5px] top-2 w-2 h-2 rounded-full bg-gray-500"></div>
                        <div className="flex items-center gap-2 text-sm">
                          <span className="font-bold text-white">
                            {log.action === 'suspended' ? 'Suspended' : log.action === 'unsuspended' ? 'Restored' : 'Note Added'}
                          </span>
                          <span className="text-gray-500 text-xs">{new Date(log.created_at).toLocaleString()}</span>
                        </div>
                        <div className="text-xs text-gray-400 mt-1">By: {log.moderator?.email || 'System'}</div>
                        {log.reason && <div className="text-sm text-gray-300 mt-2 bg-white/5 p-2 rounded italic">"{log.reason}"</div>}
                      </div>
                    ))}
                  </div>
                </div>
                
                <div className="w-1/2 flex flex-col border-l border-white/10 pl-6">
                  <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <MessageSquare className="w-4 h-4" /> Add Internal Note
                  </h3>
                  <textarea 
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    className="w-full flex-1 bg-[#1a1a1a] border border-white/10 rounded-md p-3 text-sm text-white focus:border-neon-green focus:outline-none resize-none mb-3"
                    placeholder="Log details about this user's behavior for other moderators..."
                  />
                  <button onClick={() => performAction('note_added')} disabled={!noteText.trim() || actionLoading} className="bg-white hover:bg-gray-200 text-black px-4 py-2 rounded-md text-sm font-bold transition-colors disabled:opacity-50">
                    Submit Note
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-gray-500">
              <ShieldAlert className="w-12 h-12 mb-4 opacity-50" />
              <p>Select a user to view moderation details.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
