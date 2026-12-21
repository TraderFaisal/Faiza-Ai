import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  buildBarrelClipPathD,
  buildScreenBackgroundCss,
  formatRetroClock,
  getBatteryBars,
  getRetroFontFamily,
} from '../../constants/retroSmsPresets.ts';
import type { RetroSmsDesign } from '../../types/retroSms.ts';

interface RetroScreenPreviewProps {
  design: RetroSmsDesign;
  /** Optional ref attached to the outer framed container (for full wallpaper export) */
  frameRef?: React.RefObject<HTMLDivElement | null>;
  /** Optional ref attached to the LCD screen element itself (for screen-only export) */
  screenRef?: React.RefObject<HTMLDivElement | null>;
  /** Scale factor applied visually (does not alter exported intrinsic size) */
  visualScale?: number;
  /** Optional className for container positioning */
  className?: string;
}

const PixelAntennaSignal: React.FC<{ bars: number; color: string }> = ({ bars, color }) => {
  const safeBars = Math.max(0, Math.min(4, Math.round(bars)));
  return (
    <svg
      width="38"
      height="26"
      viewBox="0 0 38 26"
      fill="none"
      aria-label={`Signal strength ${safeBars} of 4`}
      className="shrink-0"
      style={{ shapeRendering: 'crispEdges' }}
    >
      {/* Classic Nokia Y-antenna */}
      <rect x="2" y="2" width="14" height="3" fill={color} />
      <rect x="2" y="5" width="3" height="3" fill={color} />
      <rect x="13" y="5" width="3" height="3" fill={color} />
      <rect x="5" y="8" width="3" height="3" fill={color} />
      <rect x="10" y="8" width="3" height="3" fill={color} />
      <rect x="7.5" y="10" width="3" height="14" fill={color} />
      {/* 4 ascending signal bars */}
      <rect
        x="14"
        y="18"
        width="3.5"
        height="6"
        fill={color}
        opacity={safeBars >= 1 ? 1 : 0.2}
      />
      <rect
        x="20"
        y="13"
        width="3.5"
        height="11"
        fill={color}
        opacity={safeBars >= 2 ? 1 : 0.2}
      />
      <rect
        x="26"
        y="8"
        width="3.5"
        height="16"
        fill={color}
        opacity={safeBars >= 3 ? 1 : 0.2}
      />
      <rect
        x="32"
        y="2"
        width="3.5"
        height="22"
        fill={color}
        opacity={safeBars >= 4 ? 1 : 0.2}
      />
    </svg>
  );
};

const PixelMessageEnvelope: React.FC<{ color: string }> = ({ color }) => (
  <svg
    width="28"
    height="22"
    viewBox="0 0 28 22"
    fill="none"
    aria-label="Unread message"
    className="shrink-0"
    style={{ shapeRendering: 'crispEdges' }}
  >
    <rect x="1" y="2" width="26" height="18" stroke={color} strokeWidth="2.5" />
    <path
      d="M2.5 3.5L14 12.5L25.5 3.5"
      stroke={color}
      strokeWidth="2.4"
      strokeLinejoin="miter"
    />
    <path d="M2.5 18.5L10.5 10.5M25.5 18.5L17.5 10.5" stroke={color} strokeWidth="1.9" />
  </svg>
);

const PixelBatteryIcon: React.FC<{ percent: number; color: string }> = ({ percent, color }) => {
  const bars = getBatteryBars(percent);
  return (
    <svg
      width="32"
      height="19"
      viewBox="0 0 32 19"
      fill="none"
      aria-label={`Battery ${Math.round(percent)}%`}
      className="shrink-0"
      style={{ shapeRendering: 'crispEdges' }}
    >
      {/* Left terminal nub (faithful to retro Nokia top-right orientation) */}
      <rect x="1" y="6" width="3" height="7" fill={color} />
      {/* Body */}
      <rect x="4" y="2" width="26" height="15" stroke={color} strokeWidth="2.2" />
      {/* 4 charge segments */}
      <rect x="7" y="5" width="4" height="9" fill={color} opacity={bars >= 4 ? 1 : 0.18} />
      <rect x="12.5" y="5" width="4" height="9" fill={color} opacity={bars >= 3 ? 1 : 0.18} />
      <rect x="18" y="5" width="4" height="9" fill={color} opacity={bars >= 2 ? 1 : 0.18} />
      <rect x="23.5" y="5" width="4" height="9" fill={color} opacity={bars >= 1 ? 1 : 0.18} />
    </svg>
  );
};

export const RetroScreenPreview: React.FC<RetroScreenPreviewProps> = ({
  design,
  frameRef,
  screenRef,
  visualScale = 1,
  className = '',
}) => {
  const rawClipId = useId();
  const clipId = `retro-barrel-${rawClipId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const noiseId = `retro-noise-${rawClipId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const [liveTimeStr, setLiveTimeStr] = useState(() => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  });

  useEffect(() => {
    if (!design.statusBar.useLiveClock) return;
    const tick = () => {
      const now = new Date();
      setLiveTimeStr(
        `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      );
    };
    tick();
    const id = setInterval(tick, 15_000);
    return () => clearInterval(id);
  }, [design.statusBar.useLiveClock]);

  const bgCss = useMemo(() => buildScreenBackgroundCss(design.background), [design.background]);
  const barrelD = useMemo(
    () => buildBarrelClipPathD(design.effects.vintageDistortion),
    [design.effects.vintageDistortion]
  );

  const mainFontFamily = getRetroFontFamily(design.text.fontId);
  const sigFontFamily = getRetroFontFamily(design.footer.signatureFontId);
  const clockSource = design.statusBar.useLiveClock ? liveTimeStr : design.statusBar.clockValue;
  const displayClock = formatRetroClock(clockSource, design.statusBar.clockFormat);

  const effectsActive = design.effects.visible;
  const glowColor = design.background.color2 || design.background.color1 || '#FF9500';
  const hasPerspective =
    effectsActive && (design.effects.perspectiveX !== 0 || design.effects.perspectiveY !== 0);

  const framePadding = design.effects.blackBackdrop ? 32 : 0;
  const useClip = effectsActive && design.effects.vintageDistortion > 2;

  const textShadowStyle =
    effectsActive && design.effects.textShadow > 0
      ? `${design.effects.textShadow * 0.6}px ${design.effects.textShadow * 0.8}px 0px rgba(0,0,0,${Math.min(0.45, 0.14 + design.effects.textShadow * 0.05)})`
      : 'none';

  const imgStyle = useMemo<React.CSSProperties>(() => {
    if (!design.image) return {};
    const img = design.image;
    let filter = 'none';
    let mixBlendMode: React.CSSProperties['mixBlendMode'] = 'normal';
    if (img.blendMode === 'retro-mono') {
      filter = 'grayscale(1) contrast(1.45) brightness(0.95)';
      mixBlendMode = 'multiply';
    } else if (img.blendMode === 'multiply') {
      mixBlendMode = 'multiply';
    }
    return {
      width: `${img.size}px`,
      height: 'auto',
      maxWidth: '90%',
      maxHeight: '85%',
      objectFit: 'contain',
      opacity: img.opacity,
      transform: `translate(${img.offsetX}px, ${img.offsetY}px) rotate(${img.rotation}deg)`,
      filter,
      mixBlendMode,
      imageRendering: img.blendMode === 'retro-mono' ? 'pixelated' : 'auto',
      pointerEvents: 'none',
      userSelect: 'none',
    };
  }, [design.image]);

  const intrinsicWidth = design.effects.screenWidth + framePadding * 2;
  const intrinsicHeight = design.effects.screenHeight + framePadding * 2;
  const scaledWidth = Math.round(intrinsicWidth * visualScale);
  const scaledHeight = Math.round(intrinsicHeight * visualScale);

  const screenFilter = effectsActive
    ? `brightness(${(design.background.brightness / 100) * (design.effects.brightness / 100)}) contrast(${design.effects.contrast / 100})`
    : `brightness(${design.background.brightness / 100})`;

  return (
    <div
      className={`relative shrink-0 ${className}`}
      style={{
        width: `${scaledWidth}px`,
        height: `${scaledHeight}px`,
      }}
    >
      <div
        className="absolute top-0 left-0 flex items-center justify-center"
        style={{
          width: `${intrinsicWidth}px`,
          height: `${intrinsicHeight}px`,
          transform: visualScale !== 1 ? `scale(${visualScale})` : undefined,
          transformOrigin: 'top left',
        }}
      >
        {/* Inline SVG defs for true barrel-curve LCD mask & noise grain */}
        <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
        <defs>
          <clipPath id={clipId} clipPathUnits="objectBoundingBox">
            <path d={barrelD} />
          </clipPath>
          <filter id={noiseId} x="0%" y="0%" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.85"
              numOctaves="2"
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>
      </svg>

      {/* Outer Framed Backdrop Container (captured for "Framed Wallpaper" export) */}
      <div
        ref={frameRef}
        className="relative flex items-center justify-center overflow-hidden"
        style={{
          backgroundColor: design.effects.blackBackdrop ? design.effects.backdropColor || '#000000' : 'transparent',
          padding: `${framePadding}px`,
          borderRadius: design.effects.blackBackdrop ? '18px' : '0px',
          perspective: hasPerspective ? '1000px' : undefined,
        }}
      >
        {/* Outer Screen Glow wrapper (outside clip-path so glow radiates smoothly onto black bezel) */}
        <div
          style={{
            transform: hasPerspective
              ? `rotateX(${design.effects.perspectiveX}deg) rotateY(${design.effects.perspectiveY}deg)`
              : undefined,
            transformStyle: 'preserve-3d',
            filter:
              effectsActive && design.effects.screenGlow > 0
                ? `drop-shadow(0 0 ${Math.round(design.effects.screenGlow * 0.48)}px ${glowColor}99)`
                : undefined,
          }}
        >
          {/* LCD Screen Surface (captured for "Screen Only" export) */}
          <div
            ref={screenRef}
            className="relative flex flex-col justify-between overflow-hidden select-none"
            style={{
              width: `${design.effects.screenWidth}px`,
              height: `${design.effects.screenHeight}px`,
              padding: `${design.effects.padding}px`,
              background: bgCss,
              borderRadius: useClip ? '0px' : `${design.effects.borderRadius}px`,
              clipPath: useClip ? `url(#${clipId})` : undefined,
              WebkitClipPath: useClip ? `url(#${clipId})` : undefined,
              filter: screenFilter,
            }}
          >
            {/* Subtle backlit LCD inner edge vignette */}
            {effectsActive && design.effects.screenTexture > 0 && (
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: `radial-gradient(ellipse 80% 78% at 50% 50%, rgba(255,255,255,${(design.effects.screenTexture / 100) * 0.14}) 0%, rgba(0,0,0,0) 58%, rgba(0,0,0,${(design.effects.screenTexture / 100) * 0.36}) 100%)`,
                }}
              />
            )}

            {/* Pixel LCD dot matrix grid */}
            {effectsActive && design.effects.pixelGrid > 0 && (
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none"
                style={{
                  opacity: (design.effects.pixelGrid / 100) * 0.28,
                  backgroundImage:
                    'linear-gradient(to right, rgba(0,0,0,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.22) 1px, transparent 1px)',
                  backgroundSize: '3px 3px',
                }}
              />
            )}

            {/* CRT Horizontal Scanlines */}
            {effectsActive && design.effects.scanlines > 0 && (
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none"
                style={{
                  opacity: (design.effects.scanlines / 100) * 0.32,
                  backgroundImage:
                    'repeating-linear-gradient(to bottom, rgba(0,0,0,0.35) 0px, rgba(0,0,0,0.35) 1px, transparent 1px, transparent 3px)',
                }}
              />
            )}

            {/* Vintage Grain Noise */}
            {effectsActive && design.effects.noise > 0 && (
              <svg
                aria-hidden="true"
                className="absolute inset-0 w-full h-full pointer-events-none"
                style={{
                  opacity: (design.effects.noise / 100) * 0.18,
                  mixBlendMode: 'overlay',
                }}
              >
                <rect width="100%" height="100%" filter={`url(#${noiseId})`} />
              </svg>
            )}

            {/* Custom-placed uploaded image layer */}
            {design.image && design.image.visible && design.image.placement === 'custom' && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                <img src={design.image.dataUrl} alt={design.image.name} style={imgStyle} />
              </div>
            )}

            {/* TOP STATUS BAR */}
            <div
              className="relative z-20 flex items-center justify-between gap-2"
              style={{
                opacity: design.statusBar.visible ? 1 : 0,
                pointerEvents: 'none',
                transform: `scale(${design.statusBar.scale})`,
                transformOrigin: 'top center',
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {design.statusBar.showSignal && (
                  <PixelAntennaSignal
                    bars={design.statusBar.signalStrength}
                    color={design.statusBar.iconColor}
                  />
                )}
                {design.statusBar.showNetwork && design.statusBar.networkLabel && (
                  <span
                    className="font-bold leading-none tracking-tight"
                    style={{
                      fontFamily: "'Silkscreen', 'VT323', monospace",
                      fontSize: '13px',
                      color: design.statusBar.iconColor,
                    }}
                  >
                    {design.statusBar.networkLabel}
                  </span>
                )}
                {design.statusBar.showMessage && (
                  <PixelMessageEnvelope color={design.statusBar.iconColor} />
                )}
                {design.image &&
                  design.image.visible &&
                  design.image.placement === 'statusbar' && (
                    <img
                      src={design.image.dataUrl}
                      alt={design.image.name}
                      style={{
                        ...imgStyle,
                        maxHeight: '28px',
                        width: `${Math.min(64, design.image.size)}px`,
                      }}
                    />
                  )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {design.statusBar.showClock && (
                  <span
                    className="font-bold leading-none tabular-nums"
                    style={{
                      fontFamily: "'Silkscreen', 'VT323', monospace",
                      fontSize: design.statusBar.clockFormat === '12h' ? '14px' : '18px',
                      letterSpacing: '-0.5px',
                      color: design.statusBar.iconColor,
                      textShadow: textShadowStyle,
                    }}
                  >
                    {displayClock}
                  </span>
                )}
                {design.statusBar.showBatteryPercent && (
                  <span
                    className="font-bold leading-none tabular-nums"
                    style={{
                      fontFamily: "'Silkscreen', 'VT323', monospace",
                      fontSize: '11px',
                      color: design.statusBar.iconColor,
                    }}
                  >
                    {Math.round(design.statusBar.batteryPercent)}%
                  </span>
                )}
                {design.statusBar.showBattery && (
                  <PixelBatteryIcon
                    percent={design.statusBar.batteryPercent}
                    color={design.statusBar.iconColor}
                  />
                )}
              </div>
            </div>

            {/* CENTER MESSAGE & OPTIONAL IMAGE */}
            <div className="relative z-20 flex-1 flex flex-col items-center justify-center min-h-0 py-3">
              {design.image && design.image.visible && design.image.placement === 'center' && (
                <div className="mb-2 flex items-center justify-center">
                  <img src={design.image.dataUrl} alt={design.image.name} style={imgStyle} />
                </div>
              )}

              {design.text.visible && (
                <div
                  className="w-full break-words whitespace-pre-wrap"
                  style={{
                    fontFamily: mainFontFamily,
                    fontSize: `${design.text.fontSize}px`,
                    lineHeight: design.text.lineHeight,
                    letterSpacing: `${design.text.letterSpacing}px`,
                    textAlign: design.text.align,
                    color: design.text.color,
                    fontWeight: design.text.bold ? 700 : 400,
                    transform: `translate(${design.text.offsetX}px, ${design.text.offsetY}px)`,
                    textShadow: design.text.pixelEffect
                      ? `${textShadowStyle !== 'none' ? `${textShadowStyle}, ` : ''}0.4px 0 0 ${design.text.color}88`
                      : textShadowStyle,
                    WebkitFontSmoothing: design.text.pixelEffect ? 'none' : 'antialiased',
                  }}
                >
                  {design.text.content}
                </div>
              )}
            </div>

            {/* BOTTOM SOFTKEYS & SIGNATURE */}
            <div
              className="relative z-20 grid grid-cols-[1fr_auto_1fr] items-end gap-2 pt-1"
              style={{
                opacity: design.footer.visible ? 1 : 0,
              }}
            >
              <span
                className="text-left leading-none truncate"
                style={{
                  opacity: design.footer.showSoftkeys ? 1 : 0,
                  fontFamily: "'Silkscreen', 'Pixelify Sans', 'Noto Sans Bengali', monospace",
                  fontSize: '18px',
                  fontWeight: 700,
                  color: design.statusBar.iconColor,
                  textShadow: textShadowStyle,
                }}
              >
                {design.footer.menuLabel || 'Menu'}
              </span>

              <div className="flex flex-col items-center justify-end min-w-0">
                {design.image &&
                  design.image.visible &&
                  design.image.placement === 'signature' && (
                    <img
                      src={design.image.dataUrl}
                      alt={design.image.name}
                      className="mb-0.5"
                      style={{
                        ...imgStyle,
                        maxHeight: '42px',
                        width: `${Math.min(110, design.image.size)}px`,
                      }}
                    />
                  )}
                {design.footer.signatureVisible && (
                  <span
                    className="leading-none whitespace-nowrap"
                    style={{
                      fontFamily: sigFontFamily,
                      fontSize: `${design.footer.signatureSize}px`,
                      fontWeight: 700,
                      color: design.footer.signatureColor,
                      transform: `translate(${design.footer.signatureOffsetX}px, ${design.footer.signatureOffsetY}px)`,
                      textShadow: textShadowStyle,
                    }}
                  >
                    {design.footer.signature}
                  </span>
                )}
              </div>

              <span
                className="text-right leading-none truncate"
                style={{
                  opacity: design.footer.showSoftkeys ? 1 : 0,
                  fontFamily: "'Silkscreen', 'Pixelify Sans', 'Noto Sans Bengali', monospace",
                  fontSize: '18px',
                  fontWeight: 700,
                  color: design.statusBar.iconColor,
                  textShadow: textShadowStyle,
                }}
              >
                {design.footer.backLabel || 'Back'}
              </span>
            </div>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
};
