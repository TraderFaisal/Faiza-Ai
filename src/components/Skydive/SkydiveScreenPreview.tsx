import React from 'react';
import { Eye, EyeOff, Monitor, ShieldAlert } from 'lucide-react';
import type { SkydiveSettings } from '../../types/skydive.ts';

interface SkydiveScreenPreviewProps {
  screenshot: {
    dataUrl: string;
    capturedAt: string;
    width: number | null;
    height: number | null;
  } | null;
  settings: SkydiveSettings;
  connected: boolean;
  onToggleSetting: (key: 'allowScreenshots' | 'cloudVisionConsent', value: boolean) => void;
}

export const SkydiveScreenPreview: React.FC<SkydiveScreenPreviewProps> = ({
  screenshot,
  settings,
  connected,
  onToggleSetting,
}) => {
  return (
    <div className="rounded-xl border border-slate-800/90 bg-slate-950/80 backdrop-blur-md p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-mono uppercase tracking-[0.16em] text-cyan-300 flex items-center gap-2">
          <Monitor className="w-3.5 h-3.5" />
          Screen Preview
        </h3>
        <button
          type="button"
          onClick={() => onToggleSetting('allowScreenshots', !settings.allowScreenshots)}
          className="inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded border border-slate-700 text-slate-300 hover:bg-slate-800 transition-colors"
        >
          {settings.allowScreenshots ? (
            <>
              <Eye className="w-3.5 h-3.5 text-cyan-400" /> Preview On
            </>
          ) : (
            <>
              <EyeOff className="w-3.5 h-3.5 text-slate-500" /> Preview Off
            </>
          )}
        </button>
      </div>

      <div className="relative aspect-video w-full rounded-lg overflow-hidden border border-slate-800 bg-slate-900/90 flex items-center justify-center">
        {settings.allowScreenshots && screenshot ? (
          <>
            <img
              src={screenshot.dataUrl}
              alt="Paired desktop screen preview"
              className="w-full h-full object-contain"
            />
            <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between text-[10px] font-mono text-slate-200 bg-slate-950/75 backdrop-blur px-2 py-1 rounded">
              <span>
                {screenshot.width && screenshot.height
                  ? `${screenshot.width}x${screenshot.height}`
                  : 'Live Frame'}
              </span>
              <span>{new Date(screenshot.capturedAt).toLocaleTimeString()}</span>
            </div>
          </>
        ) : (
          <div className="text-center px-6 space-y-1.5">
            <Monitor className="w-8 h-8 text-slate-700 mx-auto" />
            <p className="text-xs text-slate-300">
              {!settings.allowScreenshots
                ? 'Screen preview is disabled by your privacy settings.'
                : connected
                  ? 'Waiting for next screenshot frame from companion...'
                  : 'No live desktop frame. Connect a paired companion to stream previews.'}
            </p>
            <p className="text-[10px] text-slate-500">
              Password and secure credential fields are never read, listed, or drawn over.
            </p>
          </div>
        )}
      </div>

      {/* Explicit consent gate before sending screenshots to cloud AI models */}
      <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-amber-500/25 bg-amber-500/5 cursor-pointer">
        <input
          type="checkbox"
          checked={settings.cloudVisionConsent}
          onChange={(e) => onToggleSetting('cloudVisionConsent', e.target.checked)}
          className="mt-0.5 accent-amber-400"
        />
        <div className="text-[11px] leading-snug">
          <div className="font-medium text-amber-200 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            Allow sending screenshots to cloud AI for planning
          </div>
          <p className="text-slate-400 mt-0.5">
            Off by default. When enabled, captured frames may be analyzed by your selected Gemini planner model.
          </p>
        </div>
      </label>
    </div>
  );
};
