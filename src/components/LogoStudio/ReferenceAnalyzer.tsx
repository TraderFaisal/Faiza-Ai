import React, { useRef, useState } from 'react';
import { Eye, Loader2, Sparkles, Trash2, Upload, AlertCircle } from 'lucide-react';
import { processUploadImageFile } from '../../services/posterStudio/imageProcessing.ts';
import { analyzeReferenceImage } from '../../services/logoStudio/logoStudioClient.ts';
import type { ReferenceStyleAnalysis } from '../../types/logoStudio.ts';

interface ReferenceAnalyzerProps {
  referenceImageUrl: string | null;
  analysis: ReferenceStyleAnalysis | null;
  hasVisionAnalyzer: boolean;
  onChangeReference: (url: string | null) => void;
  onAnalysisComplete: (analysis: ReferenceStyleAnalysis) => void;
  onGenerateInspired: () => void;
  isGenerating: boolean;
}

export const ReferenceAnalyzer: React.FC<ReferenceAnalyzerProps> = ({
  referenceImageUrl,
  analysis,
  hasVisionAnalyzer,
  onChangeReference,
  onAnalysisComplete,
  onGenerateInspired,
  isGenerating,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
      setError('Please upload a PNG, JPG, or WebP reference image.');
      return;
    }
    setError(null);
    try {
      const processed = await processUploadImageFile(file, 1024);
      onChangeReference(processed.dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reference image.');
    }
  };

  const handleAnalyze = async () => {
    if (!referenceImageUrl) return;
    setAnalyzing(true);
    setError(null);
    try {
      const res = await analyzeReferenceImage(referenceImageUrl);
      onAnalysisComplete(res.analysis);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Style analysis failed. Ensure a vision-capable AI provider is configured.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="rounded-2xl bg-[#0C0F1A]/85 backdrop-blur-md border border-white/10 p-4 space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Eye className="w-4 h-4 text-[#C084FC]" />
            <span>Reference Style Intelligence</span>
          </h3>
          <p className="text-[11px] text-[#94A3B8] mt-0.5 leading-relaxed">
            Upload a style reference to extract lighting, palette &amp; mood. FAIZA always generates an <strong className="text-[#22FF88]">original</strong> character—never a copy.
          </p>
        </div>
        {referenceImageUrl && (
          <button
            type="button"
            onClick={() => {
              onChangeReference(null);
              setError(null);
            }}
            aria-label="Remove reference image"
            className="min-h-[40px] min-w-[40px] rounded-xl border border-white/10 text-[#94A3B8] hover:text-rose-400 hover:border-rose-500/40 flex items-center justify-center transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => void handleFileChange(e)}
        className="hidden"
      />

      {!referenceImageUrl ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-full min-h-[104px] rounded-2xl border border-dashed border-[#A855F7]/45 bg-[#120E20]/50 hover:bg-[#191230]/70 hover:border-[#A855F7] transition-all flex flex-col items-center justify-center gap-2 px-4 py-4 text-center"
        >
          <div className="w-10 h-10 rounded-xl bg-[#A855F7]/20 border border-[#A855F7]/40 flex items-center justify-center">
            <Upload className="w-4 h-4 text-[#C084FC]" />
          </div>
          <span className="text-xs font-semibold text-white">Upload Reference Image</span>
          <span className="text-[11px] text-[#94A3B8]">PNG, JPG, or WebP · Analyzed strictly for style cues</span>
        </button>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
            <div className="w-full sm:w-28 h-28 rounded-xl overflow-hidden border border-white/15 bg-black shrink-0">
              <img
                src={referenceImageUrl}
                alt="Uploaded style reference"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex-1 flex flex-col gap-2">
              <button
                type="button"
                disabled={analyzing}
                onClick={() => void handleAnalyze()}
                className="min-h-[44px] px-4 rounded-xl bg-[#A855F7] hover:bg-[#9333EA] disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />}
                <span>{analyzing ? 'Analyzing Style...' : analysis ? 'Re-Analyze Style' : 'Analyze Reference'}</span>
              </button>
              <button
                type="button"
                disabled={isGenerating}
                onClick={onGenerateInspired}
                className="min-h-[44px] px-4 rounded-xl bg-[#22FF88]/15 hover:bg-[#22FF88]/25 border border-[#22FF88]/50 text-[#22FF88] text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                <span>Generate Inspired Original Logo</span>
              </button>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="text-[11px] text-[#94A3B8] hover:text-white underline self-start"
              >
                Replace reference image
              </button>
            </div>
          </div>

          {!hasVisionAnalyzer && (
            <p className="text-[11px] text-amber-300 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Vision analyzer requires a configured Gemini API key on the server.</span>
            </p>
          )}

          {analysis && (
            <div className="rounded-xl bg-black/45 border border-[#22FF88]/25 p-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#22FF88]">Style Intelligence Extracted</span>
                <div className="flex items-center gap-1">
                  {analysis.colorPalette.slice(0, 5).map((hex, i) => (
                    <span
                      key={`${hex}-${i}`}
                      title={hex}
                      className="w-4 h-4 rounded-full border border-white/25"
                      style={{ backgroundColor: /^#[0-9a-f]{3,6}$/i.test(hex) ? hex : '#A855F7' }}
                    />
                  ))}
                </div>
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-[11px]">
                <div>
                  <dt className="text-[#94A3B8]">Character Style</dt>
                  <dd className="text-[#F1F5F9]">{analysis.characterStyle || '—'}</dd>
                </div>
                <div>
                  <dt className="text-[#94A3B8]">Lighting</dt>
                  <dd className="text-[#F1F5F9]">{analysis.lightingDirection || '—'}</dd>
                </div>
                <div>
                  <dt className="text-[#94A3B8]">Composition</dt>
                  <dd className="text-[#F1F5F9]">{analysis.mascotPositioning || '—'}</dd>
                </div>
                <div>
                  <dt className="text-[#94A3B8]">Glow &amp; Contrast</dt>
                  <dd className="text-[#F1F5F9]">{analysis.glowEffects || analysis.contrastAndHierarchy || '—'}</dd>
                </div>
                <div>
                  <dt className="text-[#94A3B8]">Outfit / Hair</dt>
                  <dd className="text-[#F1F5F9]">{analysis.outfitAndAccessories || analysis.hairStyleAndColor || '—'}</dd>
                </div>
                <div>
                  <dt className="text-[#94A3B8]">Typography Mood</dt>
                  <dd className="text-[#F1F5F9]">{analysis.typographyStyle || '—'}</dd>
                </div>
              </dl>
              {analysis.originalAdaptationNote && (
                <p className="text-[11px] text-[#C084FC] border-t border-white/10 pt-2">
                  Original Direction: {analysis.originalAdaptationNote}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-rose-950/50 border border-rose-500/40 px-3 py-2 text-[11px] text-rose-200 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};
