import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { FaizaCore } from '../AIOrb/FaizaCore.tsx';
import { useFaiza } from '../../contexts/FaizaContext.tsx';

export const ActivationScreen: React.FC = () => {
  const { signInWithGoogle, authError, health } = useFaiza();

  return (
    <div className="min-h-screen bg-[#070911] text-[#EAF0FA] flex flex-col items-center justify-center p-6 relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 40%, rgba(23, 17, 42, 0.85) 0%, rgba(12, 18, 32, 0.4) 50%, rgba(7, 9, 17, 1) 85%)',
        }}
      />

      <div className="relative z-10 max-w-md w-full flex flex-col items-center text-center space-y-6">
        <FaizaCore state="READY" size="lg" accentColor="violet" />

        <div className="space-y-2">
          <h1 className="font-display text-4xl font-semibold tracking-[0.22em] text-[#EAF0FA]">
            FAIZA
          </h1>
          <p className="text-sm text-[#8E9BB2] leading-relaxed">
            Your personal futuristic AI companion with persistent memory, feminine voice, and natural English, Bangla & Banglish intelligence.
          </p>
        </div>

        <div className="flex items-center justify-center gap-2 text-xs font-mono text-[#77DDF7]">
          <span>AI CORE {health?.aiCore || 'READY'}</span>
          <span aria-hidden="true">·</span>
          <span>DATABASE {health?.database || 'CHECKING'}</span>
        </div>

        {authError && (
          <div className="w-full p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
            {authError}
          </div>
        )}

        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          className="w-full py-3 px-5 rounded-xl bg-[#B78CFF] hover:bg-[#c8a8ff] text-[#070911] font-medium text-sm transition-colors flex items-center justify-center gap-2.5"
        >
          <ShieldCheck className="w-4 h-4" />
          <span>Sign in with Google to Activate FAIZA</span>
        </button>

        <p className="text-[11px] text-[#8E9BB2]">
          Your conversations, memories, and personality settings are privately stored and tied to your account.
        </p>
      </div>
    </div>
  );
};
