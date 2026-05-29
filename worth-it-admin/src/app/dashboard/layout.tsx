"use client";

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { LayoutDashboard, Users, Activity, Bell, LogOut, Loader2, Menu, X, FlaskConical, ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { usePermissions } from '@/hooks/usePermissions';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [authLoading, setAuthLoading] = useState(true);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(true);
  const router = useRouter();
  const pathname = usePathname();
  const { role, loading: roleLoading, permissions } = usePermissions();

  useEffect(() => {
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.push('/');
      } else {
        setAuthLoading(false);
      }
    };
    checkUser();
  }, [router]);

  if (authLoading || roleLoading) {
    return <div className="min-h-screen flex items-center justify-center bg-dark-bg"><Loader2 className="w-8 h-8 animate-spin text-neon-green" /></div>;
  }

  const navItems = [
    { label: 'Overview', icon: LayoutDashboard, href: '/dashboard', show: true },
    { label: 'Users', icon: Users, href: '/dashboard/users', show: true },
    { label: 'Live Feed', icon: Activity, href: '/dashboard/feed', show: true },
    { label: 'Broadcast', icon: Bell, href: '/dashboard/broadcast', show: permissions.canBroadcast },
    { label: 'Roast Lab', icon: FlaskConical, href: '/dashboard/roast-lab', show: permissions.canAssignRoles || role === 'admin' },
    { label: 'Moderation', icon: ShieldAlert, href: '/dashboard/moderation', show: permissions.canDeleteUser || role === 'admin' || role === 'moderator' },
  ];

  return (
    <div className="min-h-screen flex bg-[#0a0a0a] text-gray-200 font-sans">
      
      {/* Mobile Topbar */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-16 bg-[#111111] border-b border-white/5 z-40 flex items-center justify-between px-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-neon-green flex items-center justify-center shadow-[0_0_10px_rgba(57,255,20,0.3)]">
            <span className="text-black font-black text-lg">W</span>
          </div>
          <h2 className="text-sm font-bold tracking-tight text-white leading-tight">Worth It?</h2>
        </div>
        <button onClick={() => setMobileMenuOpen(true)} className="text-white p-2">
          <Menu className="w-6 h-6" />
        </button>
      </div>

      {/* Sidebar - Enterprise Style */}
      <div className={`fixed inset-y-0 left-0 transform ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'} md:relative md:translate-x-0 transition-all duration-300 ease-in-out z-50 ${sidebarExpanded ? 'w-64' : 'w-20'} bg-[#111111] border-r border-white/5 flex flex-col shadow-2xl`}>
        
        {/* Mobile close button */}
        <button onClick={() => setMobileMenuOpen(false)} className="md:hidden absolute top-4 right-4 text-gray-400 hover:text-white">
          <X className="w-6 h-6" />
        </button>
        <div className={`p-4 border-b border-white/5 flex items-center h-[72px] ${sidebarExpanded ? 'justify-between' : 'justify-center'}`}>
          <div className={`flex items-center gap-3 overflow-hidden transition-all duration-300 ${sidebarExpanded ? 'w-auto opacity-100' : 'w-0 opacity-0'}`}>
            <div className="w-8 h-8 rounded-lg bg-neon-green flex items-center justify-center flex-shrink-0 shadow-[0_0_10px_rgba(57,255,20,0.3)]">
              <span className="text-black font-black text-lg">W</span>
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-tight text-white leading-tight whitespace-nowrap">Worth It?</h2>
              <div className="text-[10px] font-bold text-gray-500 uppercase tracking-widest leading-tight whitespace-nowrap">{role ? role.replace('_', ' ') : 'Ops'}</div>
            </div>
          </div>
          <button 
            onClick={() => setSidebarExpanded(!sidebarExpanded)} 
            className="hidden md:flex items-center justify-center w-8 h-8 text-gray-400 hover:text-white transition-colors"
          >
            <Menu className="w-6 h-6" />
          </button>
        </div>
        
        <div className="flex-1 py-6 flex flex-col gap-1 px-3">
          {navItems.filter(i => i.show).map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link key={item.href} href={item.href} onClick={() => setMobileMenuOpen(false)}>
                <div className={`flex items-center ${sidebarExpanded ? 'justify-start gap-3 px-3' : 'justify-center px-0'} py-3 md:py-2 rounded-md text-sm font-medium transition-all duration-200 ${isActive ? 'bg-white/10 text-white shadow-sm' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}>
                  <item.icon className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-neon-green' : 'opacity-70'}`} />
                  {sidebarExpanded && <span className="whitespace-nowrap">{item.label}</span>}
                </div>
              </Link>
            );
          })}
        </div>

        <div className="p-4 border-t border-white/5">
          <button 
            onClick={() => { 
              if (confirmLogout) {
                supabase.auth.signOut(); 
                router.push('/'); 
              } else {
                setConfirmLogout(true);
                setTimeout(() => setConfirmLogout(false), 3000);
              }
            }}
            className={`flex items-center ${sidebarExpanded ? 'justify-start gap-3 px-3' : 'justify-center px-0'} py-3 md:py-2 rounded-md text-sm font-medium transition-all w-full ${confirmLogout ? 'bg-red-500 text-white' : 'text-gray-400 hover:bg-red-500/10 hover:text-red-400'}`}
          >
            <LogOut className="w-5 h-5 flex-shrink-0" />
            {sidebarExpanded && <span className="whitespace-nowrap">{confirmLogout ? 'Confirm Log Out?' : 'Log Out'}</span>}
          </button>
        </div>
      </div>

      {/* Overlay for mobile */}
      {mobileMenuOpen && (
        <div 
          className="md:hidden fixed inset-0 bg-black/50 z-40"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Main Content */}
      <div className="flex-1 h-screen overflow-auto bg-[#0a0a0a] pt-16 md:pt-0">
        {children}
      </div>
    </div>
  );
}
