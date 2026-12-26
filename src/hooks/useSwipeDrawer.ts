import { useCallback, useRef, useState } from 'react';
import type React from 'react';

interface UseSwipeDrawerOptions {
  onClose: () => void;
  thresholdPx?: number;
  direction?: 'left' | 'right';
}

export function useSwipeDrawer({
  onClose,
  thresholdPx = 64,
  direction = 'left',
}: UseSwipeDrawerOptions) {
  const startXRef = useRef<number | null>(null);
  const startYRef = useRef<number | null>(null);
  const lockedAxisRef = useRef<'x' | 'y' | null>(null);
  const startTimeRef = useRef<number>(0);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const reset = useCallback(() => {
    startXRef.current = null;
    startYRef.current = null;
    lockedAxisRef.current = null;
    setDragOffsetX(0);
    setIsDragging(false);
  }, []);

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    startXRef.current = touch.clientX;
    startYRef.current = touch.clientY;
    startTimeRef.current = Date.now();
    lockedAxisRef.current = null;
  }, []);

  const onTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (startXRef.current === null || startYRef.current === null || e.touches.length !== 1) {
        return;
      }
      const touch = e.touches[0];
      const dx = touch.clientX - startXRef.current;
      const dy = touch.clientY - startYRef.current;

      if (lockedAxisRef.current === null) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        lockedAxisRef.current = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'x' : 'y';
      }

      if (lockedAxisRef.current !== 'x') return;

      const validDelta = direction === 'left' ? Math.min(0, dx) : Math.max(0, dx);
      if (validDelta !== 0) {
        setIsDragging(true);
        setDragOffsetX(validDelta);
      }
    },
    [direction]
  );

  const onTouchEnd = useCallback(() => {
    if (startXRef.current === null) {
      reset();
      return;
    }
    const elapsed = Math.max(1, Date.now() - startTimeRef.current);
    const absOffset = Math.abs(dragOffsetX);
    const velocity = absOffset / elapsed; // px/ms

    if (lockedAxisRef.current === 'x' && (absOffset >= thresholdPx || (absOffset >= 32 && velocity > 0.45))) {
      reset();
      onClose();
      return;
    }
    reset();
  }, [dragOffsetX, onClose, reset, thresholdPx]);

  return {
    dragOffsetX,
    isDragging,
    handlers: {
      onTouchStart,
      onTouchMove,
      onTouchEnd,
      onTouchCancel: reset,
    },
  };
}
