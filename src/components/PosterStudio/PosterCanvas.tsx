import React, { useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import type {
  ImageLayer,
  PosterDocument,
  PosterFontDef,
  PosterLayer,
  TextLayer,
} from '../../types/posterStudio.ts';
import {
  cloneDocumentStructural,
  isHexDark,
  segmentsToPlainText,
  updateSegmentsTextPreserveStyles,
} from '../../services/posterStudio/documentUtils.ts';
import { getFontCssStack } from '../../services/posterStudio/fontRegistry.ts';
import { PosterRenderSurface } from './PosterRenderSurface.tsx';

interface PosterCanvasProps {
  document: PosterDocument;
  customFonts: PosterFontDef[];
  selectedIds: string[];
  zoom: number;
  snapToGrid: boolean;
  showGrid: boolean;
  showSafeZone?: boolean;
  surfaceRef: React.RefObject<HTMLDivElement | null>;
  onSelect: (ids: string[]) => void;
  onUpdateLayer: (layerId: string, patch: Partial<PosterLayer>, recordHistory?: boolean) => void;
  onPlaceholderClick: (layer: ImageLayer) => void;
  onCommitDocument: (doc: PosterDocument, recordHistory?: boolean) => void;
  onPushHistorySnapshot?: (snapshot: PosterDocument) => void;
  onZoomChange?: (nextZoom: number) => void;
  floatingBar?: React.ReactNode;
}

type DragMode =
  | {
      kind: 'move';
      ids: string[];
      startX: number;
      startY: number;
      initial: Record<string, { x: number; y: number }>;
    }
  | {
      kind: 'resize';
      id: string;
      corner: 'nw' | 'ne' | 'sw' | 'se';
      startX: number;
      startY: number;
      initX: number;
      initY: number;
      initW: number;
      initH: number;
    }
  | {
      kind: 'rotate';
      id: string;
      centerX: number;
      centerY: number;
      startAngle: number;
      initRot: number;
    };

const PosterCanvasBase: React.FC<PosterCanvasProps> = ({
  document: doc,
  customFonts,
  selectedIds,
  zoom,
  snapToGrid,
  showGrid,
  showSafeZone = false,
  surfaceRef,
  onSelect,
  onUpdateLayer,
  onPlaceholderClick,
  onCommitDocument,
  onPushHistorySnapshot,
  onZoomChange,
  floatingBar,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragMode | null>(null);
  const beforeDragDocRef = useRef<PosterDocument | null>(null);
  const dragMovedRef = useRef(false);
  const liveDocRef = useRef<PosterDocument>(doc);
  liveDocRef.current = doc;
  const rafRef = useRef<number | null>(null);
  const pendingPointerRef = useRef<{ clientX: number; clientY: number; shiftKey: boolean } | null>(null);
  const guidesRef = useRef<{ v?: number; h?: number }>({});
  const pinchRef = useRef<{ startDist: number; startZoom: number } | null>(null);

  const [guides, setGuides] = useState<{ v?: number; h?: number }>({});
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');

  const scale = Math.max(0.15, Math.min(2.5, zoom));

  // Ctrl/Cmd + Wheel smooth zoom
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el || !onZoomChange) return;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      onZoomChange(Math.max(0.18, Math.min(2.2, Number((scale + delta).toFixed(2)))));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [onZoomChange, scale]);

  const handleLayerPointerDown = (e: React.PointerEvent, layer: PosterLayer) => {
    e.stopPropagation();
    if (layer.locked) {
      onSelect([layer.id]);
      return;
    }

    const isMulti = e.shiftKey;
    let nextSelected = selectedIds;
    if (isMulti) {
      nextSelected = selectedIds.includes(layer.id)
        ? selectedIds.filter((id) => id !== layer.id)
        : [...selectedIds, layer.id];
    } else if (!selectedIds.includes(layer.id)) {
      nextSelected = [layer.id];
    }
    onSelect(nextSelected);

    const movableIds = layer.groupId
      ? doc.layers.filter((l) => l.groupId === layer.groupId && !l.locked).map((l) => l.id)
      : nextSelected.filter((id) => {
          const found = doc.layers.find((l) => l.id === id);
          return found && !found.locked;
        });

    const initial: Record<string, { x: number; y: number }> = {};
    for (const id of movableIds) {
      const found = doc.layers.find((l) => l.id === id);
      if (found) initial[id] = { x: found.x, y: found.y };
    }

    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore if unsupported
    }
    beforeDragDocRef.current = cloneDocumentStructural(liveDocRef.current);
    dragMovedRef.current = false;
    dragRef.current = {
      kind: 'move',
      ids: movableIds,
      startX: e.clientX,
      startY: e.clientY,
      initial,
    };
  };

  const handleResizePointerDown = (
    e: React.PointerEvent,
    layer: PosterLayer,
    corner: 'nw' | 'ne' | 'sw' | 'se'
  ) => {
    e.stopPropagation();
    if (layer.locked) return;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    beforeDragDocRef.current = cloneDocumentStructural(liveDocRef.current);
    dragMovedRef.current = false;
    dragRef.current = {
      kind: 'resize',
      id: layer.id,
      corner,
      startX: e.clientX,
      startY: e.clientY,
      initX: layer.x,
      initY: layer.y,
      initW: layer.width,
      initH: layer.height,
    };
  };

  const handleRotatePointerDown = (e: React.PointerEvent, layer: PosterLayer) => {
    e.stopPropagation();
    if (layer.locked || !surfaceRef.current) return;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const rect = surfaceRef.current.getBoundingClientRect();
    const cx = rect.left + (layer.x + layer.width / 2) * scale;
    const cy = rect.top + (layer.y + layer.height / 2) * scale;
    const startAngle = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI;
    beforeDragDocRef.current = cloneDocumentStructural(liveDocRef.current);
    dragMovedRef.current = false;
    dragRef.current = {
      kind: 'rotate',
      id: layer.id,
      centerX: cx,
      centerY: cy,
      startAngle,
      initRot: layer.rotation || 0,
    };
  };

  useEffect(() => {
    const flushMove = () => {
      rafRef.current = null;
      const drag = dragRef.current;
      const pt = pendingPointerRef.current;
      if (!drag || !pt) return;
      pendingPointerRef.current = null;
      dragMovedRef.current = true;

      const currentDoc = liveDocRef.current;
      const snap = (v: number) => (snapToGrid ? Math.round(v / 12) * 12 : Math.round(v));

      if (drag.kind === 'move') {
        const dx = (pt.clientX - drag.startX) / scale;
        const dy = (pt.clientY - drag.startY) / scale;
        const nextGuides: { v?: number; h?: number } = {};

        const updatedLayers = currentDoc.layers.map((layer) => {
          const init = drag.initial[layer.id];
          if (!init) return layer;
          let nx = snap(init.x + dx);
          let ny = snap(init.y + dy);

          // Live center & safe-margin alignment snap
          if (drag.ids.length === 1) {
            const centerX = nx + layer.width / 2;
            const centerY = ny + layer.height / 2;
            const docCX = currentDoc.width / 2;
            const docCY = currentDoc.height / 2;
            const marginX = Math.round(currentDoc.width * 0.06);
            if (Math.abs(centerX - docCX) < 12) {
              nx = Math.round(docCX - layer.width / 2);
              nextGuides.v = docCX;
            } else if (Math.abs(nx - marginX) < 10) {
              nx = marginX;
              nextGuides.v = marginX;
            } else if (Math.abs(nx + layer.width - (currentDoc.width - marginX)) < 10) {
              nx = currentDoc.width - marginX - layer.width;
              nextGuides.v = currentDoc.width - marginX;
            }

            if (Math.abs(centerY - docCY) < 12) {
              ny = Math.round(docCY - layer.height / 2);
              nextGuides.h = docCY;
            }
          }
          return { ...layer, x: nx, y: ny };
        });

        if (guidesRef.current.v !== nextGuides.v || guidesRef.current.h !== nextGuides.h) {
          guidesRef.current = nextGuides;
          setGuides(nextGuides);
        }
        onCommitDocument({ ...currentDoc, layers: updatedLayers }, false);
      } else if (drag.kind === 'resize') {
        const dx = (pt.clientX - drag.startX) / scale;
        const dy = (pt.clientY - drag.startY) / scale;
        const minSize = 32;
        let x = drag.initX;
        let y = drag.initY;
        let w = drag.initW;
        let h = drag.initH;

        const targetLayer = currentDoc.layers.find((l) => l.id === drag.id);
        const keepAspect =
          pt.shiftKey || (targetLayer?.type === 'image' && !targetLayer.isCharacterPlaceholder && drag.initH > 0);
        const ratio = drag.initW / Math.max(1, drag.initH);

        if (drag.corner === 'se') {
          w = Math.max(minSize, snap(drag.initW + dx));
          h = keepAspect ? Math.max(minSize, Math.round(w / ratio)) : Math.max(minSize, snap(drag.initH + dy));
        } else if (drag.corner === 'sw') {
          w = Math.max(minSize, snap(drag.initW - dx));
          h = keepAspect ? Math.max(minSize, Math.round(w / ratio)) : Math.max(minSize, snap(drag.initH + dy));
          x = drag.initX + (drag.initW - w);
        } else if (drag.corner === 'ne') {
          w = Math.max(minSize, snap(drag.initW + dx));
          h = keepAspect ? Math.max(minSize, Math.round(w / ratio)) : Math.max(minSize, snap(drag.initH - dy));
          y = drag.initY + (drag.initH - h);
        } else if (drag.corner === 'nw') {
          w = Math.max(minSize, snap(drag.initW - dx));
          h = keepAspect ? Math.max(minSize, Math.round(w / ratio)) : Math.max(minSize, snap(drag.initH - dy));
          x = drag.initX + (drag.initW - w);
          y = drag.initY + (drag.initH - h);
        }

        onUpdateLayer(drag.id, { x, y, width: w, height: h }, false);
      } else if (drag.kind === 'rotate') {
        const angle =
          (Math.atan2(pt.clientY - drag.centerY, pt.clientX - drag.centerX) * 180) / Math.PI;
        let nextRot = Math.round(drag.initRot + (angle - drag.startAngle));
        if (Math.abs(nextRot) < 4) nextRot = 0;
        if (Math.abs(Math.abs(nextRot) - 90) < 4) nextRot = nextRot > 0 ? 90 : -90;
        if (Math.abs(Math.abs(nextRot) - 180) < 4) nextRot = 180;
        onUpdateLayer(drag.id, { rotation: nextRot }, false);
      }
    };

    const onMove = (e: PointerEvent) => {
      if (!dragRef.current) return;
      pendingPointerRef.current = { clientX: e.clientX, clientY: e.clientY, shiftKey: e.shiftKey };
      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(flushMove);
      }
    };

    const onUp = () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (pendingPointerRef.current && dragRef.current) {
        flushMove();
      }
      if (dragRef.current) {
        if (dragMovedRef.current && beforeDragDocRef.current && onPushHistorySnapshot) {
          onPushHistorySnapshot(beforeDragDocRef.current);
        }
        dragRef.current = null;
        beforeDragDocRef.current = null;
        dragMovedRef.current = false;
        pendingPointerRef.current = null;
        if (guidesRef.current.v !== undefined || guidesRef.current.h !== undefined) {
          guidesRef.current = {};
          setGuides({});
        }
      }
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [onCommitDocument, onPushHistorySnapshot, onUpdateLayer, scale, snapToGrid]);

  // Two-finger pinch-to-zoom on mobile touchscreens
  const handleTouchStart = (e: React.TouchEvent) => {
    if (!onZoomChange || e.touches.length !== 2) return;
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    pinchRef.current = { startDist: Math.hypot(dx, dy), startZoom: scale };
    dragRef.current = null;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!onZoomChange || !pinchRef.current || e.touches.length !== 2) return;
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    const dist = Math.hypot(dx, dy);
    if (pinchRef.current.startDist < 12) return;
    const next = Math.max(
      0.18,
      Math.min(2.2, Number(((dist / pinchRef.current.startDist) * pinchRef.current.startZoom).toFixed(2)))
    );
    if (Math.abs(next - scale) >= 0.01) {
      onZoomChange(next);
    }
  };

  const handleTouchEnd = () => {
    if (pinchRef.current) pinchRef.current = null;
  };

  const handleLayerDoubleClick = (layer: PosterLayer) => {
    if (layer.type === 'text' && !layer.locked) {
      setEditingTextId(layer.id);
      setEditingDraft(segmentsToPlainText(layer.segments));
    }
  };

  const commitInlineTextEdit = () => {
    if (!editingTextId) return;
    const layer = doc.layers.find((l) => l.id === editingTextId) as TextLayer | undefined;
    if (layer && layer.type === 'text') {
      const nextSegments = updateSegmentsTextPreserveStyles(layer.segments, editingDraft);
      onUpdateLayer(layer.id, { segments: nextSegments }, true);
    }
    setEditingTextId(null);
  };

  const renderSelectionOverlay = (layer: PosterLayer) => {
    if (!selectedIds.includes(layer.id)) return null;
    const isSingle = selectedIds.length === 1;
    const handleSize = Math.max(12, Math.round(14 / scale));
    const borderW = Math.max(2, Math.round(2.2 / scale));

    const handleBase: React.CSSProperties = {
      position: 'absolute',
      width: `${handleSize}px`,
      height: `${handleSize}px`,
      borderRadius: '50%',
      backgroundColor: '#ffffff',
      border: `${borderW}px solid #e11d48`,
      boxShadow: '0 2px 6px rgba(0,0,0,0.45)',
      zIndex: 50,
    };

    return (
      <div
        data-poster-editor-only="true"
        style={{
          position: 'absolute',
          inset: `-${borderW}px`,
          border: `${borderW}px solid ${layer.locked ? '#f59e0b' : '#f43f5e'}`,
          pointerEvents: 'none',
          borderRadius: '2px',
        }}
      >
        {isSingle && !layer.locked && (
          <>
            {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
              <div
                key={corner}
                onPointerDown={(e) => handleResizePointerDown(e, layer, corner)}
                style={{
                  ...handleBase,
                  pointerEvents: 'auto',
                  touchAction: 'none',
                  cursor: `${corner}-resize`,
                  top: corner.includes('n') ? `-${handleSize / 2}px` : undefined,
                  bottom: corner.includes('s') ? `-${handleSize / 2}px` : undefined,
                  left: corner.includes('w') ? `-${handleSize / 2}px` : undefined,
                  right: corner.includes('e') ? `-${handleSize / 2}px` : undefined,
                }}
              />
            ))}
            <button
              type="button"
              onPointerDown={(e) => handleRotatePointerDown(e, layer)}
              aria-label="Rotate element"
              style={{
                position: 'absolute',
                left: '50%',
                top: `-${Math.round(42 / scale)}px`,
                transform: 'translateX(-50%)',
                width: `${Math.max(24, Math.round(28 / scale))}px`,
                height: `${Math.max(24, Math.round(28 / scale))}px`,
                borderRadius: '9999px',
                backgroundColor: '#e11d48',
                color: '#ffffff',
                border: `${borderW}px solid #ffffff`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'grab',
                pointerEvents: 'auto',
                touchAction: 'none',
                boxShadow: '0 3px 10px rgba(0,0,0,0.45)',
              }}
            >
              <RotateCw style={{ width: '58%', height: '58%' }} />
            </button>
          </>
        )}
      </div>
    );
  };

  const editingLayer = editingTextId
    ? (doc.layers.find((l) => l.id === editingTextId) as TextLayer | undefined)
    : undefined;

  const isDarkText = editingLayer ? isHexDark(editingLayer.color) : false;

  return (
    <div
      ref={wrapperRef}
      onPointerDown={() => {
        if (editingTextId) commitInlineTextEdit();
        onSelect([]);
      }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      className="relative flex-1 w-full h-full overflow-auto flex flex-col items-center justify-center p-4 sm:p-10 bg-[#070911]"
      style={{
        backgroundImage: 'radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1px)',
        backgroundSize: '20px 20px',
      }}
    >
      {/* Floating Contextual Quick-Action Bar */}
      {floatingBar && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-3 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100%-1.5rem)]"
        >
          {floatingBar}
        </div>
      )}

      <div
        style={{
          width: `${doc.width * scale}px`,
          height: `${doc.height * scale}px`,
          flexShrink: 0,
          position: 'relative',
          boxShadow: '0 28px 80px rgba(0,0,0,0.68), 0 0 0 1px rgba(255,255,255,0.12)',
        }}
      >
        <div
          style={{
            width: `${doc.width}px`,
            height: `${doc.height}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            position: 'relative',
          }}
        >
          <PosterRenderSurface
            surfaceRef={surfaceRef}
            width={doc.width}
            height={doc.height}
            background={doc.background}
            layers={doc.layers}
            customFonts={customFonts}
            selectedIds={selectedIds}
            editingTextId={editingTextId}
            onLayerPointerDown={handleLayerPointerDown}
            onLayerDoubleClick={handleLayerDoubleClick}
            onPlaceholderClick={onPlaceholderClick}
            renderSelectionOverlay={renderSelectionOverlay}
          />

          {/* Snap Grid Overlay (never exported) */}
          {showGrid && (
            <div
              data-poster-editor-only="true"
              style={{
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                backgroundImage:
                  'linear-gradient(to right, rgba(244,63,94,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(244,63,94,0.18) 1px, transparent 1px)',
                backgroundSize: '90px 90px',
              }}
            />
          )}

          {/* Social Media Safe Zone Overlay (never exported) */}
          {showSafeZone && (
            <div
              data-poster-editor-only="true"
              style={{
                position: 'absolute',
                left: `${Math.round(doc.width * 0.06)}px`,
                right: `${Math.round(doc.width * 0.06)}px`,
                top: `${Math.round(doc.height * (doc.height > doc.width * 1.4 ? 0.12 : 0.06))}px`,
                bottom: `${Math.round(doc.height * (doc.height > doc.width * 1.4 ? 0.16 : 0.06))}px`,
                border: '3px dashed rgba(34,211,238,0.68)',
                borderRadius: '10px',
                pointerEvents: 'none',
                zIndex: 998,
              }}
            />
          )}

          {/* Live Alignment Guides (never exported) */}
          {guides.v !== undefined && (
            <div
              data-poster-editor-only="true"
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: `${guides.v}px`,
                width: '2px',
                backgroundColor: '#22d3ee',
                pointerEvents: 'none',
                zIndex: 999,
              }}
            />
          )}
          {guides.h !== undefined && (
            <div
              data-poster-editor-only="true"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: `${guides.h}px`,
                height: '2px',
                backgroundColor: '#22d3ee',
                pointerEvents: 'none',
                zIndex: 999,
              }}
            />
          )}

          {/* Inline Double-Click Rich Text Editor */}
          {editingLayer && (
            <textarea
              data-poster-editor-only="true"
              autoFocus
              value={editingDraft}
              onChange={(e) => setEditingDraft(e.target.value)}
              onBlur={commitInlineTextEdit}
              onPointerDown={(e) => e.stopPropagation()}
              onKeyDown={(e) => {
                if (e.key === 'Escape') commitInlineTextEdit();
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') commitInlineTextEdit();
              }}
              dir={editingLayer.direction === 'auto' ? 'auto' : editingLayer.direction}
              style={{
                position: 'absolute',
                left: `${editingLayer.x}px`,
                top: `${editingLayer.y}px`,
                width: `${editingLayer.width}px`,
                height: `${Math.max(editingLayer.height, 140)}px`,
                transform: `rotate(${editingLayer.rotation || 0}deg)`,
                transformOrigin: 'center center',
                fontSize: `${editingLayer.fontSize}px`,
                fontFamily: getFontCssStack(editingLayer.fontFamily, customFonts),
                fontWeight: editingLayer.fontWeight,
                lineHeight: editingLayer.lineHeight,
                textAlign: editingLayer.textAlign,
                color: editingLayer.color,
                background: isDarkText ? 'rgba(255,255,255,0.92)' : 'rgba(15,23,42,0.9)',
                border: '3px solid #22d3ee',
                borderRadius: '8px',
                padding: '8px',
                outline: 'none',
                resize: 'none',
                zIndex: 1000,
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export const PosterCanvas = React.memo(PosterCanvasBase);
