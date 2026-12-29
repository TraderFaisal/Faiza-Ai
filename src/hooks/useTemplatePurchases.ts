import { useCallback, useEffect, useState } from 'react';
import {
  fetchMyTemplatePurchases,
  readCachedTemplatePurchases,
  type TemplatePurchaseRecord,
} from '../services/creativeCatalog/templatePurchaseClient.ts';
import { makeTemplatePurchaseKey, type TemplateStudioKind } from '../services/creativeCatalog/templatePricing.ts';

export function useTemplatePurchases() {
  const [unlockedIds, setUnlockedIds] = useState<Set<string>>(
    () => new Set(readCachedTemplatePurchases().unlockedIds)
  );
  const [pendingIds, setPendingIds] = useState<Set<string>>(
    () => new Set(readCachedTemplatePurchases().pendingIds)
  );
  const [purchases, setPurchases] = useState<TemplatePurchaseRecord[]>(
    () => readCachedTemplatePurchases().purchases
  );

  const refresh = useCallback(async () => {
    try {
      const data = await fetchMyTemplatePurchases();
      setUnlockedIds(new Set(data.unlockedIds));
      setPendingIds(new Set(data.pendingIds));
      setPurchases(data.purchases);
    } catch {
      // keep cached state silently
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refresh();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  const isOwned = useCallback(
    (studio: TemplateStudioKind, templateId: string) =>
      unlockedIds.has(makeTemplatePurchaseKey(studio, templateId)),
    [unlockedIds]
  );

  const isPending = useCallback(
    (studio: TemplateStudioKind, templateId: string) =>
      pendingIds.has(makeTemplatePurchaseKey(studio, templateId)),
    [pendingIds]
  );

  const markPending = useCallback((studio: TemplateStudioKind, templateId: string) => {
    const key = makeTemplatePurchaseKey(studio, templateId);
    setPendingIds((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  }, []);

  return {
    unlockedIds,
    pendingIds,
    purchases,
    isOwned,
    isPending,
    markPending,
    refresh,
  };
}
