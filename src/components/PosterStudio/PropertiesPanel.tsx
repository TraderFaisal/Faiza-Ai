import React from 'react';
import {
  AlignCenter,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignJustify,
  AlignLeft,
  AlignRight,
  AlignStartHorizontal,
  AlignStartVertical,
  Copy,
  Trash2,
} from 'lucide-react';
import type {
  ImageLayer,
  PosterLayer,
  ShapeLayer,
  TextLayer,
} from '../../types/posterStudio.ts';
import { HIGHLIGHT_GRADIENTS } from '../../types/posterStudio.ts';

interface PropertiesPanelProps {
  selectedLayers: PosterLayer[];
  canvasWidth: number;
  canvasHeight: number;
  onUpdateLayer: (id: string, patch: Partial<PosterLayer>, recordHistory?: boolean) => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onGroupToggle: () => void;
}

export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
  selectedLayers,
  canvasWidth,
  canvasHeight,
  onUpdateLayer,
  onDuplicateSelected,
  onDeleteSelected,
  onGroupToggle,
}) => {
  if (selectedLayers.length === 0) {
    return (
      <div className="p-4 text-xs text-slate-400 leading-relaxed space-y-2.5">
        <p className="font-semibold text-slate-200">No element selected</p>
        <p>
          Click any text, quote, ornament, or portrait layer on the canvas to adjust position,
          typography, color, outline, shadow, or opacity.
        </p>
        <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3 space-y-1 text-[11px] text-slate-400">
          <div className="font-medium text-slate-200 mb-1">Pro Shortcuts</div>
          <div>• Double-click text to edit inline</div>
          <div>• Shift+Click to multi-select & group</div>
          <div>• Arrows nudge (Shift+Arrow = 10px)</div>
          <div>• Ctrl/Cmd + Scroll to zoom smoothly</div>
          <div>• Ctrl/Cmd + Z / Shift+Z undo & redo</div>
          <div>• Ctrl/Cmd + D duplicate selected</div>
        </div>
      </div>
    );
  }

  if (selectedLayers.length > 1) {
    const sameGroup = selectedLayers.every(
      (l) => l.groupId && l.groupId === selectedLayers[0].groupId
    );
    return (
      <div className="p-4 space-y-3">
        <div className="text-xs font-semibold text-slate-100">
          {selectedLayers.length} layers selected
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onGroupToggle}
            className="h-9 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-100"
          >
            {sameGroup ? 'Ungroup Layers' : 'Group Layers'}
          </button>
          <button
            type="button"
            onClick={onDuplicateSelected}
            className="h-9 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-100 flex items-center justify-center gap-1.5"
          >
            <Copy className="w-3.5 h-3.5" /> Duplicate
          </button>
        </div>
        <button
          type="button"
          onClick={onDeleteSelected}
          className="w-full h-9 rounded-lg border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-xs font-medium text-rose-200 flex items-center justify-center gap-1.5"
        >
          <Trash2 className="w-3.5 h-3.5" /> Delete Selected
        </button>
      </div>
    );
  }

  const layer = selectedLayers[0];
  const upd = (patch: Partial<PosterLayer>, record = false) =>
    onUpdateLayer(layer.id, patch, record);

  const margin = Math.round(canvasWidth * 0.05);

  return (
    <div className="p-3 space-y-4 overflow-y-auto h-full min-h-0">
      {/* Header + Quick Actions */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-100 truncate">{layer.name}</div>
          <div className="text-[10px] uppercase tracking-wider text-slate-500">{layer.type}</div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onDuplicateSelected}
            title="Duplicate"
            className="p-1.5 rounded hover:bg-white/10 text-slate-300"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onDeleteSelected}
            title="Delete"
            className="p-1.5 rounded hover:bg-rose-500/20 text-rose-400"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 6-Way Canvas Alignment Matrix */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
          Align to Canvas
        </div>
        <div className="grid grid-cols-6 gap-1">
          <button
            type="button"
            title="Align Left"
            onClick={() => upd({ x: margin }, true)}
            className="h-8 rounded border border-white/10 bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-200"
          >
            <AlignStartVertical className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Center Horizontally"
            onClick={() => upd({ x: Math.round((canvasWidth - layer.width) / 2) }, true)}
            className="h-8 rounded border border-white/10 bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-200"
          >
            <AlignCenterHorizontal className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Align Right"
            onClick={() => upd({ x: Math.round(canvasWidth - layer.width - margin) }, true)}
            className="h-8 rounded border border-white/10 bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-200"
          >
            <AlignEndVertical className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Align Top"
            onClick={() => upd({ y: margin }, true)}
            className="h-8 rounded border border-white/10 bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-200"
          >
            <AlignStartHorizontal className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Center Vertically"
            onClick={() => upd({ y: Math.round((canvasHeight - layer.height) / 2) }, true)}
            className="h-8 rounded border border-white/10 bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-200"
          >
            <AlignCenterVertical className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Align Bottom"
            onClick={() => upd({ y: Math.round(canvasHeight - layer.height - margin) }, true)}
            className="h-8 rounded border border-white/10 bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-200"
          >
            <AlignEndHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Transform */}
      <div className="space-y-2">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
          Position & Size
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ['X', 'x', layer.x],
              ['Y', 'y', layer.y],
              ['W', 'width', layer.width],
              ['H', 'height', layer.height],
            ] as const
          ).map(([lbl, key, val]) => (
            <label
              key={key}
              className="flex items-center gap-1.5 bg-[#141926] border border-white/10 rounded px-2 h-8"
            >
              <span className="text-[10px] text-slate-400 w-4">{lbl}</span>
              <input
                type="number"
                value={Math.round(val)}
                onChange={(e) =>
                  upd({ [key]: Number(e.target.value) } as Partial<PosterLayer>, false)
                }
                className="w-full bg-transparent text-xs text-slate-100 tabular-nums focus:outline-none"
              />
            </label>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[11px] text-slate-400 space-y-1">
            <div className="flex justify-between">
              <span>Rotation</span>
              <span>{layer.rotation}°</span>
            </div>
            <input
              type="range"
              min={-180}
              max={180}
              value={layer.rotation}
              onChange={(e) => upd({ rotation: Number(e.target.value) }, false)}
              className="w-full accent-rose-500"
            />
          </label>
          <label className="text-[11px] text-slate-400 space-y-1">
            <div className="flex justify-between">
              <span>Opacity</span>
              <span>{Math.round(layer.opacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.05}
              max={1}
              step={0.05}
              value={layer.opacity}
              onChange={(e) => upd({ opacity: Number(e.target.value) }, false)}
              className="w-full accent-rose-500"
            />
          </label>
        </div>
      </div>

      {/* Text Specific Controls */}
      {layer.type === 'text' && <TextPropertiesControls layer={layer} onUpdate={upd} />}

      {/* Shape Specific Controls */}
      {layer.type === 'shape' && <ShapePropertiesControls layer={layer} onUpdate={upd} />}

      {/* Image Specific Controls */}
      {layer.type === 'image' && <ImagePropertiesControls layer={layer} onUpdate={upd} />}
    </div>
  );
};

const ShadowGlowBlock: React.FC<{
  shadow: PosterLayer extends { shadow: infer S } ? S : TextLayer['shadow'];
  glow: TextLayer['glow'];
  onChangeShadow: (s: TextLayer['shadow'], record?: boolean) => void;
  onChangeGlow: (g: TextLayer['glow'], record?: boolean) => void;
}> = ({ shadow, glow, onChangeShadow, onChangeGlow }) => (
  <div className="space-y-2 border-t border-white/10 pt-2.5">
    <div className="flex items-center justify-between">
      <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
        <input
          type="checkbox"
          checked={shadow.enabled}
          onChange={(e) => onChangeShadow({ ...shadow, enabled: e.target.checked }, true)}
          className="accent-rose-500"
        />
        Drop Shadow
      </label>
      <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
        <input
          type="checkbox"
          checked={glow.enabled}
          onChange={(e) => onChangeGlow({ ...glow, enabled: e.target.checked }, true)}
          className="accent-rose-500"
        />
        Neon Glow
      </label>
    </div>

    {shadow.enabled && (
      <div className="rounded-lg bg-black/25 border border-white/10 p-2 space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[10px] text-slate-400 space-y-0.5">
            <div className="flex justify-between">
              <span>Blur</span>
              <span>{shadow.blur}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={60}
              value={shadow.blur}
              onChange={(e) => onChangeShadow({ ...shadow, blur: Number(e.target.value) }, false)}
              className="w-full accent-rose-500"
            />
          </label>
          <label className="text-[10px] text-slate-400 space-y-0.5">
            <span>Shadow Color</span>
            <input
              type="color"
              value={shadow.color.startsWith('#') ? shadow.color : '#000000'}
              onChange={(e) => onChangeShadow({ ...shadow, color: e.target.value }, false)}
              className="w-full h-6 rounded bg-transparent border border-white/15 cursor-pointer"
            />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[10px] text-slate-400 space-y-0.5">
            <div className="flex justify-between">
              <span>Offset X</span>
              <span>{shadow.offsetX}</span>
            </div>
            <input
              type="range"
              min={-30}
              max={30}
              value={shadow.offsetX}
              onChange={(e) =>
                onChangeShadow({ ...shadow, offsetX: Number(e.target.value) }, false)
              }
              className="w-full accent-rose-500"
            />
          </label>
          <label className="text-[10px] text-slate-400 space-y-0.5">
            <div className="flex justify-between">
              <span>Offset Y</span>
              <span>{shadow.offsetY}</span>
            </div>
            <input
              type="range"
              min={-30}
              max={30}
              value={shadow.offsetY}
              onChange={(e) =>
                onChangeShadow({ ...shadow, offsetY: Number(e.target.value) }, false)
              }
              className="w-full accent-rose-500"
            />
          </label>
        </div>
      </div>
    )}

    {glow.enabled && (
      <div className="grid grid-cols-2 gap-2 rounded-lg bg-black/25 border border-white/10 p-2">
        <label className="text-[10px] text-slate-400 space-y-0.5">
          <span>Glow Color</span>
          <input
            type="color"
            value={glow.color}
            onChange={(e) => onChangeGlow({ ...glow, color: e.target.value }, false)}
            className="w-full h-6 rounded bg-transparent border border-white/15"
          />
        </label>
        <label className="text-[10px] text-slate-400 space-y-0.5">
          <div className="flex justify-between">
            <span>Intensity</span>
            <span>{glow.blur}px</span>
          </div>
          <input
            type="range"
            min={4}
            max={64}
            value={glow.blur}
            onChange={(e) => onChangeGlow({ ...glow, blur: Number(e.target.value) }, false)}
            className="w-full accent-rose-500"
          />
        </label>
      </div>
    )}
  </div>
);

const TextPropertiesControls: React.FC<{
  layer: TextLayer;
  onUpdate: (patch: Partial<TextLayer>, record?: boolean) => void;
}> = ({ layer, onUpdate }) => (
  <div className="space-y-3 border-t border-white/10 pt-3">
    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
      Typography
    </div>

    <div className="grid grid-cols-2 gap-2">
      <label className="text-[11px] text-slate-400 space-y-1">
        <div className="flex justify-between">
          <span>Size</span>
          <span>{layer.fontSize}px</span>
        </div>
        <input
          type="range"
          min={14}
          max={180}
          value={layer.fontSize}
          onChange={(e) => onUpdate({ fontSize: Number(e.target.value) }, false)}
          className="w-full accent-rose-500"
        />
      </label>
      <label className="text-[11px] text-slate-400 space-y-1">
        <span>Weight</span>
        <select
          value={layer.fontWeight}
          onChange={(e) => onUpdate({ fontWeight: Number(e.target.value) }, true)}
          className="w-full h-7 px-2 rounded bg-[#141926] border border-white/10 text-xs text-slate-100"
        >
          {[400, 500, 600, 700, 800].map((w) => (
            <option key={w} value={w}>
              {w === 400
                ? 'Regular'
                : w === 600
                  ? 'SemiBold'
                  : w === 700
                    ? 'Bold'
                    : w === 800
                      ? 'ExtraBold'
                      : w}
            </option>
          ))}
        </select>
      </label>
    </div>

    <div className="grid grid-cols-4 gap-1">
      {(
        [
          ['left', AlignLeft],
          ['center', AlignCenter],
          ['right', AlignRight],
          ['justify', AlignJustify],
        ] as const
      ).map(([align, Icon]) => (
        <button
          key={align}
          type="button"
          onClick={() => onUpdate({ textAlign: align }, true)}
          className={`h-8 rounded border flex items-center justify-center ${
            layer.textAlign === align
              ? 'border-rose-500 bg-rose-500/20 text-white'
              : 'border-white/10 bg-white/5 text-slate-300'
          }`}
        >
          <Icon className="w-3.5 h-3.5" />
        </button>
      ))}
    </div>

    <div className="grid grid-cols-4 gap-1">
      {(['auto', 'ltr', 'rtl'] as const).map((dir) => (
        <button
          key={dir}
          type="button"
          onClick={() => onUpdate({ direction: dir }, true)}
          className={`h-7 rounded border text-[10px] font-medium uppercase ${
            layer.direction === dir
              ? 'border-rose-500 bg-rose-500/20 text-white'
              : 'border-white/10 bg-white/5 text-slate-300'
          }`}
        >
          {dir}
        </button>
      ))}
      <button
        type="button"
        onClick={() => onUpdate({ uppercase: !layer.uppercase }, true)}
        className={`h-7 rounded border text-[10px] font-bold ${
          layer.uppercase
            ? 'border-rose-500 bg-rose-500/20 text-white'
            : 'border-white/10 bg-white/5 text-slate-300'
        }`}
      >
        AA
      </button>
    </div>

    <div className="grid grid-cols-2 gap-2">
      <label className="text-[11px] text-slate-400 space-y-1">
        <div className="flex justify-between">
          <span>Line Height</span>
          <span>{layer.lineHeight.toFixed(2)}</span>
        </div>
        <input
          type="range"
          min={0.9}
          max={2.4}
          step={0.05}
          value={layer.lineHeight}
          onChange={(e) => onUpdate({ lineHeight: Number(e.target.value) }, false)}
          className="w-full accent-rose-500"
        />
      </label>
      <label className="text-[11px] text-slate-400 space-y-1">
        <div className="flex justify-between">
          <span>Letter Space</span>
          <span>{layer.letterSpacing}px</span>
        </div>
        <input
          type="range"
          min={-4}
          max={18}
          step={0.5}
          value={layer.letterSpacing}
          onChange={(e) => onUpdate({ letterSpacing: Number(e.target.value) }, false)}
          className="w-full accent-rose-500"
        />
      </label>
    </div>

    {/* Base Color + Text Box Fill */}
    <div className="grid grid-cols-2 gap-2">
      <label className="text-[11px] text-slate-400 space-y-1">
        <span>Base Text Color</span>
        <input
          type="color"
          value={layer.color}
          onChange={(e) => onUpdate({ color: e.target.value, textGradient: null }, false)}
          className="w-full h-8 rounded bg-transparent border border-white/15 cursor-pointer"
        />
      </label>
      <label className="text-[11px] text-slate-400 space-y-1">
        <span>Text Box Fill</span>
        <input
          type="color"
          value={layer.backgroundColor === 'transparent' ? '#000000' : layer.backgroundColor}
          onChange={(e) =>
            onUpdate(
              {
                backgroundColor: e.target.value,
                backgroundPaddingX: layer.backgroundPaddingX || 18,
                backgroundPaddingY: layer.backgroundPaddingY || 10,
                backgroundRadius: layer.backgroundRadius || 10,
              },
              false
            )
          }
          className="w-full h-8 rounded bg-transparent border border-white/15 cursor-pointer"
        />
      </label>
    </div>
    {layer.backgroundColor !== 'transparent' && (
      <button
        type="button"
        onClick={() =>
          onUpdate(
            { backgroundColor: 'transparent', backgroundPaddingX: 0, backgroundPaddingY: 0 },
            true
          )
        }
        className="w-full h-7 rounded border border-white/10 text-[10px] text-rose-300 hover:bg-white/5"
      >
        Remove Text Box Fill
      </button>
    )}

    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span>Gradient Text Fill</span>
        {layer.textGradient && (
          <button
            type="button"
            onClick={() => onUpdate({ textGradient: null }, true)}
            className="text-rose-400 text-[10px]"
          >
            Clear
          </button>
        )}
      </div>
      <div className="grid grid-cols-6 gap-1">
        {HIGHLIGHT_GRADIENTS.map((g) => (
          <button
            key={g.label}
            type="button"
            title={g.label}
            onClick={() => onUpdate({ textGradient: g.value }, true)}
            className="h-6 rounded border border-white/20"
            style={{ background: g.value }}
          />
        ))}
      </div>
    </div>

    {/* Stroke / Outline */}
    <div className="grid grid-cols-2 gap-2 border-t border-white/10 pt-2.5">
      <label className="text-[11px] text-slate-400 space-y-1">
        <div className="flex justify-between">
          <span>Outline</span>
          <span>{layer.strokeWidth}px</span>
        </div>
        <input
          type="range"
          min={0}
          max={8}
          step={0.5}
          value={layer.strokeWidth}
          onChange={(e) => onUpdate({ strokeWidth: Number(e.target.value) }, false)}
          className="w-full accent-rose-500"
        />
      </label>
      <label className="text-[11px] text-slate-400 space-y-1">
        <span>Outline Color</span>
        <input
          type="color"
          value={layer.strokeColor}
          onChange={(e) => onUpdate({ strokeColor: e.target.value }, false)}
          className="w-full h-7 rounded bg-transparent border border-white/15 cursor-pointer"
        />
      </label>
    </div>

    <ShadowGlowBlock
      shadow={layer.shadow}
      glow={layer.glow}
      onChangeShadow={(shadow, rec) => onUpdate({ shadow }, rec)}
      onChangeGlow={(glow, rec) => onUpdate({ glow }, rec)}
    />
  </div>
);

const ShapePropertiesControls: React.FC<{
  layer: ShapeLayer;
  onUpdate: (patch: Partial<ShapeLayer>, record?: boolean) => void;
}> = ({ layer, onUpdate }) => (
  <div className="space-y-3 border-t border-white/10 pt-3">
    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
      Element Style
    </div>
    {(layer.shapeKind === 'badge-pill' ||
      layer.shapeKind === 'rounded-rect' ||
      layer.shapeKind === 'rect' ||
      layer.shapeKind === 'circle') && (
      <label className="text-[11px] text-slate-400 space-y-1 block">
        <span>Optional Label Text</span>
        <input
          type="text"
          value={layer.labelText || ''}
          onChange={(e) => onUpdate({ labelText: e.target.value }, false)}
          placeholder="e.g. LIVE NOW"
          className="w-full h-8 px-2.5 rounded bg-[#141926] border border-white/15 text-xs text-slate-100"
        />
      </label>
    )}
    <div className="grid grid-cols-2 gap-2">
      <label className="text-[11px] text-slate-400 space-y-1">
        <span>Fill Color</span>
        <input
          type="color"
          value={layer.fillColor.startsWith('#') ? layer.fillColor : '#dc2626'}
          onChange={(e) => onUpdate({ fillColor: e.target.value, fillGradient: null }, false)}
          className="w-full h-8 rounded bg-transparent border border-white/15 cursor-pointer"
        />
      </label>
      <label className="text-[11px] text-slate-400 space-y-1">
        <span>Stroke Color</span>
        <input
          type="color"
          value={layer.strokeColor.startsWith('#') ? layer.strokeColor : '#ffffff'}
          onChange={(e) =>
            onUpdate(
              { strokeColor: e.target.value, strokeWidth: layer.strokeWidth || 4 },
              false
            )
          }
          className="w-full h-8 rounded bg-transparent border border-white/15 cursor-pointer"
        />
      </label>
    </div>

    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span>Gradient Fill</span>
        {layer.fillGradient && (
          <button
            type="button"
            onClick={() => onUpdate({ fillGradient: null }, true)}
            className="text-rose-400 text-[10px]"
          >
            Clear
          </button>
        )}
      </div>
      <div className="grid grid-cols-6 gap-1">
        {HIGHLIGHT_GRADIENTS.map((g) => (
          <button
            key={g.label}
            type="button"
            title={g.label}
            onClick={() => onUpdate({ fillGradient: g.value }, true)}
            className="h-6 rounded border border-white/20"
            style={{ background: g.value }}
          />
        ))}
      </div>
    </div>

    <div className="grid grid-cols-2 gap-2">
      <label className="text-[11px] text-slate-400 space-y-1">
        <div className="flex justify-between">
          <span>Stroke Width</span>
          <span>{layer.strokeWidth}px</span>
        </div>
        <input
          type="range"
          min={0}
          max={20}
          value={layer.strokeWidth}
          onChange={(e) => onUpdate({ strokeWidth: Number(e.target.value) }, false)}
          className="w-full accent-rose-500"
        />
      </label>
      <label className="text-[11px] text-slate-400 space-y-1">
        <div className="flex justify-between">
          <span>Radius</span>
          <span>{layer.borderRadius}px</span>
        </div>
        <input
          type="range"
          min={0}
          max={120}
          value={layer.borderRadius}
          onChange={(e) => onUpdate({ borderRadius: Number(e.target.value) }, false)}
          className="w-full accent-rose-500"
        />
      </label>
    </div>

    <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
      <input
        type="checkbox"
        checked={Boolean(layer.dashed)}
        onChange={(e) => onUpdate({ dashed: e.target.checked }, true)}
        className="accent-rose-500"
      />
      Dashed Border Stroke
    </label>

    <ShadowGlowBlock
      shadow={layer.shadow}
      glow={layer.glow}
      onChangeShadow={(shadow, rec) => onUpdate({ shadow }, rec)}
      onChangeGlow={(glow, rec) => onUpdate({ glow }, rec)}
    />
  </div>
);

const ImagePropertiesControls: React.FC<{
  layer: ImageLayer;
  onUpdate: (patch: Partial<ImageLayer>, record?: boolean) => void;
}> = ({ layer, onUpdate }) => (
  <div className="space-y-3 border-t border-white/10 pt-3">
    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
      Image Tone & Crop
    </div>
    {(
      [
        ['Brightness', 'brightness', 40, 180, layer.brightness],
        ['Contrast', 'contrast', 40, 180, layer.contrast],
        ['Saturation', 'saturation', 0, 200, layer.saturation],
        ['Crop Top %', 'cropTop', 0, 40, layer.cropTop],
        ['Crop Bottom %', 'cropBottom', 0, 42, layer.cropBottom],
      ] as const
    ).map(([lbl, key, min, max, val]) => (
      <label key={key} className="text-[11px] text-slate-400 space-y-1 block">
        <div className="flex justify-between">
          <span>{lbl}</span>
          <span>{val}%</span>
        </div>
        <input
          type="range"
          min={min}
          max={max}
          value={val}
          onChange={(e) =>
            onUpdate({ [key]: Number(e.target.value) } as Partial<ImageLayer>, false)
          }
          className="w-full accent-rose-500"
        />
      </label>
    ))}
    <ShadowGlowBlock
      shadow={layer.shadow}
      glow={layer.glow}
      onChangeShadow={(shadow, rec) => onUpdate({ shadow }, rec)}
      onChangeGlow={(glow, rec) => onUpdate({ glow }, rec)}
    />
  </div>
);
