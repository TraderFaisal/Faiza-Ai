import React, { useState } from 'react';
import {
  DEFAULT_GLOW,
  DEFAULT_SHADOW,
  type ShapeElementKind,
  type ShapeLayer,
} from '../../types/posterStudio.ts';
import {
  ELEMENT_CATEGORIES,
  ELEMENT_LIBRARY_ITEMS,
  type ElementLibraryItem,
} from '../../services/posterStudio/elementLibrary.ts';
import { ShapeRenderer } from './ShapeRenderer.tsx';

interface ElementLibraryPanelProps {
  onAddShape: (kind: ShapeElementKind) => void;
}

export const ElementLibraryPanel: React.FC<ElementLibraryPanelProps> = ({ onAddShape }) => {
  const [category, setCategory] = useState<ElementLibraryItem['category'] | 'All'>('All');

  const items =
    category === 'All'
      ? ELEMENT_LIBRARY_ITEMS
      : ELEMENT_LIBRARY_ITEMS.filter((i) => i.category === category);

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-3 border-b border-white/10 space-y-2 shrink-0">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
          Design Elements
        </h3>
        <div className="flex flex-wrap gap-1">
          {ELEMENT_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`h-7 px-2 rounded text-[10px] font-medium border transition-colors ${
                category === cat
                  ? 'border-rose-500 bg-rose-500/20 text-white'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        <div className="grid grid-cols-2 gap-2">
          {items.map((item) => {
            const previewLayer: ShapeLayer = {
              id: `prev-${item.kind}`,
              name: item.label,
              type: 'shape',
              shapeKind: item.kind,
              fillColor: item.defaultFill,
              strokeColor: item.defaultStroke || 'transparent',
              strokeWidth: item.defaultStrokeWidth || 0,
              borderRadius: item.kind === 'rounded-rect' ? 14 : 0,
              shadow: DEFAULT_SHADOW,
              glow: DEFAULT_GLOW,
              x: 0,
              y: 0,
              width: 80,
              height: 50,
              rotation: 0,
              opacity: 1,
              locked: false,
              hidden: false,
              zIndex: 1,
            };
            return (
              <button
                key={item.kind}
                type="button"
                onClick={() => onAddShape(item.kind)}
                className="rounded-lg border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] hover:border-rose-500/50 p-2 flex flex-col items-center gap-1.5 transition-colors"
              >
                <div className="w-16 h-12 flex items-center justify-center p-1">
                  <ShapeRenderer layer={previewLayer} />
                </div>
                <span className="text-[10px] font-medium text-slate-300 text-center leading-tight line-clamp-2">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
