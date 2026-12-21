import React from 'react';
import { AlignCenter, AlignLeft, AlignRight } from 'lucide-react';
import { FontSelector } from './FontSelector.tsx';
import type { RetroFooterConfig, RetroTextAlign, RetroTextConfig } from '../../types/retroSms.ts';

interface TextEditorPanelProps {
  text: RetroTextConfig;
  footer: RetroFooterConfig;
  onTextChange: (patch: Partial<RetroTextConfig>) => void;
  onFooterChange: (patch: Partial<RetroFooterConfig>) => void;
}

export const TextEditorPanel: React.FC<TextEditorPanelProps> = ({
  text,
  footer,
  onTextChange,
  onFooterChange,
}) => {
  const alignments: Array<{ id: RetroTextAlign; label: string; icon: typeof AlignLeft }> = [
    { id: 'left', label: 'Left', icon: AlignLeft },
    { id: 'center', label: 'Center', icon: AlignCenter },
    { id: 'right', label: 'Right', icon: AlignRight },
  ];

  return (
    <div className="space-y-5">
      {/* Main SMS Text */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="retro-sms-message" className="text-xs font-medium text-neutral-200">
            Message Text (বাংলা / English)
          </label>
          <button
            type="button"
            onClick={() => onTextChange({ content: '' })}
            className="text-[11px] text-neutral-400 hover:text-white transition-colors"
          >
            Clear
          </button>
        </div>
        <textarea
          id="retro-sms-message"
          rows={5}
          value={text.content}
          onChange={(e) => onTextChange({ content: e.target.value })}
          placeholder="বাংলা বা English SMS লিখুন..."
          className="w-full rounded-lg bg-neutral-900 border border-white/10 px-3 py-2.5 text-sm leading-relaxed text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#FF9900]"
          style={{ fontFamily: "'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif" }}
        />
      </div>

      {/* Alignment & Style toggles */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <span className="text-[11px] text-neutral-400 block">Alignment</span>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-neutral-900 border border-white/10">
            {alignments.map((a) => {
              const Icon = a.icon;
              const active = text.align === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  aria-label={`Align ${a.label}`}
                  onClick={() => onTextChange({ align: a.id })}
                  className={`flex items-center justify-center rounded-md min-h-[36px] transition-colors ${
                    active ? 'bg-[#FF9900] text-black' : 'text-neutral-300 hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              );
            })}
          </div>
        </div>

        <label className="space-y-1.5 block">
          <span className="text-[11px] text-neutral-400 block">Text Color</span>
          <div className="flex items-center gap-2 bg-neutral-900 border border-white/10 rounded-lg px-2 py-1.5 min-h-[44px]">
            <input
              type="color"
              value={/^#[0-9a-f]{6}$/i.test(text.color) ? text.color : '#0B0702'}
              onChange={(e) => onTextChange({ color: e.target.value })}
              className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent p-0 shrink-0"
            />
            <input
              type="text"
              value={text.color}
              onChange={(e) => onTextChange({ color: e.target.value })}
              className="w-full min-w-0 bg-transparent text-xs font-mono tabular-nums text-white focus:outline-none"
            />
          </div>
        </label>
      </div>

      {/* Bold & Pixel toggle */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onTextChange({ bold: !text.bold })}
          className={`px-3 py-2.5 rounded-lg text-xs font-medium border transition-colors min-h-[40px] ${
            text.bold
              ? 'bg-[#FF9900]/16 border-[#FF9900]/70 text-white'
              : 'bg-neutral-900 border-white/10 text-neutral-400 hover:text-white'
          }`}
        >
          Bold Weight: {text.bold ? 'On' : 'Off'}
        </button>
        <button
          type="button"
          onClick={() => onTextChange({ pixelEffect: !text.pixelEffect })}
          className={`px-3 py-2.5 rounded-lg text-xs font-medium border transition-colors min-h-[40px] ${
            text.pixelEffect
              ? 'bg-[#FF9900]/16 border-[#FF9900]/70 text-white'
              : 'bg-neutral-900 border-white/10 text-neutral-400 hover:text-white'
          }`}
        >
          Pixel Crisp: {text.pixelEffect ? 'On' : 'Off'}
        </button>
      </div>

      {/* Typography Sliders */}
      <div className="space-y-3">
        <label className="space-y-1 block">
          <div className="flex justify-between text-xs">
            <span className="text-neutral-300">Font Size</span>
            <span className="font-mono tabular-nums text-neutral-400">{text.fontSize}px</span>
          </div>
          <input
            type="range"
            min={14}
            max={48}
            value={text.fontSize}
            onChange={(e) => onTextChange({ fontSize: Number(e.target.value) })}
            className="w-full accent-[#FF9900]"
          />
        </label>

        <label className="space-y-1 block">
          <div className="flex justify-between text-xs">
            <span className="text-neutral-300">Line Spacing</span>
            <span className="font-mono tabular-nums text-neutral-400">
              {text.lineHeight.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min={1.0}
            max={2.2}
            step={0.05}
            value={text.lineHeight}
            onChange={(e) => onTextChange({ lineHeight: Number(e.target.value) })}
            className="w-full accent-[#FF9900]"
          />
        </label>

        <label className="space-y-1 block">
          <div className="flex justify-between text-xs">
            <span className="text-neutral-300">Letter Spacing</span>
            <span className="font-mono tabular-nums text-neutral-400">
              {text.letterSpacing.toFixed(1)}px
            </span>
          </div>
          <input
            type="range"
            min={-1.5}
            max={6}
            step={0.2}
            value={text.letterSpacing}
            onChange={(e) => onTextChange({ letterSpacing: Number(e.target.value) })}
            className="w-full accent-[#FF9900]"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1 block">
            <div className="flex justify-between text-[11px]">
              <span className="text-neutral-400">Offset X</span>
              <span className="font-mono tabular-nums text-neutral-400">{text.offsetX}px</span>
            </div>
            <input
              type="range"
              min={-100}
              max={100}
              value={text.offsetX}
              onChange={(e) => onTextChange({ offsetX: Number(e.target.value) })}
              className="w-full accent-[#FF9900]"
            />
          </label>
          <label className="space-y-1 block">
            <div className="flex justify-between text-[11px]">
              <span className="text-neutral-400">Offset Y</span>
              <span className="font-mono tabular-nums text-neutral-400">{text.offsetY}px</span>
            </div>
            <input
              type="range"
              min={-110}
              max={110}
              value={text.offsetY}
              onChange={(e) => onTextChange({ offsetY: Number(e.target.value) })}
              className="w-full accent-[#FF9900]"
            />
          </label>
        </div>
      </div>

      {/* Main font picker */}
      <div className="pt-2 border-t border-white/10">
        <FontSelector
          label="Message Font"
          value={text.fontId}
          onChange={(fontId) => onTextChange({ fontId })}
        />
      </div>

      {/* Bottom Signature & Softkeys Editor */}
      <div className="pt-4 border-t border-white/10 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-white">Bottom Signature &amp; Softkeys</h3>
          <button
            type="button"
            onClick={() => onFooterChange({ signatureVisible: !footer.signatureVisible })}
            className="text-[11px] text-[#FF9900] hover:underline"
          >
            {footer.signatureVisible ? 'Hide signature' : 'Show signature'}
          </button>
        </div>

        <label className="space-y-1 block">
          <span className="text-[11px] text-neutral-400 block">Signature Text</span>
          <input
            type="text"
            value={footer.signature}
            onChange={(e) => onFooterChange({ signature: e.target.value })}
            placeholder="Tukutuku / Faisal Ahmed / FSL TRADER"
            className="w-full rounded-lg bg-neutral-900 border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#FF9900]"
          />
        </label>

        <div className="flex flex-wrap gap-1.5">
          {['Tukutuku', 'Faisal Ahmed', 'FSL TRADER', 'FAIZA AI'].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => onFooterChange({ signature: preset, signatureVisible: true })}
              className="px-2.5 py-1.5 rounded-md text-[11px] bg-neutral-900 border border-white/10 text-neutral-300 hover:border-[#FF9900]/60 hover:text-white transition-colors"
            >
              {preset}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="space-y-1 block">
            <span className="text-[11px] text-neutral-400 block">Bottom-Left Label</span>
            <input
              type="text"
              value={footer.menuLabel}
              onChange={(e) => onFooterChange({ menuLabel: e.target.value })}
              className="w-full rounded-lg bg-neutral-900 border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#FF9900]"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-[11px] text-neutral-400 block">Bottom-Right Label</span>
            <input
              type="text"
              value={footer.backLabel}
              onChange={(e) => onFooterChange({ backLabel: e.target.value })}
              className="w-full rounded-lg bg-neutral-900 border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#FF9900]"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1 block">
            <div className="flex justify-between text-[11px]">
              <span className="text-neutral-400">Signature Size</span>
              <span className="font-mono tabular-nums text-neutral-400">
                {footer.signatureSize}px
              </span>
            </div>
            <input
              type="range"
              min={12}
              max={38}
              value={footer.signatureSize}
              onChange={(e) => onFooterChange({ signatureSize: Number(e.target.value) })}
              className="w-full accent-[#FF9900]"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-[11px] text-neutral-400 block">Signature Color</span>
            <div className="flex items-center gap-1.5 bg-neutral-900 border border-white/10 rounded-lg px-2 py-1">
              <input
                type="color"
                value={/^#[0-9a-f]{6}$/i.test(footer.signatureColor) ? footer.signatureColor : '#0B0702'}
                onChange={(e) => onFooterChange({ signatureColor: e.target.value })}
                className="w-6 h-6 rounded border-0 bg-transparent p-0 cursor-pointer shrink-0"
              />
              <input
                type="text"
                value={footer.signatureColor}
                onChange={(e) => onFooterChange({ signatureColor: e.target.value })}
                className="w-full min-w-0 bg-transparent text-[11px] font-mono tabular-nums text-white focus:outline-none"
              />
            </div>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1 block">
            <div className="flex justify-between text-[11px]">
              <span className="text-neutral-400">Sig. Offset X</span>
              <span className="font-mono tabular-nums text-neutral-400">{footer.signatureOffsetX}px</span>
            </div>
            <input
              type="range"
              min={-80}
              max={80}
              value={footer.signatureOffsetX}
              onChange={(e) => onFooterChange({ signatureOffsetX: Number(e.target.value) })}
              className="w-full accent-[#FF9900]"
            />
          </label>
          <label className="space-y-1 block">
            <div className="flex justify-between text-[11px]">
              <span className="text-neutral-400">Sig. Offset Y</span>
              <span className="font-mono tabular-nums text-neutral-400">{footer.signatureOffsetY}px</span>
            </div>
            <input
              type="range"
              min={-30}
              max={20}
              value={footer.signatureOffsetY}
              onChange={(e) => onFooterChange({ signatureOffsetY: Number(e.target.value) })}
              className="w-full accent-[#FF9900]"
            />
          </label>
        </div>

        <button
          type="button"
          onClick={() => onFooterChange({ showSoftkeys: !footer.showSoftkeys })}
          className={`w-full px-3 py-2 rounded-lg text-xs font-medium border transition-colors min-h-[40px] ${
            footer.showSoftkeys
              ? 'bg-[#FF9900]/14 border-[#FF9900]/60 text-white'
              : 'bg-neutral-900 border-white/10 text-neutral-400'
          }`}
        >
          Menu / Back Labels: {footer.showSoftkeys ? 'Visible' : 'Hidden'}
        </button>

        <FontSelector
          label="Signature Font"
          value={footer.signatureFontId}
          onChange={(signatureFontId) => onFooterChange({ signatureFontId })}
        />
      </div>
    </div>
  );
};
