import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { apiClient } from '../../services/apiClient.ts';

export const AdminPanel: React.FC = () => {
  const [data, setData] = useState<Awaited<ReturnType<typeof apiClient.getAdminOverview>> | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getAdminOverview();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load developer diagnostics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="flex-1 overflow-y-auto bg-white dark:bg-[#070911] p-4 sm:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-5">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-[#EAF0FA]">
              Developer Console
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-[#8E9BB2]">
              Protected runtime telemetry, model status, and error diagnostics.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]/60"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>

        {loading && <p className="text-sm text-slate-500">Loading diagnostics...</p>}
        {error && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300">
            {error}
          </div>
        )}

        {data && (
          <div className="space-y-6">
            {/* Metrics Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10">
                <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">Total Requests</p>
                <p className="mt-1 text-2xl font-mono font-semibold text-slate-900 dark:text-[#EAF0FA]">
                  {data.metrics.totalRequests}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10">
                <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">Errors Logged</p>
                <p className="mt-1 text-2xl font-mono font-semibold text-rose-400">
                  {data.metrics.errorCount}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10">
                <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">Avg Latency</p>
                <p className="mt-1 text-2xl font-mono font-semibold text-[#77DDF7]">
                  {data.metrics.avgLatencyMs} ms
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10">
                <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">App Version</p>
                <p className="mt-1 text-2xl font-mono font-semibold text-[#B78CFF]">
                  {data.appVersion}
                </p>
              </div>
            </div>

            {/* Configuration & Model Breakdown */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="p-5 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-3">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-[#EAF0FA]">
                  Service Configuration
                </h2>
                <div className="divide-y divide-slate-200 dark:divide-white/10 text-xs font-mono">
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-500 dark:text-[#8E9BB2]">Gemini Secret</span>
                    <span className={data.configStatus.geminiConfigured ? 'text-[#77DDF7]' : 'text-rose-400'}>
                      {data.configStatus.geminiConfigured ? 'CONFIGURED' : 'MISSING'}
                    </span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-500 dark:text-[#8E9BB2]">Database Connection</span>
                    <span className={data.configStatus.databaseConnected ? 'text-[#77DDF7]' : 'text-rose-400'}>
                      {data.configStatus.databaseConnected ? 'CONNECTED' : 'ERROR'}
                    </span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-500 dark:text-[#8E9BB2]">Chat Model</span>
                    <span>{data.configStatus.activeDefaultModel}</span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-500 dark:text-[#8E9BB2]">TTS Model</span>
                    <span>{data.configStatus.ttsModel}</span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-500 dark:text-[#8E9BB2]">Transcribe Model</span>
                    <span>{data.configStatus.transcribeModel}</span>
                  </div>
                </div>
              </div>

              <div className="p-5 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-3">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-[#EAF0FA]">
                  Model Usage Distribution
                </h2>
                {data.modelBreakdown.length === 0 ? (
                  <p className="text-xs text-slate-500">No requests recorded yet.</p>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-white/10 text-xs font-mono">
                    {data.modelBreakdown.map((m) => (
                      <div key={m.model} className="py-2 flex justify-between">
                        <span>{m.model}</span>
                        <span className="text-[#B78CFF]">{m.count} calls</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Recent Error Logs */}
            <div className="p-5 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-[#EAF0FA]">
                Recent Error Logs
              </h2>
              {data.recentErrors.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                  No errors recorded.
                </p>
              ) : (
                <div className="space-y-2 text-xs font-mono">
                  {data.recentErrors.map((err) => (
                    <div
                      key={err.id}
                      className="p-3 rounded-lg bg-white dark:bg-[#070911] border border-rose-500/20 flex flex-col gap-1"
                    >
                      <div className="flex items-center justify-between text-rose-400">
                        <span>
                          {err.endpoint} · {err.model}
                        </span>
                        <span>{new Date(err.createdAt).toLocaleString()}</span>
                      </div>
                      <p className="text-slate-600 dark:text-[#8E9BB2] break-words">
                        {err.errorMessage || 'Unknown error'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
