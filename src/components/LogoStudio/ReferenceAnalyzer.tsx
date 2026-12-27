import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Eye,
  Loader2,
  Plus,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { processUploadImageFile } from '../../services/posterStudio/imageProcessing.ts';
import { analyzeReferenceImages } from '../../services/logoStudio/logoStudioClient.ts';
import type {
  ReferenceImageItem,
  UnifiedReferenceProfile,
} from '../../types/logoStudio.ts';

const MAX_REFERENCES = 4;

interface ReferenceAnalyzerProps {
  references: ReferenceImageItem[];
  unifiedProfile: UnifiedReferenceProfile | null;
  hasVisionAnalyzer: boolean;
  onChangeReferences: (refs: ReferenceImageItem[]) => void;
  onSetPrimary: (id: string) => void;
  onProfileComplete: (profile: UnifiedReferenceProfile) => void;
  onGenerateInspired: () => void;
  isGenerating: boolean;
}

export const ReferenceAnalyzer: React.FC<ReferenceAnalyzerProps> = ({
  references,
  unifiedProfile,
  hasVisionAnalyzer,
  onChangeReferences,
  onSetPrimary,
  onProfileComplete,
  onGenerateInspired,
  isGenerating,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files || []);
    e.target.value = '';
    if (fileList.length === 0) return;

    const remainingSlots = MAX_REFERENCES - references.length;
    if (remainingSlots <= 0) {
      setError(`You can upload up to ${MAX_REFERENCES} reference images at once.`);
      return;
    }

    const toProcess = fileList.slice(0, remainingSlots);
    const invalid = toProcess.some((f) => !/^image\/(png|jpeg|jpg|webp)$/i.test(f.type));
    if (invalid) {
      setError('Please upload PNG, JPG, or WebP reference images only.');
      return;
    }

    setError(null);
    try {
      const processedItems: ReferenceImageItem[] = [];
      for (let i = 0; i < toProcess.length; i++) {
        const file = toProcess[i];
        const processed = await processUploadImageFile(file, 1024);
        const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 24) || `Ref ${references.length + i + 1}`;
        processedItems.push({
          id: `ref-${Date.now().toString(36)}-${i}`,
          label: cleanName,
          dataUrl: processed.dataUrl,
          isPrimary: references.length === 0 && i === 0,
          analysis: null,
        });
      }
      onChangeReferences([...references, ...processedItems]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reference image.');
    }
  };

  const handleRemove = (id: string) => {
    const filtered = references.filter((r) => r.id !== id);
    if (filtered.length > 0 && !filtered.some((r) => r.isPrimary)) {
      filtered[0] = { ...filtered[0], isPrimary: true };
    }
    onChangeReferences(filtered);
    setError(null);
  };

  const handleClearAll = () => {
    onChangeReferences([]);
    setError(null);
  };

  const handleAnalyzeAll = async () => {
    if (references.length === 0) return;
    setAnalyzing(true);
    setError(null);
    try {
      const res = await analyzeReferenceImages(references);
      const updatedRefs = references.map((r) => {
        const match = res.individualAnalyses.find((a) => a.id === r.id);
        return match ? { ...r, analysis: match.analysis } : r;
      });
      onChangeReferences(updatedRefs);
      onProfileComplete(res.unifiedProfile);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Reference analysis failed. Ensure a Gemini vision key is configured on the server.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const merged = unifiedProfile?.merged || null;

  return (
    <div className="rounded-2xl bg-[#0C0F1A]/85 backdrop-blur-md border border-white/10 p-4 space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Eye className="w-4 h-4 text-[#C084FC]" />
            <span>Reference Design Intelligence</span>
          </h3>
          <p className="text-[11px] text-[#94A3B8] mt-0.5 leading-relaxed">
            Upload 1–{MAX_REFERENCES} logo references. Mark one as <strong className="text-[#22FF88]">Primary</strong> — your actual images are sent directly to the generator to match design language, geometry &amp; finish.
          </p>
        </div>
        {references.length > 0 && (
          <button
            type="button"
            onClick={handleClearAll}
            aria-label="Clear all reference images"
            className="min-h-[38px] px-2.5 rounded-xl border border-white/10 text-[11px] text-[#94A3B8] hover:text-rose-400 hover:border-rose-500/40 flex items-center gap-1.5 transition-colors shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Clear</span>
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        onChange={(e) => void handleFilesSelected(e)}
        className="hidden"
      />

      {references.length === 0 ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-full min-h-[112px] rounded-2xl border border-dashed border-[#A855F7]/45 bg-[#120E20]/50 hover:bg-[#191230]/70 hover:border-[#A855F7] transition-all flex flex-col items-center justify-center gap-2 px-4 py-4 text-center"
        >
          <div className="w-10 h-10 rounded-xl bg-[#A855F7]/20 border border-[#A855F7]/40 flex items-center justify-center">
            <Upload className="w-4 h-4 text-[#C084FC]" />
          </div>
          <span className="text-xs font-semibold text-white">Upload Reference Logo Images (up to {MAX_REFERENCES})</span>
          <span className="text-[11px] text-[#94A3B8]">PNG, JPG, or WebP · Monograms, emblems, wordmarks, or mascots</span>
        </button>
      ) : (
        <div className="space-y-3">
          {/* Reference Thumbnail Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {references.map((ref) => (
              <div
                key={ref.id}
                className={`group relative rounded-xl overflow-hidden border bg-black transition-all ${
                  ref.isPrimary
                    ? 'border-[#22FF88] ring-1 ring-[#22FF88]/40'
                    : 'border-white/15 hover:border-white/35'
                }`}
              >
                <div className="aspect-square w-full bg-[#05060A]">
                  <img
                    src={ref.dataUrl}
                    alt={ref.label}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="absolute inset-x-0 top-0 p-1.5 flex items-center justify-between gap-1 bg-gradient-to-b from-black/80 to-transparent">
                  <button
                    type="button"
                    onClick={() => onSetPrimary(ref.id)}
                    title={ref.isPrimary ? 'Primary style reference' : 'Set as primary reference'}
                    className={`min-h-[24px] px-1.5 rounded-md text-[10px] font-semibold flex items-center gap-1 transition-colors ${
                      ref.isPrimary
                        ? 'bg-[#22FF88] text-black'
                        : 'bg-black/70 text-[#E2E8F0] hover:bg-[#A855F7] hover:text-white'
                    }`}
                  >
                    <Star className={`w-2.5 h-2.5 ${ref.isPrimary ? 'fill-black' : ''}`} />
                    <span>{ref.isPrimary ? 'Primary' : 'Use Primary'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(ref.id)}
                    aria-label={`Remove ${ref.label}`}
                    className="w-6 h-6 rounded-md bg-black/70 text-[#CBD5E1] hover:bg-rose-600 hover:text-white flex items-center justify-center transition-colors"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                <div className="px-2 py-1 bg-[#090B12] border-t border-white/10 flex items-center justify-between gap-1">
                  <span className="text-[10px] text-[#CBD5E1] truncate">{ref.label}</span>
                  {ref.analysis && (
                    <span className="text-[9px] text-[#22FF88] shrink-0 font-medium">Analyzed</span>
                  )}
                </div>
              </div>
            ))}

            {references.length < MAX_REFERENCES && (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="aspect-square rounded-xl border border-dashed border-white/20 hover:border-[#A855F7] bg-[#0A0D16] hover:bg-[#141028] flex flex-col items-center justify-center gap-1.5 text-[#94A3B8] hover:text-white transition-colors"
              >
                <Plus className="w-5 h-5" />
                <span className="text-[10px] font-medium">Add Ref ({references.length}/{MAX_REFERENCES})</span>
              </button>
            )}
          </div>

          {/* Action Row */}
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              disabled={analyzing}
              onClick={() => void handleAnalyzeAll()}
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#A855F7] hover:bg-[#9333EA] disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />}
              <span>
                {analyzing
                  ? `Analyzing ${references.length} Reference${references.length > 1 ? 's' : ''}...`
                  : unifiedProfile
                    ? `Re-Analyze All (${references.length})`
                    : `Analyze ${references.length} Reference${references.length > 1 ? 's' : ''}`}
              </span>
            </button>
            <button
              type="button"
              disabled={isGenerating}
              onClick={onGenerateInspired}
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#22FF88]/15 hover:bg-[#22FF88]/25 border border-[#22FF88]/50 text-[#22FF88] text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" />
              <span>Generate Matched Original Logo</span>
            </button>
          </div>

          {!hasVisionAnalyzer && (
            <p className="text-[11px] text-amber-300 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Vision analyzer &amp; multimodal image conditioning require a configured Gemini API key on the server.</span>
            </p>
          )}

          {/* Unified Reference Design Profile Display */}
          {merged && unifiedProfile && (
            <div className="rounded-xl bg-black/50 border border-[#22FF88]/25 p-3 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[#22FF88]">
                    Unified Design Profile ({unifiedProfile.referenceCount} Ref{unifiedProfile.referenceCount > 1 ? 's' : ''})
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-md border border-white/15 bg-white/5 text-[#E2E8F0]">
                    {merged.isMascotReference === false ? 'Non-Mascot Mark' : 'Mascot / Character'}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {merged.colorPalette.slice(0, 6).map((hex, i) => (
                    <span
                      key={`${hex}-${i}`}
                      title={hex}
                      className="w-4 h-4 rounded-full border border-white/25"
                      style={{ backgroundColor: /^#[0-9a-f]{3,6}$/i.test(hex) ? hex : '#A855F7' }}
                    />
                  ))}
                </div>
              </div>

              {merged.designLanguage && (
                <p className="text-[11px] text-[#E2E8F0] leading-relaxed">{merged.designLanguage}</p>
              )}

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-[11px]">
                <div>
                  <dt className="text-[#94A3B8]">Structure</dt>
                  <dd className="text-[#F1F5F9]">{merged.logoStructure || merged.mascotPositioning || '—'}</dd>
                </div>
                <div>
                  <dt className="text-[#94A3B8]">Rendering Medium</dt>
                  <dd className="text-[#F1F5F9]">{merged.renderingMedium || merged.characterStyle || '—'}</dd>
                </div>
                <div>
                  <dt className="text-[#94A3B8]">Symbol Construction</dt>
                  <dd className="text-[#F1F5F9]">{merged.symbolConstruction || '—'}</dd>
                </div>
                <div>
                  <dt className="text-[#94A3B8]">Line Weight &amp; Shapes</dt>
                  <dd className="text-[#F1F5F9]">
                    {[merged.lineThickness, merged.geometricShapes].filter(Boolean).join(' · ') || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#94A3B8]">Negative Space</dt>
                  <dd className="text-[#F1F5F9]">{merged.negativeSpace || '—'}</dd>
                </div>
                <div>
                  <dt className="text-[#94A3B8]">Typography Character</dt>
                  <dd className="text-[#F1F5F9]">
                    {[merged.typographyStyle, merged.fontWeightAndProportions].filter(Boolean).join(' · ') || '—'}
                  </dd>
                </div>
              </dl>

              {unifiedProfile.consistencyNotes && (
                <p className="text-[11px] text-[#C084FC] border-t border-white/10 pt-2">
                  {unifiedProfile.consistencyNotes}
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
