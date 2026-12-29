import React, { useMemo } from 'react';
import { ImagePlus } from 'lucide-react';
import type {
  ImageLayer,
  PosterBackground,
  PosterFontDef,
  PosterLayer,
  TextLayer,
} from '../../types/posterStudio.ts';
import { buildPatternDataUri } from '../../services/posterStudio/backgroundPresets.ts';
import { buildClipPath, buildImageOutlineFilter } from '../../services/posterStudio/documentUtils.ts';
import { getFontCssStack } from '../../services/posterStudio/fontRegistry.ts';
import { ShapeRenderer } from './ShapeRenderer.tsx';

interface PosterRenderSurfaceProps {
  width: number;
  height: number;
  background: PosterBackground;
  layers: PosterLayer[];
  customFonts?: PosterFontDef[];
  exportMode?: boolean;
  /** Lightweight mode for gallery thumbnails: disables expensive GPU blur/shadow/noise filters */
  thumbnailMode?: boolean;
  transparentBackground?: boolean;
  /** Optional interactive handlers when used inside the editor */
  selectedIds?: string[];
  editingTextId?: string | null;
  onLayerPointerDown?: (e: React.PointerEvent, layer: PosterLayer) => void;
  onLayerDoubleClick?: (layer: PosterLayer) => void;
  onPlaceholderClick?: (layer: ImageLayer) => void;
  renderSelectionOverlay?: (layer: PosterLayer) => React.ReactNode;
  surfaceRef?: React.RefObject<HTMLDivElement | null>;
}

const TextLayerViewBase: React.FC<{
  layer: TextLayer;
  customFonts: PosterFontDef[];
  thumbnailMode?: boolean;
}> = ({ layer, customFonts, thumbnailMode = false }) => {
  const fontStack = getFontCssStack(layer.fontFamily, customFonts);
  const textShadowParts: string[] = [];
  if (!thumbnailMode) {
    if (layer.shadow?.enabled) {
      textShadowParts.push(
        `${layer.shadow.offsetX}px ${layer.shadow.offsetY}px ${layer.shadow.blur}px ${layer.shadow.color}`
      );
    }
    if (layer.glow?.enabled) {
      textShadowParts.push(`0 0 ${layer.glow.blur}px ${layer.glow.color}`);
    }
  }

  return (
    <div
      className="w-full h-full flex flex-col justify-start overflow-visible"
      style={{
        fontFamily: fontStack,
        fontSize: `${layer.fontSize}px`,
        fontWeight: layer.fontWeight,
        fontStyle: layer.fontStyle,
        textAlign: layer.textAlign,
        direction: layer.direction === 'auto' ? undefined : layer.direction,
        lineHeight: layer.lineHeight,
        letterSpacing: `${layer.letterSpacing}px`,
        color: layer.color,
        backgroundColor: layer.backgroundColor !== 'transparent' ? layer.backgroundColor : undefined,
        padding:
          layer.backgroundPaddingX || layer.backgroundPaddingY
            ? `${layer.backgroundPaddingY}px ${layer.backgroundPaddingX}px`
            : undefined,
        borderRadius: layer.backgroundRadius ? `${layer.backgroundRadius}px` : undefined,
        border:
          layer.backgroundBorderWidth > 0
            ? `${layer.backgroundBorderWidth}px solid ${layer.backgroundBorderColor}`
            : undefined,
        textShadow: textShadowParts.join(', ') || undefined,
        textTransform: layer.uppercase ? 'uppercase' : undefined,
        WebkitTextStroke:
          !thumbnailMode && layer.strokeWidth > 0
            ? `${layer.strokeWidth}px ${layer.strokeColor}`
            : undefined,
        paintOrder: !thumbnailMode && layer.strokeWidth > 0 ? 'stroke fill' : undefined,
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
      }}
    >
      <div
        style={{
          backgroundImage: layer.textGradient || undefined,
          WebkitBackgroundClip: layer.textGradient ? 'text' : undefined,
          WebkitTextFillColor: layer.textGradient ? 'transparent' : undefined,
        }}
      >
        {layer.segments.map((seg) => {
          const hStyle = seg.highlightStyle || 'none';
          const hasHighlight = hStyle !== 'none' && Boolean(seg.highlightColor || seg.highlightGradient);
          const padX = seg.highlightPaddingX ?? (hStyle === 'pill' ? 14 : hStyle === 'rounded' || hStyle === 'marker' ? 8 : 0);
          const padY = seg.highlightPaddingY ?? (hStyle === 'pill' ? 3 : hStyle === 'rounded' ? 2 : 0);

          const style: React.CSSProperties = {
            color: seg.color || layer.color,
            fontWeight: seg.fontWeight ?? undefined,
            fontStyle: seg.fontStyle ?? undefined,
            fontFamily: seg.fontFamily ? getFontCssStack(seg.fontFamily, customFonts) : undefined,
            fontSize: seg.scale ? `${seg.scale}em` : undefined,
            WebkitTextStroke:
              seg.strokeWidth && seg.strokeWidth > 0
                ? `${seg.strokeWidth}px ${seg.strokeColor || '#111827'}`
                : undefined,
            textDecoration: seg.underline ? 'underline' : undefined,
            opacity: seg.highlightOpacity !== undefined && hasHighlight ? seg.highlightOpacity : undefined,
          };

          if (hasHighlight) {
            if (hStyle === 'underline') {
              style.borderBottom = `0.14em solid ${seg.highlightColor || '#dc2626'}`;
              style.paddingBottom = '0.04em';
            } else if (hStyle === 'marker') {
              style.background =
                seg.highlightGradient ||
                `linear-gradient(180deg, transparent 22%, ${seg.highlightColor || '#22d3ee'} 22%, ${seg.highlightColor || '#22d3ee'} 94%, transparent 94%)`;
              style.padding = `0 ${padX}px`;
              style.borderRadius = '4px';
              style.boxDecorationBreak = 'clone';
              style.WebkitBoxDecorationBreak = 'clone';
            } else {
              style.background = seg.highlightGradient || seg.highlightColor;
              style.padding = `${padY}px ${padX}px`;
              style.borderRadius =
                hStyle === 'pill'
                  ? '9999px'
                  : hStyle === 'rounded'
                    ? `${seg.highlightRadius ?? 8}px`
                    : '0px';
              style.boxDecorationBreak = 'clone';
              style.WebkitBoxDecorationBreak = 'clone';
              if (seg.highlightBorderWidth && seg.highlightBorderWidth > 0) {
                style.border = `${seg.highlightBorderWidth}px solid ${seg.highlightBorderColor || '#111827'}`;
              }
            }
          }

          return (
            <span key={seg.id} style={style}>
              {seg.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};

const TextLayerView = React.memo(TextLayerViewBase);

const PosterRenderSurfaceBase: React.FC<PosterRenderSurfaceProps> = ({
  width,
  height,
  background,
  layers,
  customFonts = [],
  exportMode = false,
  thumbnailMode = false,
  transparentBackground = false,
  selectedIds = [],
  editingTextId = null,
  onLayerPointerDown,
  onLayerDoubleClick,
  onPlaceholderClick,
  renderSelectionOverlay,
  surfaceRef,
}) => {
  const sortedLayers = useMemo(
    () => [...layers].filter((l) => !l.hidden).sort((a, b) => a.zIndex - b.zIndex),
    [layers]
  );

  const patternUri = useMemo(
    () => (thumbnailMode ? null : buildPatternDataUri(background.pattern, background.patternColor)),
    [thumbnailMode, background.pattern, background.patternColor]
  );
  const bgBaseStyle: React.CSSProperties = transparentBackground
    ? { background: 'transparent' }
    : background.mode === 'gradient'
      ? { background: background.gradient }
      : { backgroundColor: background.color };

  return (
    <div
      ref={surfaceRef}
      style={{
        width: `${width}px`,
        height: `${height}px`,
        position: 'relative',
        overflow: 'hidden',
        userSelect: 'none',
        ...bgBaseStyle,
      }}
    >
      {/* Background Image Layer */}
      {!transparentBackground && background.mode === 'image' && background.imageUrl && (
        <img
          src={background.imageUrl}
          alt=""
          decoding="async"
          draggable={false}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: background.imageFit || 'cover',
            opacity: background.opacity ?? 1,
            filter: !thumbnailMode && background.blur > 0 ? `blur(${background.blur}px)` : undefined,
            transform: !thumbnailMode && background.blur > 0 ? 'scale(1.06)' : undefined,
          }}
        />
      )}

      {/* Optional Split Right Panel (Editorial / Scholar style) */}
      {!transparentBackground && background.splitRightColor && (background.splitRightWidthPct || 0) > 0 && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            width: `${background.splitRightWidthPct}%`,
            backgroundColor: background.splitRightColor,
          }}
        />
      )}

      {/* Pattern Overlay */}
      {!transparentBackground && patternUri && (background.patternOpacity ?? 0) > 0 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage: patternUri,
            opacity: background.patternOpacity,
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Color Tint Overlay */}
      {!transparentBackground && (background.overlayOpacity ?? 0) > 0 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: background.overlayColor || '#000000',
            opacity: background.overlayOpacity,
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Noise / Grain Texture (skipped in lightweight gallery thumbnails) */}
      {!transparentBackground && !thumbnailMode && (background.noise ?? 0) > 0 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage:
              'radial-gradient(rgba(0,0,0,0.45) 0.75px, transparent 0.75px), radial-gradient(rgba(255,255,255,0.4) 0.75px, transparent 0.75px)',
            backgroundSize: '8px 8px, 11px 11px',
            backgroundPosition: '0 0, 4px 5px',
            opacity: background.noise,
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Vignette */}
      {!transparentBackground && (background.vignette ?? 0) > 0 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: `radial-gradient(circle, transparent 48%, rgba(0,0,0,${Math.min(0.88, background.vignette)}) 100%)`,
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Editable Content Layers */}
      {sortedLayers.map((layer) => {
        if (layer.type === 'image' && layer.isCharacterPlaceholder && exportMode) {
          return null;
        }
        const isEditingThisText = editingTextId === layer.id;

        return (
          <div
            key={layer.id}
            data-poster-layer-id={layer.id}
            onPointerDown={
              onLayerPointerDown && !isEditingThisText
                ? (e) => onLayerPointerDown(e, layer)
                : undefined
            }
            onDoubleClick={
              onLayerDoubleClick ? () => onLayerDoubleClick(layer) : undefined
            }
            style={{
              position: 'absolute',
              left: `${layer.x}px`,
              top: `${layer.y}px`,
              width: `${layer.width}px`,
              height: `${layer.height}px`,
              transform: `rotate(${layer.rotation || 0}deg)`,
              transformOrigin: 'center center',
              opacity: layer.opacity ?? 1,
              zIndex: layer.zIndex,
              cursor: layer.locked ? 'not-allowed' : onLayerPointerDown ? 'move' : 'default',
              touchAction:
                onLayerPointerDown && !isEditingThisText && !layer.locked && selectedIds.includes(layer.id)
                  ? 'none'
                  : undefined,
            }}
          >
            {layer.type === 'text' && (
              <TextLayerView layer={layer} customFonts={customFonts} thumbnailMode={thumbnailMode} />
            )}

            {layer.type === 'shape' && (
              <div
                className="w-full h-full"
                style={
                  thumbnailMode
                    ? undefined
                    : {
                        filter: layer.glow?.enabled
                          ? `drop-shadow(0 0 ${layer.glow.blur}px ${layer.glow.color})`
                          : layer.shadow?.enabled
                            ? `drop-shadow(${layer.shadow.offsetX}px ${layer.shadow.offsetY}px ${layer.shadow.blur}px ${layer.shadow.color})`
                            : undefined,
                      }
                }
              >
                <ShapeRenderer layer={layer} />
              </div>
            )}

            {layer.type === 'image' && (
              layer.isCharacterPlaceholder && !layer.src ? (
                onPlaceholderClick ? (
                  <button
                    type="button"
                    data-poster-editor-only="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPlaceholderClick(layer);
                    }}
                    className={`w-full h-full rounded-2xl border-2 border-dashed border-black/35 bg-black/15 flex flex-col items-center justify-center gap-3 text-slate-900 hover:bg-black/25 transition-colors px-4 text-center ${
                      thumbnailMode ? '' : 'backdrop-blur-[2px]'
                    }`}
                  >
                    <div className="w-16 h-16 rounded-full bg-white/85 flex items-center justify-center shadow-lg">
                      <ImagePlus className="w-8 h-8 text-rose-700" />
                    </div>
                    <span
                      className="font-semibold leading-snug"
                      style={{
                        fontSize: `${Math.max(18, Math.min(28, Math.round(layer.width * 0.065)))}px`,
                        color: '#ffffff',
                        textShadow: '0 2px 10px rgba(0,0,0,0.85)',
                      }}
                    >
                      {layer.placeholderLabel || 'Add Portrait Cutout'}
                    </span>
                    <span
                      className="font-medium opacity-90"
                      style={{
                        fontSize: `${Math.max(13, Math.min(18, Math.round(layer.width * 0.042)))}px`,
                        color: '#ffffff',
                        textShadow: '0 2px 8px rgba(0,0,0,0.85)',
                      }}
                    >
                      PNG / JPG / WEBP • Auto Cutout
                    </span>
                  </button>
                ) : (
                <div
                  data-poster-editor-only="true"
                  className={`w-full h-full rounded-2xl border-2 border-dashed border-black/35 bg-black/15 flex flex-col items-center justify-center gap-3 text-slate-900 px-4 text-center ${
                    thumbnailMode ? '' : 'backdrop-blur-[2px]'
                  }`}
                >
                  <div className="w-16 h-16 rounded-full bg-white/85 flex items-center justify-center shadow-lg">
                    <ImagePlus className="w-8 h-8 text-rose-700" />
                  </div>
                  <span
                    className="font-semibold leading-snug"
                    style={{
                      fontSize: `${Math.max(18, Math.min(28, Math.round(layer.width * 0.065)))}px`,
                      color: '#ffffff',
                      textShadow: '0 2px 10px rgba(0,0,0,0.85)',
                    }}
                  >
                    {layer.placeholderLabel || 'Add Portrait Cutout'}
                  </span>
                  {!thumbnailMode && (
                    <span
                      className="font-medium opacity-90"
                      style={{
                        fontSize: `${Math.max(13, Math.min(18, Math.round(layer.width * 0.042)))}px`,
                        color: '#ffffff',
                        textShadow: '0 2px 8px rgba(0,0,0,0.85)',
                      }}
                    >
                      PNG / JPG / WEBP • Auto Cutout
                    </span>
                  )}
                </div>
                )
              ) : layer.src ? (
                <div
                  className="w-full h-full flex items-center justify-center"
                  style={
                    thumbnailMode
                      ? undefined
                      : {
                          filter: buildImageOutlineFilter(layer),
                        }
                  }
                >
                  <img
                    src={layer.src}
                    alt={layer.name}
                    loading={thumbnailMode ? 'lazy' : undefined}
                    decoding="async"
                    draggable={false}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: layer.objectFit || 'contain',
                      transform: `scaleX(${layer.flipX ? -1 : 1}) scaleY(${layer.flipY ? -1 : 1})`,
                      clipPath: buildClipPath(layer),
                    }}
                  />
                </div>
              ) : null
            )}

            {renderSelectionOverlay?.(layer)}
          </div>
        );
      })}
    </div>
  );
};

export const PosterRenderSurface = React.memo(PosterRenderSurfaceBase);
