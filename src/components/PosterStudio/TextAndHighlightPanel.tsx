import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookMarked, Clock, Highlighter, Plus, RotateCcw, Type } from 'lucide-react';
import {
  HIGHLIGHT_GRADIENTS,
  HIGHLIGHT_SWATCHES,
  type PosterHighlightStyle,
  type PosterTextRole,
  type TextLayer,
  type TextSegment,
} from '../../types/posterStudio.ts';
import {
  applyStyleToSegmentIndex,
  highlightPhraseInSegments,
  segmentsToPlainText,
  tokenizeTextIntoSegments,
  updateSegmentsTextPreserveStyles,
} from '../../services/posterStudio/documentUtils.ts';
import {
  QUICK_QUOTE_BANK,
  QUOTE_BANK_CATEGORIES,
  type QuickQuoteEntry,
} from '../../services/posterStudio/quoteBank.ts';
import { formatPosterUtc6Timestamp } from '../../services/posterStudio/smartReflow.ts';

interface TextAndHighlightPanelProps {
  selectedTextLayer: TextLayer | null;
  onAddText: (role: PosterTextRole, initialText?: string) => void;
  onUpdateTextLayer: (id: string, patch: Partial<TextLayer>, recordHistory?: boolean) => void;
}

const HIGHLIGHT_STYLES: Array<{ id: PosterHighlightStyle; label: string }> = [
  { id: 'none', label: 'Color Only' },
  { id: 'rounded', label: 'Rounded Box' },
  { id: 'pill', label: 'Pill Bar' },
  { id: 'marker', label: 'Marker Strip' },
  { id: 'rect', label: 'Rectangle' },
  { id: 'underline', label: 'Underline' },
];

const ONE_CLICK_PRESETS: Array<{ label: string; bg: string; text: string; patch: Partial<TextSegment> }> = [
  {
    label: 'Red Text',
    bg: '#dc2626',
    text: '#ffffff',
    patch: { color: '#dc2626', highlightStyle: 'none', highlightColor: undefined, fontWeight: 800 },
  },
  {
    label: 'Red Bar',
    bg: '#b91c1c',
    text: '#ffffff',
    patch: {
      color: '#ffffff',
      highlightStyle: 'rounded',
      highlightColor: '#b91c1c',
      highlightPaddingX: 12,
      highlightPaddingY: 3,
      highlightRadius: 8,
      fontWeight: 800,
    },
  },
  {
    label: 'Yellow Marker',
    bg: '#facc15',
    text: '#111827',
    patch: {
      color: '#111827',
      highlightStyle: 'marker',
      highlightColor: '#facc15',
      highlightPaddingX: 10,
      fontWeight: 800,
    },
  },
  {
    label: 'Cyan Strip',
    bg: '#22d3ee',
    text: '#0f172a',
    patch: {
      color: '#0f172a',
      highlightStyle: 'marker',
      highlightColor: '#22d3ee',
      highlightPaddingX: 10,
      fontWeight: 800,
    },
  },
  {
    label: 'Green Pill',
    bg: '#059669',
    text: '#ffffff',
    patch: {
      color: '#ffffff',
      highlightStyle: 'pill',
      highlightColor: '#059669',
      highlightPaddingX: 14,
      highlightPaddingY: 3,
      fontWeight: 800,
    },
  },
  {
    label: 'Gold Underline',
    bg: '#d97706',
    text: '#ffffff',
    patch: {
      color: '#d97706',
      highlightStyle: 'underline',
      highlightColor: '#d97706',
      fontWeight: 800,
    },
  },
];

export const TextAndHighlightPanel: React.FC<TextAndHighlightPanelProps> = ({
  selectedTextLayer,
  onAddText,
  onUpdateTextLayer,
}) => {
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [phraseInput, setPhraseInput] = useState('');
  const [hlStyle, setHlStyle] = useState<PosterHighlightStyle>('marker');
  const [hlColor, setHlColor] = useState('#dc2626');
  const [textColor, setTextColor] = useState('#ffffff');
  const [hlOpacity, setHlOpacity] = useState(1);
  const [hlPaddingX, setHlPaddingX] = useState(10);
  const [hlBorderWidth, setHlBorderWidth] = useState(0);
  const [hlBorderColor, setHlBorderColor] = useState('#111827');
  const [quoteCat, setQuoteCat] = useState<QuickQuoteEntry['category'] | 'All'>('All');
  const focusedRef = useRef(false);

  useEffect(() => {
    setSelectedIndices([]);
  }, [selectedTextLayer?.id]);

  const filteredQuotes = useMemo(
    () =>
      quoteCat === 'All'
        ? QUICK_QUOTE_BANK
        : QUICK_QUOTE_BANK.filter((q) => q.category === quoteCat),
    [quoteCat]
  );

  const primarySegIdx = selectedIndices.length > 0 ? selectedIndices[selectedIndices.length - 1] : null;
  const activeSeg =
    selectedTextLayer && primarySegIdx !== null
      ? selectedTextLayer.segments[primarySegIdx]
      : null;

  const applyToSelectedWords = (patch: Partial<TextSegment>) => {
    if (!selectedTextLayer) return;
    if (phraseInput.trim()) {
      const next = highlightPhraseInSegments(selectedTextLayer.segments, phraseInput, patch);
      onUpdateTextLayer(selectedTextLayer.id, { segments: next }, true);
      setPhraseInput('');
      return;
    }
    if (selectedIndices.length === 0) return;
    let next = selectedTextLayer.segments;
    for (const idx of selectedIndices) {
      next = applyStyleToSegmentIndex(next, idx, patch);
    }
    onUpdateTextLayer(selectedTextLayer.id, { segments: next }, true);
  };

  const applyHighlightSwatch = (swatchValue: string, isGradient = false) => {
    const patch: Partial<TextSegment> =
      hlStyle === 'none'
        ? {
            color: swatchValue,
            highlightStyle: 'none',
            highlightColor: undefined,
            highlightGradient: undefined,
            fontWeight: 800,
          }
        : {
            color: hlStyle === 'underline' ? swatchValue : textColor,
            highlightStyle: hlStyle,
            highlightColor: isGradient ? undefined : swatchValue,
            highlightGradient: isGradient ? swatchValue : undefined,
            highlightOpacity: hlOpacity,
            highlightPaddingX: hlPaddingX,
            highlightPaddingY: hlStyle === 'pill' ? 4 : hlStyle === 'rounded' ? 2 : 0,
            highlightRadius: hlStyle === 'pill' ? 999 : hlStyle === 'rounded' ? 8 : 0,
            highlightBorderWidth: hlBorderWidth,
            highlightBorderColor: hlBorderColor,
            fontWeight: 800,
          };
    applyToSelectedWords(patch);
  };

  const resetAllHighlights = () => {
    if (!selectedTextLayer) return;
    const plain = segmentsToPlainText(selectedTextLayer.segments);
    onUpdateTextLayer(selectedTextLayer.id, { segments: tokenizeTextIntoSegments(plain) }, true);
    setSelectedIndices([]);
  };

  const applyQuoteFromBank = (entry: QuickQuoteEntry) => {
    if (selectedTextLayer) {
      let segs = tokenizeTextIntoSegments(entry.text);
      for (const word of entry.highlightWords) {
        segs = highlightPhraseInSegments(segs, word, {
          color: '#dc2626',
          fontWeight: 800,
        });
      }
      onUpdateTextLayer(selectedTextLayer.id, { segments: segs }, true);
    } else {
      onAddText('quote', entry.text);
    }
  };

  const addButtons: Array<{ role: PosterTextRole; label: string; sample: string }> = [
    { role: 'heading', label: 'Add Heading', sample: 'বড় শিরোনাম' },
    { role: 'subheading', label: 'Add Subheading', sample: 'উপশিরোনাম' },
    { role: 'quote', label: 'Add Quote Block', sample: '“প্রেরণাদায়ী উক্তি”' },
    { role: 'body', label: 'Add Body Text', sample: 'মূল বার্তা বা অনুচ্ছেদ' },
    { role: 'author', label: 'Add Author / Credit', sample: '— লেখকের নাম' },
    { role: 'custom', label: 'Add Custom Label', sample: 'কাস্টম লেবেল' },
  ];

  return (
    <div className="flex flex-col h-full min-h-0 overflow-y-auto p-3 space-y-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
            <Type className="w-3.5 h-3.5 text-rose-400" />
            Add Text Elements
          </h3>
          <button
            type="button"
            onClick={() => onAddText('custom', formatPosterUtc6Timestamp())}
            title="Insert UTC+6 12-hour date/time stamp"
            className="text-[10px] font-medium text-cyan-300 hover:text-cyan-200 flex items-center gap-1"
          >
            <Clock className="w-3 h-3" />
            + Time Stamp
          </button>
        </div>
        <div className="space-y-1.5">
          {addButtons.map((btn) => (
            <button
              key={btn.role}
              type="button"
              onClick={() => onAddText(btn.role)}
              className="w-full h-10 px-3 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.09] hover:border-rose-500/40 flex items-center justify-between gap-2 text-left transition-colors"
            >
              <span className="flex items-center gap-2 text-xs font-medium text-slate-100">
                <Plus className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                {btn.label}
              </span>
              <span className="text-[11px] text-slate-400 truncate max-w-[96px]">{btn.sample}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Rich Word-Level Highlight Studio */}
      <div className="border-t border-white/10 pt-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
            <Highlighter className="w-3.5 h-3.5 text-amber-400" />
            Word Highlighting
          </h3>
          {selectedTextLayer && (
            <button
              type="button"
              onClick={resetAllHighlights}
              className="text-[11px] text-slate-400 hover:text-rose-300 flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              Clear
            </button>
          )}
        </div>

        {!selectedTextLayer ? (
          <p className="text-xs text-slate-400 leading-relaxed bg-white/[0.03] border border-white/10 rounded-lg p-3">
            Select any text layer on the canvas to edit Bengali/English/Arabic copy and highlight
            one or multiple words individually.
          </p>
        ) : (
          <div className="space-y-3">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-300">Edit Text Content</label>
              <textarea
                rows={3}
                value={segmentsToPlainText(selectedTextLayer.segments)}
                onFocus={() => {
                  focusedRef.current = true;
                }}
                onChange={(e) => {
                  const next = updateSegmentsTextPreserveStyles(
                    selectedTextLayer.segments,
                    e.target.value
                  );
                  onUpdateTextLayer(selectedTextLayer.id, { segments: next }, focusedRef.current);
                  focusedRef.current = false;
                }}
                dir={selectedTextLayer.direction === 'auto' ? 'auto' : selectedTextLayer.direction}
                className="w-full p-2.5 rounded-lg bg-[#141926] border border-white/15 text-sm text-slate-100 leading-relaxed focus:outline-none focus:border-rose-500"
                style={{ fontFamily: `'${selectedTextLayer.fontFamily}', 'Noto Sans Bengali', sans-serif` }}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-300">1. Tap Word(s) to Select</span>
                {selectedIndices.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedIndices([])}
                    className="text-[10px] text-cyan-300 hover:underline"
                  >
                    {selectedIndices.length} selected · Clear
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 p-2 rounded-lg bg-black/35 border border-white/10 max-h-32 overflow-y-auto">
                {selectedTextLayer.segments.map((seg, idx) => {
                  if (/^\s+$/.test(seg.text)) return null;
                  const active = selectedIndices.includes(idx);
                  const hasHl = seg.highlightStyle && seg.highlightStyle !== 'none';
                  return (
                    <button
                      key={seg.id}
                      type="button"
                      onClick={(e) => {
                        setPhraseInput('');
                        if (e.shiftKey || e.ctrlKey || e.metaKey) {
                          setSelectedIndices((prev) =>
                            prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
                          );
                        } else {
                          setSelectedIndices((prev) =>
                            prev.includes(idx) && prev.length === 1 ? [] : prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
                          );
                        }
                        if (seg.highlightStyle) setHlStyle(seg.highlightStyle);
                        if (seg.highlightColor) setHlColor(seg.highlightColor);
                        if (seg.color) setTextColor(seg.color);
                      }}
                      className={`px-2 py-1 rounded text-xs font-medium border transition-colors ${
                        active
                          ? 'border-cyan-400 bg-cyan-500/25 text-white'
                          : 'border-white/10 bg-white/5 text-slate-200 hover:border-white/30'
                      }`}
                      style={
                        hasHl && seg.highlightColor
                          ? { boxShadow: `inset 0 -3px 0 ${seg.highlightColor}` }
                          : seg.color && seg.color !== selectedTextLayer.color
                            ? { boxShadow: `inset 0 -3px 0 ${seg.color}` }
                            : undefined
                      }
                    >
                      {seg.text}
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                value={phraseInput}
                onChange={(e) => setPhraseInput(e.target.value)}
                placeholder="Or type exact phrase to highlight..."
                className="w-full h-8 px-2.5 rounded-lg bg-[#141926] border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>

            {/* 1-Click Highlight Presets */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-300">Quick Style Chips</label>
              <div className="grid grid-cols-3 gap-1.5">
                {ONE_CLICK_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyToSelectedWords(preset.patch)}
                    className="h-7 px-1.5 rounded text-[10px] font-bold border border-white/15 hover:scale-[1.03] transition-transform truncate"
                    style={{ backgroundColor: preset.bg, color: preset.text }}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-300">2. Custom Style</label>
              <div className="grid grid-cols-3 gap-1.5">
                {HIGHLIGHT_STYLES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setHlStyle(st.id)}
                    className={`h-8 px-1.5 rounded text-[11px] font-medium border transition-colors whitespace-nowrap ${
                      hlStyle === st.id
                        ? 'border-rose-500 bg-rose-500/20 text-white'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {hlStyle !== 'none' && hlStyle !== 'underline' && (
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] text-slate-400 space-y-1">
                  <span>Text on Highlight</span>
                  <input
                    type="color"
                    value={textColor}
                    onChange={(e) => setTextColor(e.target.value)}
                    className="w-full h-8 rounded bg-transparent cursor-pointer border border-white/15"
                  />
                </label>
                <label className="text-[11px] text-slate-400 space-y-1">
                  <span>Custom Fill</span>
                  <div className="flex gap-1">
                    <input
                      type="color"
                      value={hlColor}
                      onChange={(e) => setHlColor(e.target.value)}
                      className="w-10 h-8 rounded bg-transparent cursor-pointer border border-white/15"
                    />
                    <button
                      type="button"
                      onClick={() => applyHighlightSwatch(hlColor, false)}
                      className="flex-1 h-8 rounded bg-rose-600 hover:bg-rose-500 text-[11px] font-medium text-white"
                    >
                      Apply
                    </button>
                  </div>
                </label>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-300">
                3. Apply Color Swatch
              </label>
              <div className="grid grid-cols-7 gap-1.5">
                {HIGHLIGHT_SWATCHES.map((sw) => (
                  <button
                    key={sw.value}
                    type="button"
                    title={sw.label}
                    onClick={() => {
                      setHlColor(sw.value);
                      applyHighlightSwatch(sw.value, false);
                    }}
                    className="w-full aspect-square rounded border border-white/20 hover:scale-110 transition-transform"
                    style={{ backgroundColor: sw.value }}
                  />
                ))}
              </div>
            </div>

            {hlStyle !== 'none' && (
              <>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-slate-300">Gradient Highlights</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {HIGHLIGHT_GRADIENTS.map((g) => (
                      <button
                        key={g.label}
                        type="button"
                        onClick={() => applyHighlightSwatch(g.value, true)}
                        className="h-7 rounded border border-white/20 text-[10px] font-semibold text-white shadow-sm hover:opacity-90"
                        style={{ background: g.value }}
                      >
                        {g.label.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <label className="text-[11px] text-slate-400 space-y-1">
                    <div className="flex justify-between">
                      <span>Padding</span>
                      <span>{hlPaddingX}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={28}
                      value={hlPaddingX}
                      onChange={(e) => setHlPaddingX(Number(e.target.value))}
                      className="w-full accent-rose-500"
                    />
                  </label>
                  <label className="text-[11px] text-slate-400 space-y-1">
                    <div className="flex justify-between">
                      <span>Opacity</span>
                      <span>{Math.round(hlOpacity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.25}
                      max={1}
                      step={0.05}
                      value={hlOpacity}
                      onChange={(e) => setHlOpacity(Number(e.target.value))}
                      className="w-full accent-rose-500"
                    />
                  </label>
                  <label className="text-[11px] text-slate-400 space-y-1">
                    <div className="flex justify-between">
                      <span>Border Width</span>
                      <span>{hlBorderWidth}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={6}
                      value={hlBorderWidth}
                      onChange={(e) => setHlBorderWidth(Number(e.target.value))}
                      className="w-full accent-rose-500"
                    />
                  </label>
                  <label className="text-[11px] text-slate-400 space-y-1">
                    <span>Border Color</span>
                    <input
                      type="color"
                      value={hlBorderColor}
                      onChange={(e) => setHlBorderColor(e.target.value)}
                      className="w-full h-7 rounded bg-transparent cursor-pointer border border-white/15"
                    />
                  </label>
                </div>
              </>
            )}

            {activeSeg && (
              <div className="flex items-center gap-1.5 pt-1 border-t border-white/10">
                <button
                  type="button"
                  onClick={() =>
                    applyToSelectedWords({
                      fontWeight: (activeSeg.fontWeight || 700) >= 700 ? 400 : 800,
                    })
                  }
                  className="flex-1 h-8 rounded border border-white/15 bg-white/5 hover:bg-white/10 text-[11px] font-bold text-slate-100"
                >
                  Bold
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyToSelectedWords({
                      fontStyle: activeSeg.fontStyle === 'italic' ? 'normal' : 'italic',
                    })
                  }
                  className="flex-1 h-8 rounded border border-white/15 bg-white/5 hover:bg-white/10 text-[11px] italic text-slate-100"
                >
                  Italic
                </button>
                <button
                  type="button"
                  onClick={() => applyToSelectedWords({ underline: !activeSeg.underline })}
                  className="flex-1 h-8 rounded border border-white/15 bg-white/5 hover:bg-white/10 text-[11px] underline text-slate-100"
                >
                  Line
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyToSelectedWords({
                      highlightStyle: 'none',
                      highlightColor: undefined,
                      highlightGradient: undefined,
                      color: selectedTextLayer.color,
                    })
                  }
                  className="px-2 h-8 rounded border border-rose-500/30 bg-rose-500/10 text-[11px] text-rose-300 hover:bg-rose-500/20"
                >
                  Reset
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Curated Quick Quote Bank */}
      <div className="border-t border-white/10 pt-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
            <BookMarked className="w-3.5 h-3.5 text-emerald-400" />
            Quick Quote Bank
          </h3>
          <span className="text-[10px] text-slate-400">
            {selectedTextLayer ? 'Click to replace' : 'Click to insert'}
          </span>
        </div>

        <select
          value={quoteCat}
          onChange={(e) => setQuoteCat(e.target.value as QuickQuoteEntry['category'] | 'All')}
          className="w-full h-8 px-2 rounded bg-[#141926] border border-white/10 text-xs text-slate-200"
        >
          {QUOTE_BANK_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c === 'All' ? `All Quotes (${QUICK_QUOTE_BANK.length})` : c}
            </option>
          ))}
        </select>

        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
          {filteredQuotes.map((q) => (
            <button
              key={q.id}
              type="button"
              onClick={() => applyQuoteFromBank(q)}
              className="w-full text-left p-2.5 rounded-lg border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] hover:border-emerald-500/40 space-y-1 transition-colors"
            >
              <p
                className="text-xs text-slate-100 leading-relaxed"
                style={{ fontFamily: "'Noto Sans Bengali', sans-serif" }}
              >
                {q.text}
              </p>
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>{q.author}</span>
                <span className="text-emerald-400">{q.category}</span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
