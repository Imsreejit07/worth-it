"use client";

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { User, MapPin, Clock, ShieldAlert, History, Activity, DollarSign, ArrowLeft, Tag, Ban, CheckCircle, MessageSquare, Loader2, UserX, UserCheck } from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import { getCurrencySymbol, getCurrencyCode } from '@/lib/currency';

export default function UserProfile() {
  const { id } = useParams() as { id: string };
  const router = useRouter();
  const { permissions, role } = usePermissions();
  
  const [profile, setProfile] = useState<any>(null);
  const [purchases, setPurchases] = useState<any[]>([]);
  const [moderationLogs, setModerationLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [noteText, setNoteText] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    fetchUserData();
  }, [id]);

  const fetchUserData = async () => {
    setLoading(true);
    
    // 1. Fetch Profile
    const { data: profileData } = await supabase.from('profiles').select('*').eq('id', id).single();
    if (profileData) setProfile(profileData);

    // 2. Fetch Purchases
    const { data: purchaseData } = await supabase.from('purchases').select('*').eq('user_id', id).order('created_at', { ascending: false });
    if (purchaseData) setPurchases(purchaseData);

    // 3. Fetch Moderation Logs
    const { data: logsData } = await supabase.from('moderation_logs').select('*, moderator:moderator_id(email)').eq('target_user_id', id).order('created_at', { ascending: false });
    if (logsData) setModerationLogs(logsData);

    setLoading(false);
  };

  const performAction = async (action: 'suspended' | 'unsuspended' | 'note_added') => {
    if (!profile) return;
    setActionLoading(true);
    
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      // Update profile status if applicable
      if (action === 'suspended' || action === 'unsuspended') {
        const newStatus = action === 'unsuspended' ? 'active' : 'suspended';
        await supabase.from('profiles').update({ status: newStatus }).eq('id', profile.id);
        setProfile({ ...profile, status: newStatus });
      }

      // Add log
      await supabase.from('moderation_logs').insert({
        target_user_id: profile.id,
        moderator_id: session?.user.id,
        action: action,
        reason: noteText || (action === 'note_added' ? 'No notes provided' : `Account ${action}`)
      });

      setNoteText('');
      fetchUserData(); // Refresh logs
    } catch (err) {
      console.error(err);
      alert('Action failed.');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return <div className="p-8 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-neon-green" /></div>;
  }

  if (!profile) {
    return <div className="p-8 text-white">User not found.</div>;
  }

  const totalScans = purchases.length;
  const totalBaseUsd = purchases.reduce((sum, p) => sum + (p.base_price_usd !== null ? Number(p.base_price_usd) : Number(p.price || 0)), 0);
  const totalAvoidedBaseUsd = purchases.filter(p => p.status === 'rejected').reduce((sum, p) => sum + (p.base_price_usd !== null ? Number(p.base_price_usd) : Number(p.price || 0)), 0);

  return (
    <div className="p-8 max-w-6xl mx-auto font-sans h-full flex flex-col">
      <button 
        onClick={() => router.back()} 
        className="flex items-center gap-2 text-gray-400 hover:text-white mb-6 w-fit transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back to List
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 min-h-0">
        
        {/* Left Column: Profile Card & Moderation */}
        <div className="flex flex-col gap-6 min-h-0">
          
          {/* Identity Card */}
          <div className="bg-[#111111] border border-white/5 rounded-2xl shadow-2xl p-6">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-16 h-16 rounded-full bg-[#1a1a1a] border-2 border-white/10 flex items-center justify-center flex-shrink-0">
                <User className="w-8 h-8 text-gray-500" />
              </div>
              <div>
                <h1 className="text-2xl font-black text-white leading-tight">{profile.name || 'Anonymous'}</h1>
                <div className="text-xs text-gray-500 font-mono mt-1">{profile.id}</div>
              </div>
            </div>
            
            <div className="space-y-3 text-sm text-gray-400 mb-6">
              <div className="flex items-center gap-3"><MapPin className="w-4 h-4" /> {profile.country || 'Unknown Region'}</div>
              <div className="flex items-center gap-3"><Clock className="w-4 h-4" /> Joined {new Date(profile.created_at).toLocaleDateString()}</div>
              <div className="flex items-center gap-3"><DollarSign className="w-4 h-4" /> Wage: {profile.monthly_wage ? `${getCurrencySymbol(profile.country)}${profile.monthly_wage.toLocaleString()} / month (${getCurrencyCode(profile.country)})` : 'Not Set'}</div>
              <div className="flex items-center gap-3">
                <ShieldAlert className="w-4 h-4" /> Status: 
                <span className={`px-2 py-0.5 rounded text-xs font-bold ml-1 ${profile.status === 'suspended' ? 'bg-red-500/20 text-red-400' : 'bg-green-500/20 text-green-400'}`}>
                  {profile.status.toUpperCase()}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[#1a1a1a] p-3 rounded-lg border border-white/5">
                <div className="text-[10px] text-gray-500 uppercase font-bold mb-1">Total Scans</div>
                <div className="text-lg font-black text-white">{totalScans}</div>
              </div>
              <div className="bg-[#1a1a1a] p-3 rounded-lg border border-white/5">
                <div className="text-[10px] text-gray-500 uppercase font-bold mb-1">Avoided (Base USD)</div>
                <div className="text-lg font-black text-neon-green">${totalAvoidedBaseUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
              </div>
            </div>
          </div>

          {/* Moderation Controls (Only for allowed roles) */}
          {(permissions.canDeleteUser || role === 'admin' || role === 'moderator') && (
            <div className="bg-[#111111] border border-red-500/10 rounded-2xl shadow-2xl flex flex-col flex-1 min-h-0">
              <div className="p-4 border-b border-white/5 flex items-center justify-between">
                <h3 className="font-bold text-white flex items-center gap-2"><ShieldAlert className="w-4 h-4 text-red-500" /> Moderation Controls</h3>
                {profile.status === 'suspended' ? (
                  <button onClick={() => performAction('unsuspended')} disabled={actionLoading} className="bg-green-600 hover:bg-green-500 text-white px-3 py-1.5 rounded text-xs font-bold flex items-center gap-1 transition-colors">
                    <UserCheck className="w-3 h-3" /> Restore
                  </button>
                ) : (
                  <button onClick={() => performAction('suspended')} disabled={actionLoading} className="bg-red-600 hover:bg-red-500 text-white px-3 py-1.5 rounded text-xs font-bold flex items-center gap-1 transition-colors">
                    <UserX className="w-3 h-3" /> Suspend
                  </button>
                )}
              </div>
              
              <div className="p-4 flex-1 flex flex-col">
                <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                  <History className="w-3 h-3" /> Audit Timeline
                </h4>
                <div className="flex-1 overflow-y-auto pr-2 space-y-3 mb-4 min-h-[100px]">
                  {moderationLogs.length === 0 ? (
                    <div className="text-xs text-gray-600 italic">Clean record. No logs found.</div>
                  ) : moderationLogs.map(log => (
                    <div key={log.id} className="relative pl-3 border-l-2 border-white/10 py-0.5">
                      <div className="absolute -left-[5px] top-1.5 w-2 h-2 rounded-full bg-gray-500"></div>
                      <div className="flex items-center gap-2 text-xs mb-0.5">
                        <span className="font-bold text-white">
                          {log.action === 'suspended' ? 'Suspended' : log.action === 'unsuspended' ? 'Restored' : 'Note Added'}
                        </span>
                        <span className="text-gray-500">{new Date(log.created_at).toLocaleDateString()}</span>
                      </div>
                      {log.reason && <div className="text-xs text-gray-400 italic">"{log.reason}"</div>}
                    </div>
                  ))}
                </div>
                
                <div className="mt-auto pt-3 border-t border-white/5">
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="Add an internal note..."
                      className="flex-1 bg-[#1a1a1a] border border-white/10 rounded px-3 py-2 text-xs text-white focus:border-neon-green outline-none"
                    />
                    <button 
                      onClick={() => performAction('note_added')} 
                      disabled={!noteText.trim() || actionLoading}
                      className="bg-white hover:bg-gray-200 text-black px-3 rounded text-xs font-bold transition-colors disabled:opacity-50"
                    >
                      <MessageSquare className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Scan History */}
        <div className="lg:col-span-2 bg-[#111111] border border-white/5 rounded-2xl shadow-2xl flex flex-col min-h-0">
          <div className="p-6 border-b border-white/5 flex items-center justify-between">
            <h3 className="font-bold text-white flex items-center gap-2"><Activity className="w-5 h-5 text-neon-green" /> Scan History</h3>
            <div className="text-xs text-gray-500 font-medium bg-[#1a1a1a] px-3 py-1 rounded-full border border-white/10">
              Total Evaluated: {totalScans}
            </div>
          </div>
          
          <div className="flex-1 overflow-auto p-4">
            <div className="space-y-3">
              {purchases.length === 0 ? (
                <div className="text-center py-16 text-gray-500">
                  <Activity className="w-12 h-12 mx-auto opacity-20 mb-3" />
                  <p>No scans recorded yet.</p>
                </div>
              ) : purchases.map(purchase => {
                const isRejected = purchase.status === 'rejected';
                return (
                  <div key={purchase.id} className="bg-[#1a1a1a] border border-white/5 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${isRejected ? 'bg-red-500/10 text-red-500' : 'bg-neon-green/10 text-neon-green'}`}>
                        {isRejected ? <Ban className="w-5 h-5" /> : <CheckCircle className="w-5 h-5" />}
                      </div>
                      <div>
                        <h4 className="font-bold text-white text-sm">{purchase.item_name}</h4>
                        <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
                          <span className="flex items-center gap-1"><Tag className="w-3 h-3" /> {purchase.category || 'Misc'}</span>
                          <span>•</span>
                          <span>{new Date(purchase.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="text-left sm:text-right">
                      <div className="text-lg font-black text-white whitespace-nowrap">
                        {purchase.original_currency || 'USD'} {purchase.price?.toLocaleString()}
                      </div>
                      {purchase.base_price_usd && purchase.original_currency !== 'USD' && (
                        <div className="text-[10px] text-gray-500 font-medium">
                          ≈ ${Number(purchase.base_price_usd).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
