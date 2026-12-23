import React, { useState } from 'react';
import { Copy, Check, Laptop, Link2, ShieldOff, Unplug } from 'lucide-react';
import type { SkydiveCompanionPublic, SkydivePairingSessionPublic } from '../../types/skydive.ts';

interface SkydiveCompanionPanelProps {
  companions: SkydiveCompanionPublic[];
  pairing: SkydivePairingSessionPublic | null;
  activeCompanionConnected: boolean;
  onStartPairing: () => Promise<void>;
  onRevokeCompanion: (id: string) => Promise<void>;
  loading: boolean;
}

export const SkydiveCompanionPanel: React.FC<SkydiveCompanionPanelProps> = ({
  companions,
  pairing,
  activeCompanionConnected,
  onStartPairing,
  onRevokeCompanion,
  loading,
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const pairingSnippet = pairing
    ? `curl -X POST ${origin}/api/skydive/pair/complete -H "Content-Type: application/json" -d '{"code":"${pairing.code}","name":"My Desktop","platform":"windows"}'`
    : '';

  const copyText = async (value: string, target: 'code' | 'cmd') => {
    try {
      await navigator.clipboard.writeText(value);
      if (target === 'code') {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 1800);
      } else {
        setCopiedCmd(true);
        setTimeout(() => setCopiedCmd(false), 1800);
      }
    } catch {
      // ignore clipboard errors on restricted contexts
    }
  };

  return (
    <div className="rounded-xl border border-cyan-500/25 bg-slate-950/80 backdrop-blur-md p-4 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-xs font-mono uppercase tracking-[0.16em] text-cyan-300 flex items-center gap-2">
            <Laptop className="w-3.5 h-3.5" />
            Desktop Companion Bridge
          </h3>
          <p className="text-[11px] text-slate-400 mt-1">
            {activeCompanionConnected
              ? 'Your desktop companion is paired and streaming live telemetry.'
              : 'Android and web clients cannot control desktop apps until a Windows, macOS, or Linux companion is paired and connected.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onStartPairing()}
          disabled={loading}
          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium bg-cyan-500/15 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50 transition-colors"
        >
          <Link2 className="w-3.5 h-3.5" />
          Pair Desktop
        </button>
      </div>

      {pairing && (
        <div className="rounded-lg border border-cyan-400/35 bg-cyan-950/30 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] uppercase tracking-wider text-cyan-200/80">
              One-Time Pairing Code (10m expiry)
            </span>
            <button
              type="button"
              onClick={() => void copyText(pairing.code, 'code')}
              className="inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:text-cyan-100"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode ? 'Copied' : 'Copy'}
            </button>
          </div>
          <div className="text-2xl font-mono font-bold tracking-[0.28em] text-white">
            {pairing.code}
          </div>
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-cyan-500/20">
            <code className="text-[10px] text-slate-300 truncate font-mono flex-1">
              {pairingSnippet}
            </code>
            <button
              type="button"
              onClick={() => void copyText(pairingSnippet, 'cmd')}
              className="shrink-0 text-[10px] text-cyan-300 hover:text-white inline-flex items-center gap-1"
            >
              {copiedCmd ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              {copiedCmd ? 'Copied' : 'Copy Exchange'}
            </button>
          </div>
        </div>
      )}

      {companions.length === 0 ? (
        <div className="flex items-center gap-2.5 text-xs text-slate-400 py-2 border-t border-slate-800/80">
          <Unplug className="w-4 h-4 text-slate-500 shrink-0" />
          <span>No paired desktops yet. Use Dry-Run or Guide mode to preview safely without a companion.</span>
        </div>
      ) : (
        <div className="space-y-2 border-t border-slate-800/80 pt-3">
          {companions.map((cmp) => (
            <div
              key={cmp.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      cmp.connected ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]' : 'bg-slate-600'
                    }`}
                  />
                  <span className="text-xs font-medium text-white truncate">{cmp.name}</span>
                  <span className="text-[10px] font-mono uppercase text-slate-400">{cmp.platform}</span>
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                  {cmp.connected ? 'Connected live' : 'Offline'}
                  {cmp.screenWidth && cmp.screenHeight ? ` · ${cmp.screenWidth}x${cmp.screenHeight}` : ''}
                  {cmp.boundAppName ? ` · Bound: ${cmp.boundAppName}` : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void onRevokeCompanion(cmp.id)}
                title="Disconnect and revoke pairing"
                className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] text-rose-300 border border-rose-500/30 hover:bg-rose-500/15 transition-colors"
              >
                <ShieldOff className="w-3 h-3" />
                Revoke
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
