"use client";

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { usePermissions } from '@/hooks/usePermissions';
import { Bell, Send, Target, Eye, AlertTriangle, CheckCircle, Clock, Server, Play, Plus, Loader2 } from 'lucide-react';

const REGIONS = [
  { id: 'all', name: 'Global (All Users)' },
  { id: 'United States', name: 'United States' },
  { id: 'United Kingdom', name: 'United Kingdom' },
  { id: 'India', name: 'India' },
];

export default function BroadcastPage() {
  const { permissions, role } = usePermissions();
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Composer State
  const [composerOpen, setComposerOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [region, setRegion] = useState('all');
  const [secret, setSecret] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    fetchJobs();

    const channel = supabase.channel('broadcast_jobs_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'broadcast_jobs' }, () => {
        fetchJobs();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const fetchJobs = async () => {
    const { data } = await supabase
      .from('broadcast_jobs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20);
    if (data) setJobs(data);
    setLoading(false);
  };

  const handleNextStep = async () => {
    if (step === 1) {
      if (!title || !message) return;
      if (!draftId) {
        const { data, error } = await supabase.from('broadcast_jobs').insert({
          title, message, status: 'draft', target_audience: { region }
        }).select().single();
        if (data) setDraftId(data.id);
      } else {
        await supabase.from('broadcast_jobs').update({ title, message }).eq('id', draftId);
      }
      setStep(2);
    } else if (step === 2) {
      await supabase.from('broadcast_jobs').update({ target_audience: { region } }).eq('id', draftId);
      setStep(3);
    } else if (step === 3) {
      setStep(4);
    }
  };

  const handleDispatch = async () => {
    if (!draftId || !secret) return;
    setSending(true);
    
    // Mark as queuing
    await supabase.from('broadcast_jobs').update({ status: 'queuing' }).eq('id', draftId);
    
    // Trigger worker API
    try {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const res = await fetch(`${supabaseUrl}/functions/v1/send-notifications`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret, job_id: draftId })
      });
      
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Worker failed');
      
      // Log audit
      const { data: { session } } = await supabase.auth.getSession();
      await supabase.from('audit_logs').insert({
        action: 'broadcast_dispatched',
        target_id: draftId,
        details: { region }
      });

      setComposerOpen(false);
      resetComposer();
    } catch (err) {
      alert(`Dispatch failed: ${err}`);
      await supabase.from('broadcast_jobs').update({ status: 'failed' }).eq('id', draftId);
    } finally {
      setSending(false);
    }
  };

  const resetComposer = () => {
    setStep(1); setDraftId(null); setTitle(''); setMessage(''); setRegion('all'); setSecret('');
  };

  if (!permissions.canBroadcast) {
    return <div className="p-8 text-white">Access Denied. You do not have permission to broadcast.</div>;
  }

  return (
    <div className="p-8 max-w-7xl mx-auto w-full font-sans">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white">Broadcast Engine</h1>
          <p className="text-sm text-gray-500 mt-1">Manage global push notification queues.</p>
        </div>
        <button 
          onClick={() => { resetComposer(); setComposerOpen(true); }}
          className="bg-white hover:bg-gray-200 text-black px-4 py-2 rounded-md font-bold text-sm transition-colors flex items-center gap-2 shadow-lg"
        >
          <Plus className="w-4 h-4" /> New Broadcast
        </button>
      </div>

      {/* Composer Modal Overlay */}
      {composerOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111111] border border-white/10 rounded-xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]">
            
            <div className="flex border-b border-white/10 text-xs font-bold uppercase tracking-wider text-gray-500 bg-[#0a0a0a]">
              {[1, 2, 3, 4].map(s => (
                <div key={s} className={`flex-1 py-3 px-4 text-center transition-colors ${step === s ? 'text-neon-green border-b-2 border-neon-green bg-[#111111]' : (step > s ? 'text-gray-300' : '')}`}>
                  Step {s}: {s===1 ? 'Content' : s===2 ? 'Audience' : s===3 ? 'Preview' : 'Dispatch'}
                </div>
              ))}
            </div>

            <div className="p-8 overflow-auto flex-1">
              {step === 1 && (
                <div className="space-y-6 animate-in fade-in">
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Title</label>
                    <input type="text" value={title} onChange={e => setTitle(e.target.value)} className="w-full bg-[#1a1a1a] border border-white/10 rounded-md px-4 py-3 text-white focus:outline-none focus:border-neon-green" placeholder="e.g. Big Update!" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Message</label>
                    <textarea value={message} onChange={e => setMessage(e.target.value)} className="w-full bg-[#1a1a1a] border border-white/10 rounded-md px-4 py-3 text-white focus:outline-none focus:border-neon-green h-32 resize-none" placeholder="Keep it concise..." />
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-6 animate-in fade-in slide-in-from-right-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Target Audience Segment</label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {REGIONS.map(r => (
                        <button key={r.id} onClick={() => setRegion(r.id)} className={`p-4 rounded-lg border text-left transition-all ${region === r.id ? 'bg-neon-green/10 border-neon-green text-neon-green' : 'bg-[#1a1a1a] border-white/5 text-gray-400 hover:border-white/20'}`}>
                          <div className="font-bold">{r.name}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="flex justify-center py-8 animate-in fade-in zoom-in-95">
                  <div className="w-80 bg-black border border-white/20 rounded-[3rem] p-4 shadow-2xl relative">
                    <div className="w-32 h-6 bg-black absolute top-0 left-1/2 -translate-x-1/2 rounded-b-3xl"></div>
                    <div className="mt-12 bg-white/10 backdrop-blur-md rounded-2xl p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-5 h-5 rounded bg-neon-green flex items-center justify-center text-[10px] text-black font-black">W?</div>
                        <span className="text-xs font-medium text-white/70">Worth It? • now</span>
                      </div>
                      <div className="font-bold text-white text-sm leading-tight mb-1">{title}</div>
                      <div className="text-sm text-white/80 leading-snug">{message}</div>
                    </div>
                  </div>
                </div>
              )}

              {step === 4 && (
                <div className="space-y-6 animate-in fade-in">
                  <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-6">
                    <AlertTriangle className="w-8 h-8 text-red-500 mb-4" />
                    <h3 className="font-bold text-red-500 text-lg mb-2">Authorize Dispatch</h3>
                    <p className="text-red-400/80 text-sm mb-6">You are about to queue a push notification targeting <strong>{REGIONS.find(r => r.id === region)?.name}</strong>. This cannot be undone.</p>
                    <input type="password" value={secret} onChange={e => setSecret(e.target.value)} className="w-full bg-black border border-red-500/50 rounded-md px-4 py-3 text-white focus:outline-none focus:border-red-500" placeholder="Admin Secret Key" />
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-white/10 bg-[#0a0a0a] flex justify-between">
              <button onClick={() => setComposerOpen(false)} className="px-6 py-2 rounded text-sm font-bold text-gray-500 hover:text-white">Cancel</button>
              {step < 4 ? (
                <button onClick={handleNextStep} disabled={step === 1 && (!title || !message)} className="bg-white text-black px-8 py-2 rounded text-sm font-bold hover:bg-gray-200 disabled:opacity-50">Next</button>
              ) : (
                <button onClick={handleDispatch} disabled={!secret || sending} className="bg-red-600 text-white px-8 py-2 rounded text-sm font-bold flex items-center gap-2 hover:bg-red-500 disabled:opacity-50">
                  {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />} Dispatch Queue
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Jobs Queue Table */}
      <div className="bg-[#111111] border border-white/5 rounded-xl shadow-2xl overflow-hidden">
        <table className="w-full text-left border-collapse text-sm">
          <thead className="bg-[#1a1a1a] border-b border-white/5">
            <tr>
              <th className="px-6 py-3 font-semibold text-gray-400">Content</th>
              <th className="px-6 py-3 font-semibold text-gray-400">Target</th>
              <th className="px-6 py-3 font-semibold text-gray-400">Metrics</th>
              <th className="px-6 py-3 font-semibold text-gray-400">Status</th>
              <th className="px-6 py-3 font-semibold text-gray-400 text-right">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {loading ? (
              <tr><td colSpan={5} className="px-6 py-12 text-center text-gray-500">Loading queue...</td></tr>
            ) : jobs.length === 0 ? (
              <tr><td colSpan={5} className="px-6 py-12 text-center text-gray-500">No broadcasts found.</td></tr>
            ) : jobs.map(job => (
              <tr key={job.id} className="hover:bg-white/[0.02]">
                <td className="px-6 py-4">
                  <div className="font-medium text-white">{job.title}</div>
                  <div className="text-xs text-gray-500 truncate max-w-xs">{job.message}</div>
                </td>
                <td className="px-6 py-4">
                  <span className="px-2 py-1 rounded bg-[#1a1a1a] border border-white/10 text-xs font-mono text-gray-400">
                    {job.target_audience?.region || 'all'}
                  </span>
                </td>
                <td className="px-6 py-4">
                  {job.status === 'sent' || job.status === 'failed' || job.status === 'partial_failure' ? (
                    <div className="flex items-center gap-3 text-xs">
                      <span className="text-neon-green">{job.metrics?.success || 0} sent</span>
                      {job.metrics?.failed > 0 && <span className="text-red-500">{job.metrics.failed} failed</span>}
                    </div>
                  ) : <span className="text-gray-600">-</span>}
                </td>
                <td className="px-6 py-4">
                  <StatusBadge status={job.status} />
                </td>
                <td className="px-6 py-4 text-right text-xs text-gray-500">
                  {new Date(job.created_at).toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: any = {
    draft: 'bg-gray-500/10 text-gray-400 border-gray-500/20',
    queuing: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20 animate-pulse',
    sending: 'bg-blue-500/10 text-blue-400 border-blue-500/20 animate-pulse',
    sent: 'bg-neon-green/10 text-neon-green border-neon-green/20',
    failed: 'bg-red-500/10 text-red-500 border-red-500/20',
    partial_failure: 'bg-orange-500/10 text-orange-500 border-orange-500/20',
  };
  const css = styles[status] || styles.draft;
  
  return (
    <span className={`px-2 py-1 rounded-md text-[10px] font-black uppercase tracking-widest border ${css}`}>
      {status.replace('_', ' ')}
    </span>
  );
}
