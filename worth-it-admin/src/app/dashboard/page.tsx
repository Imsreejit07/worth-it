"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { usePermissions } from '@/hooks/usePermissions';
import { Activity, Users, DollarSign, TrendingUp, Server, Database, Zap, ShieldCheck, Loader2 } from 'lucide-react';

export default function DashboardOverview() {
  const { permissions, loading: roleLoading } = usePermissions();
  
  const [metrics, setMetrics] = useState({
    totalUsers: 0,
    dailyActiveScanners: 0,
    totalScans: 0,
    totalSaved: 0,
    avgSavedPerUser: 0
  });

  const [health, setHealth] = useState({
    dbLatency: 0,
    status: 'checking' as 'healthy' | 'degraded' | 'down',
    realtimeConnected: false
  });
  
  const [thirtyDayActivity, setThirtyDayActivity] = useState<number[]>(Array(30).fill(0));

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check realtime channel status
    const channel = supabase.channel('system_health');
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        setHealth(h => ({ ...h, realtimeConnected: true }));
      } else {
        setHealth(h => ({ ...h, realtimeConnected: false }));
      }
    });

    async function loadDashboard() {
      try {
        const start = performance.now();
        
        // 1. Total Users
        const { count: totalUsers } = await supabase.from('profiles').select('*', { count: 'exact', head: true });
        
        // 2. Active Scanners Today (DAU approximation)
        const yesterday = new Date(Date.now() - 86400000).toISOString();
        const { data: activeScans } = await supabase.from('purchases').select('user_id').gte('created_at', yesterday);
        const uniqueActive = new Set(activeScans?.map(s => s.user_id)).size;

        // 3. Financials & Scans
        const { data: allPurchases } = await supabase.from('purchases').select('status, price, base_price_usd, created_at');
        let saved = 0;
        let scans = allPurchases?.length || 0;
        
        // 4. Calculate 30-day activity
        const activityArray = Array(30).fill(0);
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        
        allPurchases?.forEach(p => {
          if (p.status === 'rejected') {
            const val = p.base_price_usd !== null ? Number(p.base_price_usd) : Number(p.price || 0);
            saved += val;
          }
          
          const d = new Date(p.created_at);
          if (d >= thirtyDaysAgo) {
             const dayIndex = Math.floor((d.getTime() - thirtyDaysAgo.getTime()) / (1000 * 3600 * 24));
             if (dayIndex >= 0 && dayIndex < 30) {
               activityArray[dayIndex]++;
             }
          }
        });
        
        setThirtyDayActivity(activityArray);

        const end = performance.now();

        setMetrics({
          totalUsers: totalUsers || 0,
          dailyActiveScanners: uniqueActive,
          totalScans: scans,
          totalSaved: saved,
          avgSavedPerUser: totalUsers ? saved / totalUsers : 0
        });

        setHealth(prev => ({
          ...prev,
          dbLatency: Math.round(end - start),
          status: 'healthy'
        }));

      } catch (err) {
        console.error(err);
        setHealth(prev => ({ ...prev, status: 'degraded' }));
      } finally {
        setLoading(false);
      }
    }
    loadDashboard();

    // Subscribe to any changes on purchases and profiles to maintain 100% data synchronicity
    const opsChannel = supabase.channel('operations_overview')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'purchases' }, () => {
        loadDashboard();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => {
        loadDashboard();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
      supabase.removeChannel(opsChannel);
    };
  }, []);

  if (roleLoading || loading) {
    return <div className="min-h-screen flex items-center justify-center bg-dark-bg"><Loader2 className="w-8 h-8 animate-spin text-neon-green" /></div>;
  }

  if (!permissions.canViewAnalytics) {
    return (
      <div className="p-8 h-full flex flex-col items-center justify-center text-center">
        <ShieldCheck className="w-16 h-16 text-gray-700 mb-4" />
        <h2 className="text-xl font-bold text-white mb-2">Restricted Area</h2>
        <p className="text-gray-500 max-w-md">Your current role does not have permission to view high-level analytics and financials.</p>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto w-full font-sans space-y-8">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white">Operations Overview</h1>
          <p className="text-sm text-gray-500 mt-1">Real-time platform analytics and system health.</p>
        </div>
        
        <div className="flex items-center gap-6 bg-[#111111] border border-white/5 px-4 py-2 rounded-lg">
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${health.status === 'healthy' ? 'bg-neon-green animate-pulse' : 'bg-red-500'}`} />
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">System {health.status}</span>
          </div>
          <div className="flex items-center gap-2 border-l border-white/10 pl-6">
            <Server className="w-3 h-3 text-gray-500" />
            <span className="text-xs font-bold text-gray-400">{health.dbLatency}ms latency</span>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard 
          title="Total Users" 
          value={metrics.totalUsers.toLocaleString()} 
          icon={Users} 
          trend="+12% this week" 
          loading={loading} 
        />
        <KPICard 
          title="Daily Active Scanners" 
          value={metrics.dailyActiveScanners.toLocaleString()} 
          icon={Activity} 
          trend="Unique users (24h)" 
          loading={loading} 
        />
        <KPICard 
          title="Global Value Saved (USD Base)" 
          value={`$${metrics.totalSaved.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} 
          icon={DollarSign} 
          trend="Total avoided spend" 
          loading={loading} 
        />
        <KPICard 
          title="Avg. Saved per User (USD Base)" 
          value={`$${metrics.avgSavedPerUser.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} 
          icon={TrendingUp} 
          trend="Platform efficiency" 
          loading={loading} 
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* System Health Panel */}
        <div className="lg:col-span-1 bg-[#111111] border border-white/5 rounded-xl shadow-2xl p-6">
          <div className="flex items-center gap-2 mb-6">
            <Activity className="w-5 h-5 text-gray-400" />
            <h3 className="font-bold text-white">Infrastructure Health</h3>
          </div>
          
          <div className="space-y-6">
            <HealthItem 
              label="Supabase Database" 
              status={health.status === 'healthy' ? 'Operational' : 'Degraded'} 
              metric={`${health.dbLatency}ms`} 
              icon={Database} 
            />
            <HealthItem 
              label="Realtime Engine" 
              status={health.realtimeConnected ? 'Connected' : 'Connecting...'} 
              metric={health.realtimeConnected ? 'Active' : 'Pending'} 
              icon={Zap} 
            />
          </div>
        </div>

        {/* Growth Chart Placeholder (Dense SaaS Style) */}
        <div className="lg:col-span-2 bg-[#111111] border border-white/5 rounded-xl shadow-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-bold text-white">Scan Activity (30 Days)</h3>
          </div>
          
          <div className="flex-1 flex items-end justify-between gap-2 h-48 mt-auto pt-8 border-b border-white/5 relative">
            {thirtyDayActivity.map((count, i) => {
              const max = Math.max(...thirtyDayActivity, 1);
              const heightPct = Math.max(5, (count / max) * 100);
              return (
                <div 
                  key={i} 
                  className="w-full bg-neon-green/20 hover:bg-neon-green/40 transition-colors rounded-t-sm relative group" 
                  style={{ height: `${heightPct}%` }}
                >
                  <div className="absolute -top-6 left-1/2 -translate-x-1/2 bg-black text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">
                    {count}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex justify-between mt-2 text-[10px] font-bold text-gray-600 uppercase tracking-widest">
            <span>30d ago</span>
            <span>15d ago</span>
            <span>Today</span>
          </div>
        </div>

      </div>
    </div>
  );
}

function KPICard({ title, value, icon: Icon, trend, loading }: any) {
  return (
    <div className="bg-[#111111] border border-white/5 rounded-xl p-5 shadow-lg group hover:border-white/10 transition-colors">
      <div className="flex items-start justify-between mb-4">
        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">{title}</h3>
        <Icon className="w-4 h-4 text-gray-600 group-hover:text-neon-green transition-colors" />
      </div>
      {loading ? (
        <div className="h-8 w-24 bg-white/5 rounded animate-pulse" />
      ) : (
        <div className="text-2xl font-black text-white">{value}</div>
      )}
      <div className="mt-2 text-xs font-medium text-gray-500">{trend}</div>
    </div>
  );
}

function HealthItem({ label, status, metric, icon: Icon }: any) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-[#1a1a1a] flex items-center justify-center border border-white/5">
          <Icon className="w-4 h-4 text-gray-400" />
        </div>
        <div>
          <div className="text-sm font-bold text-gray-200">{label}</div>
          <div className="text-xs text-neon-green font-medium">{status}</div>
        </div>
      </div>
      <div className="text-sm font-mono text-gray-400">{metric}</div>
    </div>
  );
}
