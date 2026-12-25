import React, { useMemo, useRef, useState } from 'react';
import { Check, Search, Star, Trash2, Upload } from 'lucide-react';
import type { PosterFontDef, TextLayer } from '../../types/posterStudio.ts';
import {
  BUILT_IN_FONTS,
  cleanFontFamilyName,
  inferFontFormat,
} from '../../services/posterStudio/fontRegistry.ts';

interface FontLibraryPanelProps {
  customFonts: PosterFontDef[];
  selectedTextLayer: TextLayer | null;
  onApplyFont: (family: string) => void;
  onUploadFont: (payload: {
    familyName: string;
    format: 'ttf' | 'otf' | 'woff' | 'woff2';
    dataUrl: string;
  }) => Promise<void>;
  onDeleteCustomFont: (id: string) => Promise<void>;
}

const FAV_STORAGE_KEY = 'faiza_poster_favorite_fonts_v1';

function readFavs(): string[] {
  try {
    const raw = localStorage.getItem(FAV_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export const FontLibraryPanel: React.FC<FontLibraryPanelProps> = ({
  customFonts,
  selectedTextLayer,
  onApplyFont,
  onUploadFont,
  onDeleteCustomFont,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [scriptFilter, setScriptFilter] = useState<'all' | 'bengali' | 'arabic' | 'english' | 'custom' | 'fav'>('all');
  const [favorites, setFavorites] = useState<string[]>(() => readFavs());
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const toggleFav = (family: string) => {
    setFavorites((prev) => {
      const next = prev.includes(family) ? prev.filter((f) => f !== family) : [...prev, family];
      try {
        localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const allFonts = useMemo(() => [...customFonts, ...BUILT_IN_FONTS], [customFonts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allFonts.filter((f) => {
      if (scriptFilter === 'fav' && !favorites.includes(f.family)) return false;
      if (scriptFilter === 'custom' && !f.isCustom) return false;
      if (scriptFilter === 'bengali' && f.script !== 'bengali') return false;
      if (scriptFilter === 'arabic' && f.script !== 'arabic') return false;
      if (
        scriptFilter === 'english' &&
        f.script !== 'english' &&
        f.script !== 'display' &&
        f.script !== 'handwritten'
      ) {
        return false;
      }
      if (!q) return true;
      return f.displayName.toLowerCase().includes(q) || f.family.toLowerCase().includes(q);
    });
  }, [allFonts, favorites, query, scriptFilter]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const format = inferFontFormat(file.name);
    if (!format) {
      setFeedback('Unsupported font format. Upload .ttf, .otf, .woff, or .woff2.');
      return;
    }
    if (file.size > 4.2 * 1024 * 1024) {
      setFeedback('Font file too large (max 4 MB).');
      return;
    }
    setUploading(true);
    setFeedback(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Could not read font file.'));
        reader.readAsDataURL(file);
      });
      await onUploadFont({
        familyName: cleanFontFamilyName(file.name),
        format,
        dataUrl,
      });
      setFeedback(`Loaded custom font "${cleanFontFamilyName(file.name)}".`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Font upload failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-3 border-b border-white/10 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Bangla & Font Library
          </h3>
          <span className="text-[11px] text-slate-400">{allFonts.length} fonts</span>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept=".ttf,.otf,.woff,.woff2"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="w-full h-9 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-xs font-medium text-white flex items-center justify-center gap-2 transition-colors"
        >
          <Upload className="w-3.5 h-3.5" />
          {uploading ? 'Loading font...' : 'Upload Custom Font (TTF/OTF/WOFF)'}
        </button>

        {feedback && <p className="text-[11px] text-amber-300 leading-snug">{feedback}</p>}

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search fonts..."
            className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-white/5 border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div className="grid grid-cols-3 gap-1">
          {(
            [
              ['all', 'All'],
              ['bengali', 'Bangla'],
              ['arabic', 'Arabic'],
              ['english', 'English'],
              ['custom', 'Uploaded'],
              ['fav', 'Favorites'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setScriptFilter(id)}
              className={`h-7 rounded text-[11px] font-medium border transition-colors ${
                scriptFilter === id
                  ? 'border-rose-500 bg-rose-500/20 text-white'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {filtered.map((font) => {
          const isActive =
            selectedTextLayer?.fontFamily.toLowerCase() === font.family.toLowerCase();
          const isFav = favorites.includes(font.family);
          return (
            <div
              key={font.id}
              className={`rounded-lg border p-2.5 transition-colors ${
                isActive
                  ? 'border-rose-500 bg-rose-500/10'
                  : 'border-white/10 bg-white/[0.03] hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <button
                  type="button"
                  onClick={() => onApplyFont(font.family)}
                  className="text-left flex-1 min-w-0"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-slate-100 truncate">
                      {font.displayName}
                    </span>
                    {isActive && <Check className="w-3.5 h-3.5 text-rose-400 shrink-0" />}
                  </div>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleFav(font.family)}
                    aria-label={`Favorite ${font.displayName}`}
                    className={`p-1 rounded hover:bg-white/10 ${
                      isFav ? 'text-amber-400' : 'text-slate-500'
                    }`}
                  >
                    <Star className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
                  </button>
                  {font.isCustom && (
                    <button
                      type="button"
                      onClick={() => onDeleteCustomFont(font.id.replace(/^custom-/, ''))}
                      aria-label={`Delete font ${font.displayName}`}
                      className="p-1 rounded text-rose-400 hover:bg-rose-500/20"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onApplyFont(font.family)}
                dir={font.script === 'arabic' ? 'rtl' : 'auto'}
                className="w-full text-left text-base text-slate-200 leading-snug py-0.5"
                style={{ fontFamily: font.cssFallback }}
              >
                {font.sampleText}
              </button>
              {font.note && (
                <p className="text-[10px] text-slate-500 mt-1 leading-tight">{font.note}</p>
              )}
            </div>
          );
        })}
        {filtered.length === 0 && (
          <p className="text-xs text-slate-400 text-center py-8">No fonts match your filter.</p>
        )}
      </div>
    </div>
  );
};
