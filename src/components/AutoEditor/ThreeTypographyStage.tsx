import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { TypographyLayerConfig } from '../../types/vfxEngine.ts';
import { evaluateKineticFrame } from '../../services/vfxEngine/kineticTypography.ts';
import {
  createThreeTypographyStage,
  isWebGlSupported,
  type ThreeTypographyStageHandle,
} from '../../services/vfxEngine/threeTypographyRenderer.ts';
import {
  buildSvg25DTypographyMarkup,
  shouldUseSvgFallbackForLayer,
} from '../../services/vfxEngine/typographyStyles.ts';

interface ThreeTypographyStageProps {
  layer: TypographyLayerConfig;
  currentTimeSec: number;
  width: number;
  height: number;
  previewQuality?: 'draft' | 'balanced' | 'high';
  forceNoGpuFallback?: boolean;
  className?: string;
}

export const ThreeTypographyStage: React.FC<ThreeTypographyStageProps> = ({
  layer,
  currentTimeSec,
  width,
  height,
  previewQuality = 'balanced',
  forceNoGpuFallback = false,
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<ThreeTypographyStageHandle | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const webGlAvailable = useMemo(() => {
    if (forceNoGpuFallback || contextLost) return false;
    return isWebGlSupported();
  }, [forceNoGpuFallback, contextLost]);

  const useSvgFallback = useMemo(
    () =>
      !webGlAvailable ||
      shouldUseSvgFallbackForLayer(layer, webGlAvailable) ||
      layer.renderMode === 'svg_25d',
    [layer, webGlAvailable]
  );

  // Store latest props in refs so the WebGL stage initializes once per mode switch
  const latestRef = useRef({ layer, currentTimeSec, width, height, previewQuality });
  latestRef.current = { layer, currentTimeSec, width, height, previewQuality };

  useEffect(() => {
    if (useSvgFallback) return;
    const container = mountRef.current;
    if (!container) return;

    let stage: ThreeTypographyStageHandle | null = null;
    try {
      stage = createThreeTypographyStage(
        container,
        Math.max(120, latestRef.current.width),
        Math.max(120, latestRef.current.height)
      );
      stageRef.current = stage;
    } catch {
      setContextLost(true);
      return;
    }

    const canvasEl = stage.canvas;
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
    };
    canvasEl.addEventListener('webglcontextlost', onLost, false);
    canvasEl.addEventListener('webglcontextrestored', onRestored, false);

    return () => {
      canvasEl.removeEventListener('webglcontextlost', onLost);
      canvasEl.removeEventListener('webglcontextrestored', onRestored);
      stage?.dispose();
      stageRef.current = null;
    };
  }, [useSvgFallback]);

  // Keep canvas size synchronized
  useEffect(() => {
    if (useSvgFallback || !stageRef.current) return;
    stageRef.current.resize(Math.max(120, width), Math.max(120, height));
  }, [width, height, useSvgFallback]);

  const localTimeSec = currentTimeSec - layer.startSec;
  const kinetic = useMemo(
    () =>
      evaluateKineticFrame({
        text: layer.text,
        animation: layer.kineticAnimation,
        easing: layer.easing,
        customBezier: layer.customBezier,
        localTimeSec: Math.max(0, localTimeSec),
        durationSec: layer.durationSec,
        wordTimings: layer.wordTimings,
        baseStartSec: layer.startSec,
      }),
    [layer, localTimeSec]
  );

  const isVisible = localTimeSec >= -0.05 && localTimeSec <= layer.durationSec + 0.15;

  // Update Three.js scene mesh & pose deterministically
  useEffect(() => {
    if (useSvgFallback || !stageRef.current) return;
    if (!isVisible) {
      stageRef.current.setPose({
        rotXDeg: layer.rotationX,
        rotYDeg: layer.rotationY,
        rotZDeg: layer.rotationZ,
        translateX: 0,
        translateY: 0,
        translateZ: -2,
        scaleX: 0.01,
        scaleY: 0.01,
        opacity: 0,
      });
      stageRef.current.renderFrame(currentTimeSec);
      return;
    }

    const effectiveLayer: TypographyLayerConfig =
      kinetic.visibleText !== layer.text
        ? { ...layer, text: kinetic.visibleText || ' ' }
        : layer;

    stageRef.current.updateLayer(effectiveLayer, previewQuality, kinetic.gradientPhase);
    stageRef.current.setPose({
      rotXDeg: kinetic.rotXDeg,
      rotYDeg: kinetic.rotYDeg,
      rotZDeg: kinetic.rotZDeg,
      translateX: kinetic.translateX,
      translateY: kinetic.translateY,
      translateZ: kinetic.translateZ,
      scaleX: kinetic.scaleX * layer.scale,
      scaleY: kinetic.scaleY * layer.scale,
      opacity: kinetic.opacity * layer.opacity,
    });
    stageRef.current.renderFrame(currentTimeSec);
  }, [useSvgFallback, isVisible, layer, kinetic, previewQuality, currentTimeSec]);

  // SVG 2.5D fallback markup (Bengali conjunct-safe & no-GPU safe)
  const svgMarkup = useMemo(() => {
    if (!useSvgFallback || !isVisible) return '';
    const effectiveLayer: TypographyLayerConfig = {
      ...layer,
      text: kinetic.visibleText || ' ',
      opacity: kinetic.opacity * layer.opacity,
      rotationX: kinetic.rotXDeg,
      rotationY: kinetic.rotYDeg,
      rotationZ: kinetic.rotZDeg,
      scale: layer.scale * Math.max(0.2, (kinetic.scaleX + kinetic.scaleY) * 0.5),
      posX: Math.max(0.05, Math.min(0.95, layer.posX + kinetic.translateX * 0.4)),
      posY: Math.max(0.08, Math.min(0.92, layer.posY + kinetic.translateY * 0.4)),
    };
    return buildSvg25DTypographyMarkup({
      layer: effectiveLayer,
      width: Math.max(320, width),
      height: Math.max(180, height),
      transparent: true,
    });
  }, [useSvgFallback, isVisible, layer, kinetic, width, height]);

  const svgFilterStyle = useMemo(() => {
    const parts: string[] = [];
    if (kinetic.blurPx > 0.2) parts.push(`blur(${kinetic.blurPx.toFixed(1)}px)`);
    const clipRight = Math.max(0, 100 - kinetic.clipRevealPct);
    if (clipRight > 0.5) {
      return {
        filter: parts.length ? parts.join(' ') : undefined,
        clipPath: `inset(0 ${Math.min(100, clipRight).toFixed(1)}% 0 0)`,
      };
    }
    return { filter: parts.length ? parts.join(' ') : undefined };
  }, [kinetic.blurPx, kinetic.clipRevealPct]);

  if (useSvgFallback) {
    if (!isVisible || !svgMarkup) return null;
    return (
      <div
        className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
        style={svgFilterStyle}
        dangerouslySetInnerHTML={{ __html: svgMarkup }}
      />
    );
  }

  return (
    <div
      ref={mountRef}
      className={`pointer-events-none absolute inset-0 overflow-hidden [&_canvas]:h-full [&_canvas]:w-full ${className}`}
      style={{
        opacity: isVisible ? 1 : 0,
        filter: kinetic.blurPx > 0.2 ? `blur(${kinetic.blurPx.toFixed(1)}px)` : undefined,
      }}
    />
  );
};
