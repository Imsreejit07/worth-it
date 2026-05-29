"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '../lib/supabase';
import { LogIn, ShieldAlert, Eye, EyeOff } from 'lucide-react';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    // Force clear any corrupted tokens first
    await supabase.auth.signOut();

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password: password.trim(),
    });

    if (error) {
      setError(error.message);
      setLoading(false);
    } else {
      router.push('/dashboard');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-dark-bg p-4">
      <div className="max-w-md w-full bg-card-bg border border-card-border p-8 rounded-2xl shadow-2xl relative overflow-hidden">
        {/* Glow accent */}
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-neon-green to-transparent opacity-50" />
        
        <div className="text-center mb-8">
          <ShieldAlert className="w-12 h-12 text-neon-green mx-auto mb-4" />
          <h1 className="text-3xl font-black tracking-tight">Admin <span className="text-neon-green">Portal</span></h1>
          <p className="text-gray-400 mt-2 text-sm">Restricted access.</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Email</label>
            <input
              suppressHydrationWarning
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-dark-bg border border-card-border rounded-lg px-4 py-3 text-white focus:outline-none focus:border-neon-green transition-colors"
              placeholder="admin@worthit.com"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Password</label>
            <div className="relative">
              <input
                suppressHydrationWarning
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-dark-bg border border-card-border rounded-lg px-4 py-3 pr-12 text-white focus:outline-none focus:border-neon-green transition-colors"
                placeholder="••••••••"
                required
              />
              <button
                suppressHydrationWarning
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {error && <div className="text-red-500 text-sm font-semibold">{error}</div>}

          <button
            suppressHydrationWarning
            type="submit"
            disabled={loading}
            className="w-full bg-neon-green/10 text-neon-green border border-neon-green/30 hover:bg-neon-green/20 rounded-lg px-4 py-3 font-bold transition-all flex items-center justify-center gap-2 glow-box disabled:opacity-50"
          >
            {loading ? 'Authenticating...' : <><LogIn className="w-5 h-5" /> Login</>}
          </button>
        </form>
      </div>
    </div>
  );
}
