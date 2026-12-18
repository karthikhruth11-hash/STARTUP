import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  Brain,
  CheckCircle2,
  Clock,
  Play,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Sparkles,
  Zap,
  Cpu,
  KeyRound,
  PlugZap
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';

export default function AdminAutomationHub() {
  const [hub, setHub] = useState(null);
  const [pulse, setPulse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [tickCountdown, setTickCountdown] = useState(10);
  const [ollamaUrl, setOllamaUrl] = useState('http://localhost:11434');
  const [ollamaModel, setOllamaModel] = useState('qwen2.5:3b');
  const [ollamaApiKeyInput, setOllamaApiKeyInput] = useState('');
  const [ollamaTestResult, setOllamaTestResult] = useState(null);

  const loadHub = useCallback(async () => {
    try {
      const [hubRes, pulseRes] = await Promise.all([
        apiRequest('/api/admin/automation/hub'),
        apiRequest('/api/automation/live-pulse')
      ]);
      setHub(hubRes);
      setPulse(pulseRes);
      if (hubRes?.ollama) {
        setOllamaUrl(hubRes.ollama.baseUrl || 'http://localhost:11434');
        setOllamaModel(hubRes.ollama.model || 'qwen2.5:3b');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHub();
  }, [loadHub]);

  // Per-second live countdown & continuous autonomous pulse refresh
  useEffect(() => {
    const t = setInterval(() => {
      setTickCountdown((prev) => {
        if (prev <= 1) {
          apiRequest('/api/automation/heartbeat-tick', { method: 'POST', body: '{}' })
            .then(() => loadHub())
            .catch(() => {});
          return hub?.settings?.heartbeat_seconds || 15;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [hub?.settings?.heartbeat_seconds, loadHub]);

  const handleUpdateSettings = async (patch) => {
    setBusy(true);
    setError('');
    try {
      const res = await apiRequest('/api/admin/automation/toggle', {
        method: 'POST',
        body: JSON.stringify(patch)
      });
      setHub(res);
      setNotice('Automation configuration saved and active immediately.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRunFullSweep = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await apiRequest('/api/admin/automation/tick', { method: 'POST', body: '{}' });
      setHub(res);
      setNotice(`Full Automation Sweep executed ${res.tickResult?.executedCount || 0} AI & ML workflows.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveOllamaConfig = async (e) => {
    if (e) e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const payload = {
        ollamaEnabled: true,
        ollamaBaseUrl: ollamaUrl.trim() || 'http://localhost:11434',
        ollamaModel: ollamaModel.trim() || 'qwen2.5:3b'
      };
      if (ollamaApiKeyInput.trim()) {
        payload.ollamaApiKey = ollamaApiKeyInput.trim();
      }
      const res = await apiRequest('/api/admin/automation/toggle', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      setHub(res);
      setOllamaApiKeyInput('');
      setNotice('Ollama Human-Like Chatbot configuration saved cleanly (API key encrypted at rest).');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleTestOllamaConnection = async () => {
    setBusy(true);
    setError('');
    setOllamaTestResult(null);
    try {
      const res = await apiRequest('/api/admin/automation/ollama-test', {
        method: 'POST',
        body: '{}'
      });
      setOllamaTestResult(res);
      if (res.ok) {
        setNotice(`Connected to Ollama (${res.baseUrl}) in ${res.latencyMs}ms — ${res.installedModels?.length || 0} model(s) detected.`);
      } else {
        setError(res.error || 'Could not reach Ollama endpoint.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-sm text-amber-200">Initializing Autonomous AI & ML Control Hub...</div>;
  }

  const settings = hub?.settings || {};
  const rules = hub?.rules || [];
  const mlLeads = hub?.mlLeads || [];
  const conciergeLogs = hub?.conciergeLogs || [];
  const recentRuns = hub?.recentRuns || [];

  return (
    <div className="kav-ent-compat space-y-6 text-slate-900">
      {/* Luxury Ivory & Gold Command Header */}
      <div className="bg-white border border-amber-300/60 rounded-2xl p-6 shadow-md flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-widest font-extrabold text-amber-700 flex items-center gap-1.5 mb-1">
            <Sparkles className="w-3.5 h-3.5" /> Continuous 24/7 AI, Machine Learning &amp; Platform Automation
          </div>
          <h2 className="text-2xl font-extrabold text-slate-900">
            Autonomous Platform Engine &amp; 24/7 Customer AI Architect
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Automatically explains KARVAN services when you are busy, scores every lead with ML, verifies payment queues, and optimizes SQLite continuously.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-extrabold flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-600 animate-pulse" />
            <span>Next Auto-Tick: {tickCountdown}s</span>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleRunFullSweep}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5 transition"
          >
            <Play className="w-3.5 h-3.5 text-amber-300" /> Run Full Automation Sweep Now
          </button>
          <button
            type="button"
            onClick={loadHub}
            className="px-3 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {error && <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">{error}</div>}
      {notice && <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">{notice}</div>}

      {/* Top KPI Strip & Founder Availability Control */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-amber-200 rounded-2xl p-4 shadow-sm">
          <div className="text-xs font-bold text-slate-500">Active Automations</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{pulse?.activeRulesCount ?? rules.filter((r) => r.enabled).length} / {rules.length}</div>
          <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">Total Executions: {pulse?.totalAutomationExecutions ?? 0}</div>
        </div>

        <div className="bg-white border border-amber-200 rounded-2xl p-4 shadow-sm">
          <div className="text-xs font-bold text-slate-500">24/7 AI Concierge Replies</div>
          <div className="text-2xl font-extrabold text-amber-700 mt-1">{conciergeLogs.length}</div>
          <div className="text-[11px] text-slate-600 mt-0.5">Auto-explains full platform &amp; pricing</div>
        </div>

        <div className="bg-white border border-amber-200 rounded-2xl p-4 shadow-sm">
          <div className="text-xs font-bold text-slate-500">ML-Scored Leads</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{mlLeads.length}</div>
          <div className="text-[11px] text-amber-700 font-semibold mt-0.5">HOT Leads: {mlLeads.filter((l) => l.priority_tier === 'HOT').length}</div>
        </div>

        <div className="bg-slate-900 text-white border border-amber-400/50 rounded-2xl p-4 shadow-sm space-y-2">
          <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5" /> Founder Presence Mode
          </div>
          <select
            value={settings.founder_availability || 'AUTO_WHEN_OFFLINE'}
            onChange={(e) => handleUpdateSettings({ founderAvailability: e.target.value })}
            className="w-full px-3 py-1.5 rounded-lg bg-slate-800 border border-amber-400/40 text-xs font-bold text-white"
          >
            <option value="AUTO_WHEN_OFFLINE">Auto-Respond When Founder Away</option>
            <option value="ALWAYS_AI_CO_PILOT">Always 24/7 AI Co-Pilot Instant Reply</option>
            <option value="FOUNDER_ONLINE">Founder Direct Priority</option>
          </select>
        </div>
      </div>

      {/* Ollama Human-Like AI Concierge Configuration & API Key Vault */}
      <form onSubmit={handleSaveOllamaConfig} className="bg-white border border-amber-300/70 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Cpu className="w-4 h-4 text-amber-600" /> Ollama Human-Like Chatbot Engine (`http://localhost:11434` / Cloud API)
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Powers natural multi-turn human conversation inside your AI Concierge. API keys are encrypted with AES-256-GCM on the backend and never exposed to browsers.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleUpdateSettings({ ollamaEnabled: !(hub?.ollama?.enabled ?? true) })}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold ${
                (hub?.ollama?.enabled ?? true) ? 'bg-emerald-600 text-white' : 'bg-slate-300 text-slate-700'
              }`}
            >
              {(hub?.ollama?.enabled ?? true) ? 'OLLAMA ACTIVE' : 'OLLAMA PAUSED'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleTestOllamaConnection}
              className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition"
            >
              <PlugZap className="w-3.5 h-3.5 text-amber-300" /> Test Connection
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="block space-y-1 text-xs">
            <span className="font-bold text-slate-700">Ollama Host / Cloud URL</span>
            <input
              type="text"
              value={ollamaUrl}
              onChange={(e) => setOllamaUrl(e.target.value)}
              placeholder="http://localhost:11434 or https://ollama.com"
              className="w-full px-3 py-2 rounded-xl border border-amber-300/80 bg-amber-50/20 text-slate-900 font-mono text-xs"
            />
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-bold text-slate-700">Model Name</span>
            <input
              type="text"
              value={ollamaModel}
              onChange={(e) => setOllamaModel(e.target.value)}
              placeholder="qwen2.5:3b"
              className="w-full px-3 py-2 rounded-xl border border-amber-300/80 bg-amber-50/20 text-slate-900 font-mono text-xs"
            />
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-bold text-slate-700 inline-flex items-center gap-1">
              <KeyRound className="w-3.5 h-3.5 text-amber-700" /> Ollama API Key {hub?.ollama?.hasApiKey ? `(Saved: ${hub.ollama.maskedApiKey})` : '(Optional for localhost)'}
            </span>
            <div className="flex gap-2">
              <input
                type="password"
                value={ollamaApiKeyInput}
                onChange={(e) => setOllamaApiKeyInput(e.target.value)}
                placeholder={hub?.ollama?.hasApiKey ? 'Enter new key to replace saved key' : 'Paste Ollama API key'}
                className="flex-1 px-3 py-2 rounded-xl border border-amber-300/80 bg-amber-50/20 text-slate-900 text-xs"
              />
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shrink-0"
              >
                Save
              </button>
            </div>
          </label>
        </div>

        {hub?.ollama?.hasApiKey && (
          <div className="flex items-center justify-between text-[11px] text-slate-600 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
            <span>Active key source: <strong>{hub.ollama.keySource}</strong> ({hub.ollama.maskedApiKey})</span>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleUpdateSettings({ clearOllamaApiKey: true })}
              className="text-rose-700 font-bold hover:underline"
            >
              Remove Saved Key
            </button>
          </div>
        )}

        {ollamaTestResult && (
          <div className={`p-3 rounded-xl border text-xs ${ollamaTestResult.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'}`}>
            {ollamaTestResult.ok ? (
              <div className="space-y-1.5">
                <div className="font-bold">
                  Ollama Online ({ollamaTestResult.baseUrl}) • {ollamaTestResult.latencyMs}ms
                </div>
                {Array.isArray(ollamaTestResult.installedModels) && ollamaTestResult.installedModels.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold">Available models (click to select):</span>
                    {ollamaTestResult.installedModels.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setOllamaModel(m)}
                        className="px-2 py-0.5 rounded-md bg-white border border-emerald-300 font-mono text-[11px] hover:bg-emerald-100"
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div>Connection check failed: {ollamaTestResult.error}</div>
            )}
          </div>
        )}
      </form>

      {/* 7 Autonomous Rules Grid */}
      <div className="bg-white border border-amber-200 rounded-2xl p-6 shadow-sm space-y-4">
        <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
          <Zap className="w-4 h-4 text-amber-600" /> Every-Second &amp; Every-Minute Automation Pipelines
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {rules.map((r) => (
            <div key={r.id} className={`p-4 rounded-xl border transition ${r.enabled ? 'bg-amber-50/40 border-amber-300/70' : 'bg-slate-50 border-slate-200 opacity-75'}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="px-2 py-0.5 rounded bg-slate-900 text-amber-300 text-[10px] font-extrabold">{r.category}</span>
                  <div className="font-bold text-sm text-slate-900 mt-1">{r.name}</div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleUpdateSettings({ ruleId: r.id, enabled: !r.enabled })}
                  className={`px-3 py-1 rounded-lg text-xs font-extrabold ${r.enabled ? 'bg-emerald-600 text-white' : 'bg-slate-300 text-slate-700'}`}
                >
                  {r.enabled ? 'ACTIVE' : 'PAUSED'}
                </button>
              </div>
              <p className="text-xs text-slate-600 mt-1.5">{r.description}</p>
              <div className="mt-3 pt-2.5 border-t border-amber-200/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                <span>Runs: <strong>{r.run_count}</strong> • Last: <strong>{r.last_run_at ? new Date(r.last_run_at).toLocaleTimeString() : 'Never'}</strong></span>
                <label className="inline-flex items-center gap-1 font-semibold">
                  <Clock className="w-3 h-3 text-amber-700" />
                  <select
                    value={r.interval_seconds}
                    onChange={(e) => handleUpdateSettings({ ruleId: r.id, intervalSeconds: Number(e.target.value) })}
                    className="px-1.5 py-0.5 rounded border border-amber-300 bg-white text-slate-900 text-[11px] font-bold"
                  >
                    <option value={5}>Every 5s</option>
                    <option value={10}>Every 10s</option>
                    <option value={15}>Every 15s</option>
                    <option value={30}>Every 30s</option>
                    <option value={60}>Every 1m</option>
                    <option value={300}>Every 5m</option>
                  </select>
                </label>
              </div>
              {r.last_result && <div className="mt-1.5 text-[11px] text-amber-900 font-medium">{r.last_result}</div>}
            </div>
          ))}
        </div>
      </div>

      {/* ML Lead Scores & AI Concierge Conversations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-amber-200 rounded-2xl p-6 shadow-sm space-y-3">
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Brain className="w-4 h-4 text-amber-600" /> Machine Learning Lead Priority Rankings
          </h3>
          {mlLeads.length ? mlLeads.map((l) => (
            <div key={l.id} className="p-3.5 rounded-xl bg-amber-50/35 border border-amber-200 text-xs flex items-center justify-between gap-3">
              <div>
                <div className="font-bold text-slate-900">{l.lead_name || 'Visitor'} <span className="text-slate-500 font-normal">({l.lead_email || l.source_type})</span></div>
                <div className="text-slate-600 mt-0.5">{l.predicted_domain} &rarr; Plan: <strong>{l.recommended_package}</strong></div>
              </div>
              <div className="text-right shrink-0">
                <span className={`px-2 py-0.5 rounded font-extrabold text-[10px] ${l.priority_tier === 'HOT' ? 'bg-amber-600 text-white' : 'bg-slate-800 text-white'}`}>
                  {l.priority_tier} ({l.ml_score}/100)
                </span>
                <div className="text-[11px] text-emerald-700 font-bold mt-1">₹{Number(l.estimated_value_inr || 0).toLocaleString('en-IN')}</div>
              </div>
            </div>
          )) : <div className="text-xs text-slate-500">No leads scored yet. New enquiries and chats are auto-scored in real time.</div>}
        </div>

        <div className="bg-white border border-amber-200 rounded-2xl p-6 shadow-sm space-y-3">
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Bot className="w-4 h-4 text-amber-600" /> 24/7 AI Concierge Interactions &amp; Execution Log
          </h3>
          <div className="max-h-72 overflow-y-auto space-y-2.5 pr-1">
            {conciergeLogs.map((c) => (
              <div key={c.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="flex justify-between font-bold text-slate-900">
                  <span>{c.customer_name} • {c.detected_intent}</span>
                  <span className="text-amber-700">ML Conf: {Math.round(Number(c.ml_confidence || 0) * 100)}%</span>
                </div>
                <div className="text-slate-600">Asked: &ldquo;{c.user_message}&rdquo;</div>
              </div>
            ))}
            {recentRuns.slice(0, 8).map((run) => (
              <div key={run.id} className="p-2.5 rounded-lg bg-emerald-50/50 border border-emerald-200 text-[11px] flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> {run.summary}
                </span>
                <span className="text-slate-500 shrink-0">{run.duration_ms}ms</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="p-3 rounded-xl bg-slate-900 text-amber-200 text-xs flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 shrink-0" />
        <span>Every automation runs deterministically inside authenticated boundaries with audit logging enabled.</span>
      </div>
    </div>
  );
}
