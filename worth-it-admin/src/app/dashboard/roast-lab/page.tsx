"use client";

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { Search, Plus, Save, Play, Edit3, Trash2, Shield, Activity, Filter, CheckCircle2, XCircle } from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';

export default function RoastLab() {
  const { permissions, role } = usePermissions();
  const [templates, setTemplates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  
  // Editor State
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({ name: '', prompt_content: '', category: 'Savage', is_active: true });
  const [saving, setSaving] = useState(false);
  
  // Preview State
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewResult, setPreviewResult] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    const { data } = await supabase
      .from('roast_templates')
      .select('*')
      .order('usage_count', { ascending: false });
    if (data) setTemplates(data);
    setLoading(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      let result;
      if (editingId) {
        result = await supabase.from('roast_templates').update({
          ...formData,
          updated_at: new Date().toISOString()
        }).eq('id', editingId);
        
        await supabase.from('audit_logs').insert({
          action: 'roast_template_updated',
          target_id: editingId,
          details: { name: formData.name }
        });
      } else {
        result = await supabase.from('roast_templates').insert(formData);
        
        await supabase.from('audit_logs').insert({
          action: 'roast_template_created',
          target_id: 'new',
          details: { name: formData.name }
        });
      }
      
      if (result.error) throw result.error;
      
      setEditorOpen(false);
      fetchTemplates();
    } catch (err) {
      console.error(err);
      alert('Failed to save template.');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (id: string, currentStatus: boolean) => {
    try {
      await supabase.from('roast_templates').update({ is_active: !currentStatus }).eq('id', id);
      await supabase.from('audit_logs').insert({
        action: 'roast_template_status_toggled',
        target_id: id,
        details: { new_status: !currentStatus }
      });
      fetchTemplates();
    } catch (err) {
      console.error(err);
    }
  };

  const handlePreview = async () => {
    setPreviewLoading(true);
    // Simulate AI delay and response since we don't have direct OpenAI access here
    setTimeout(() => {
      const responses = [
        "Oh, you bought another coffee? Your financial future is crying right now.",
        "That's a nice gadget. Too bad it's worth exactly 14 hours of your miserable job.",
        "Gen-Z translation: Big yikes on that spending bestie.",
        "Your future self just called. They hate you."
      ];
      setPreviewResult(responses[Math.floor(Math.random() * responses.length)]);
      setPreviewLoading(false);
    }, 1500);
  };

  const filteredTemplates = templates.filter(t => 
    t.name.toLowerCase().includes(search.toLowerCase()) || 
    t.category.toLowerCase().includes(search.toLowerCase())
  );

  const totalUses = templates.reduce((sum, t) => sum + (t.usage_count || 0), 0);

  if (!permissions.canAssignRoles && role !== 'admin') {
    return <div className="p-8 text-white">Access Denied. You need higher privileges to access the Roast Lab CMS.</div>;
  }

  return (
    <div className="p-8 max-w-7xl mx-auto w-full font-sans">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-8 gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white flex items-center gap-2">
            Roast Lab <span className="bg-neon-green text-black text-[10px] px-2 py-0.5 rounded-full uppercase">CMS Engine</span>
          </h1>
          <p className="text-sm text-gray-500 mt-1">Manage AI prompt templates, versioning, and engagement analytics.</p>
        </div>
        
        <div className="flex items-center gap-4 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="text"
              placeholder="Search templates..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[#111111] border border-white/10 rounded-md py-2 pl-9 pr-4 text-sm text-white focus:outline-none focus:border-neon-green"
            />
          </div>
          <button 
            onClick={() => { 
              setEditingId(null); 
              setFormData({ name: '', prompt_content: '', category: 'Savage', is_active: true }); 
              setEditorOpen(true); 
            }}
            className="bg-neon-green text-black px-4 py-2 rounded-md font-bold text-sm transition-colors flex items-center gap-2 shadow-[0_0_15px_rgba(57,255,20,0.2)] hover:shadow-[0_0_25px_rgba(57,255,20,0.4)] whitespace-nowrap"
          >
            <Plus className="w-4 h-4" /> New Template
          </button>
        </div>
      </div>

      {/* Analytics Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-[#111111] border border-white/5 rounded-xl p-5 shadow-lg">
          <div className="flex items-center gap-3 text-gray-400 mb-2">
            <Activity className="w-5 h-5 text-neon-green" />
            <span className="font-semibold text-sm">Total AI Generations</span>
          </div>
          <div className="text-3xl font-black text-white">{totalUses.toLocaleString()}</div>
        </div>
        <div className="bg-[#111111] border border-white/5 rounded-xl p-5 shadow-lg">
          <div className="flex items-center gap-3 text-gray-400 mb-2">
            <Filter className="w-5 h-5 text-blue-400" />
            <span className="font-semibold text-sm">Most Used Category</span>
          </div>
          <div className="text-3xl font-black text-white">
            {templates.length > 0 ? templates[0].category : 'N/A'}
          </div>
        </div>
        <div className="bg-[#111111] border border-white/5 rounded-xl p-5 shadow-lg">
          <div className="flex items-center gap-3 text-gray-400 mb-2">
            <Shield className="w-5 h-5 text-purple-400" />
            <span className="font-semibold text-sm">Active Templates</span>
          </div>
          <div className="text-3xl font-black text-white">
            {templates.filter(t => t.is_active).length} / {templates.length}
          </div>
        </div>
      </div>

      {/* CMS Table */}
      <div className="bg-[#111111] rounded-xl border border-white/5 overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-400">
            <thead className="text-xs uppercase bg-[#0a0a0a] text-gray-500 border-b border-white/5">
              <tr>
                <th className="px-6 py-4 font-bold">Template Name</th>
                <th className="px-6 py-4 font-bold">Category</th>
                <th className="px-6 py-4 font-bold">Usage Count</th>
                <th className="px-6 py-4 font-bold">Status</th>
                <th className="px-6 py-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="px-6 py-8 text-center"><Activity className="w-6 h-6 animate-spin mx-auto text-neon-green" /></td></tr>
              ) : filteredTemplates.length === 0 ? (
                <tr><td colSpan={5} className="px-6 py-8 text-center">No templates found.</td></tr>
              ) : (
                filteredTemplates.map((t) => (
                  <tr key={t.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                    <td className="px-6 py-4 font-medium text-white">{t.name}</td>
                    <td className="px-6 py-4">
                      <span className="bg-white/10 px-2 py-1 rounded text-xs">{t.category}</span>
                    </td>
                    <td className="px-6 py-4">{t.usage_count?.toLocaleString() || 0}</td>
                    <td className="px-6 py-4">
                      <button onClick={() => toggleStatus(t.id, t.is_active)} className={`flex items-center gap-1.5 px-2 py-1 rounded text-xs font-bold transition-colors ${t.is_active ? 'bg-green-500/10 text-green-500 hover:bg-green-500/20' : 'bg-red-500/10 text-red-500 hover:bg-red-500/20'}`}>
                        {t.is_active ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                        {t.is_active ? 'Active' : 'Disabled'}
                      </button>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button 
                        onClick={() => { setEditingId(t.id); setFormData({ name: t.name, prompt_content: t.prompt_content, category: t.category, is_active: t.is_active }); setEditorOpen(true); }}
                        className="text-gray-400 hover:text-white transition-colors"
                      >
                        <Edit3 className="w-5 h-5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Editor Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111111] border border-white/10 rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-white/10 flex justify-between items-center bg-[#0a0a0a]">
              <h2 className="text-xl font-bold text-white">{editingId ? 'Edit Template' : 'New Template'}</h2>
              <button onClick={() => setEditorOpen(false)} className="text-gray-500 hover:text-white"><XCircle className="w-6 h-6" /></button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1 flex flex-col md:flex-row gap-6">
              
              <div className="flex-1 space-y-5">
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Template Name</label>
                  <input type="text" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full bg-[#1a1a1a] border border-white/10 rounded-md px-4 py-2.5 text-white focus:border-neon-green focus:outline-none" placeholder="e.g. Aggressive Financial Advisor" />
                </div>
                
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Category</label>
                  <select value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})} className="w-full bg-[#1a1a1a] border border-white/10 rounded-md px-4 py-2.5 text-white focus:border-neon-green focus:outline-none appearance-none">
                    <option value="Savage">Savage</option>
                    <option value="Gen-Z">Gen-Z</option>
                    <option value="Financial Advisor">Financial Advisor</option>
                    <option value="Disappointed Parent">Disappointed Parent</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2 flex justify-between">
                    <span>System Prompt</span>
                    <span className="text-[10px] text-gray-500">Supports markdown & variables</span>
                  </label>
                  <textarea 
                    value={formData.prompt_content} 
                    onChange={e => setFormData({...formData, prompt_content: e.target.value})} 
                    className="w-full bg-[#1a1a1a] border border-white/10 rounded-md px-4 py-3 text-white focus:border-neon-green focus:outline-none h-64 font-mono text-sm resize-none" 
                    placeholder="You are a sarcastic AI... Return JSON..."
                  />
                </div>
              </div>

              {/* Preview Sandbox */}
              <div className="w-full md:w-80 border border-white/10 rounded-lg bg-[#0a0a0a] flex flex-col">
                <div className="p-4 border-b border-white/10 flex justify-between items-center bg-[#111111] rounded-t-lg">
                  <span className="text-xs font-bold text-gray-400 uppercase">Preview Sandbox</span>
                  <button onClick={handlePreview} disabled={previewLoading} className="text-neon-green flex items-center gap-1 text-xs font-bold hover:text-white transition-colors disabled:opacity-50">
                    <Play className="w-3.5 h-3.5" /> RUN
                  </button>
                </div>
                <div className="p-4 flex-1 text-sm text-gray-300 relative overflow-y-auto min-h-[200px]">
                  {previewLoading ? (
                    <div className="absolute inset-0 flex items-center justify-center bg-[#0a0a0a]/80">
                      <Activity className="w-6 h-6 animate-spin text-neon-green" />
                    </div>
                  ) : previewResult ? (
                    <div className="bg-white/5 p-3 rounded-lg border border-white/10">{previewResult}</div>
                  ) : (
                    <div className="text-center text-gray-600 mt-10">Click Run to generate a test roast with this prompt.</div>
                  )}
                </div>
              </div>

            </div>

            <div className="p-6 border-t border-white/10 flex justify-end gap-3 bg-[#0a0a0a]">
              <button onClick={() => setEditorOpen(false)} className="px-4 py-2 text-sm font-bold text-gray-400 hover:text-white">Cancel</button>
              <button onClick={handleSave} disabled={saving || !formData.name || !formData.prompt_content} className="bg-neon-green text-black px-6 py-2 rounded-md font-bold text-sm shadow-[0_0_15px_rgba(57,255,20,0.2)] disabled:opacity-50 disabled:shadow-none flex items-center gap-2">
                {saving ? <Activity className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Template
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
