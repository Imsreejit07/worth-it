"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Activity, Ban, CheckCircle, Tag, UserCircle2 } from 'lucide-react';

export default function FeedPage() {
  const [purchases, setPurchases] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPurchases = async () => {
    const { data } = await supabase
      .from('purchases')
      .select(`*, profiles(name)`)
      .order('created_at', { ascending: false })
      .limit(100);
    if (data) setPurchases(data);
    setLoading(false);
  };

  useEffect(() => {
    fetchPurchases();

    // Subscribe to all purchase changes, and re-fetch to ensure joined profile data is included
    const subscription = supabase
      .channel('public:purchases_feed')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'purchases' }, () => {
        fetchPurchases();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(subscription);
    };
  }, []);

  return (
    <div className="p-8 max-w-5xl mx-auto w-full">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-neon-green/10 rounded-xl border border-neon-green/20">
            <Activity className="w-6 h-6 text-neon-green" />
          </div>
          <h1 className="text-3xl font-black tracking-tight">Live <span className="text-neon-green">Feed</span></h1>
        </div>
        {!loading && (
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neon-green bg-neon-green/10 px-3 py-1.5 rounded-full border border-neon-green/20">
            <Activity className="w-4 h-4 animate-pulse" />
            Live Sync Active
          </div>
        )}
      </div>

      <div className="space-y-4">
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="bg-card-bg border border-card-border p-4 rounded-xl flex items-center justify-between animate-pulse">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-lg bg-white/5" />
                <div className="space-y-2">
                  <div className="h-5 w-48 bg-white/5 rounded" />
                  <div className="h-4 w-32 bg-white/5 rounded" />
                </div>
              </div>
              <div className="space-y-2 text-right">
                <div className="h-6 w-20 bg-white/5 rounded ml-auto" />
                <div className="h-4 w-16 bg-white/5 rounded ml-auto" />
              </div>
            </div>
          ))
        ) : purchases.length === 0 ? (
          <div className="text-center p-16 bg-card-bg border border-card-border rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.5)]">
            <Activity className="w-12 h-12 text-gray-500 mx-auto mb-4 opacity-50" />
            <h3 className="text-xl font-bold text-white mb-2">Waiting for Activity</h3>
            <p className="text-gray-400">Real-time scans will appear here instantly.</p>
          </div>
        ) : (
          purchases.map((purchase) => {
            const isRejected = purchase.status === 'rejected';
            return (
              <div key={purchase.id} className="bg-card-bg border border-card-border p-5 rounded-2xl flex flex-col md:flex-row md:items-center justify-between shadow-[0_8px_30px_rgb(0,0,0,0.3)] hover:border-neon-green/30 transition-all duration-300 group">
                <div className="flex items-center gap-4 mb-4 md:mb-0">
                  <div className={`p-4 rounded-xl ${isRejected ? 'bg-red-500/10 text-red-500 border border-red-500/20' : 'bg-neon-green/10 text-neon-green border border-neon-green/20'}`}>
                    {isRejected ? <Ban className="w-6 h-6" /> : <CheckCircle className="w-6 h-6" />}
                  </div>
                  <div>
                    <h3 className="font-black text-lg text-white mb-1 group-hover:text-neon-green transition-colors">{purchase.item_name}</h3>
                    <div className="flex flex-wrap items-center gap-3 text-sm text-gray-400">
                      <div className="flex items-center gap-1.5">
                        <UserCircle2 className="w-4 h-4 opacity-50" />
                        <span className="text-gray-300 font-medium">{purchase.profiles?.name || 'Anonymous'}</span>
                      </div>
                      <span className="text-gray-600">•</span>
                      <div className="flex items-center gap-1.5">
                        <Tag className="w-4 h-4 opacity-50" />
                        <span className="text-gray-300">{purchase.category || 'Uncategorized'}</span>
                      </div>
                    </div>
                  </div>
                </div>
                
                <div className="text-left md:text-right flex md:flex-col items-center md:items-end justify-between md:justify-center border-t md:border-t-0 border-card-border pt-4 md:pt-0">
                  <div className="text-2xl font-black text-white">{purchase.original_currency || 'USD'} {purchase.price?.toLocaleString()}</div>
                  <div className={`text-xs font-black uppercase tracking-widest ${isRejected ? 'text-red-500' : 'text-neon-green'}`}>
                    {isRejected ? 'Avoided' : 'Bought'}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
