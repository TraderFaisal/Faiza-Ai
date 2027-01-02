import type {
  AutoEditVfxPlan,
  MotionTemplateDefinition,
} from '../../types/vfxEngine.ts';
import { createDefaultColorGrading } from './colorGrading.ts';
import { buildSynchronizedSfxEvents } from './sfxSync.ts';
import { createDefaultProductAnimation } from './productAnimation.ts';
import { createDefaultCompositingConfig } from './subjectCompositor.ts';
import { createDefaultTransition } from './transitionEngine.ts';
import { createDefaultTypographyLayer } from './typographyStyles.ts';

export function createDefaultVfxPlan(overrides: Partial<AutoEditVfxPlan> = {}): AutoEditVfxPlan {
  return {
    enabled: overrides.enabled ?? false,
    previewQuality: overrides.previewQuality || 'balanced',
    forceNoGpuFallback: Boolean(overrides.forceNoGpuFallback),
    activeTemplateId: overrides.activeTemplateId ?? null,
    typographyLayers: overrides.typographyLayers || [
      createDefaultTypographyLayer({
        id: 'typo_hero',
        text: 'FAIZA STUDIO',
        subtext: 'Precision Motion Graphics',
        styleId: 'gold_metallic',
        depthLayer: 'behind_subject',
        posX: 0.5,
        posY: 0.24,
        scale: 1.1,
        startSec: 0.2,
        durationSec: 4.0,
        kineticAnimation: 'depth_reveal',
      }),
    ],
    compositing: overrides.compositing || createDefaultCompositingConfig(),
    colorGrading: overrides.colorGrading || createDefaultColorGrading(),
    defaultTransition: overrides.defaultTransition || createDefaultTransition('smooth_zoom'),
    productAnimation: overrides.productAnimation || createDefaultProductAnimation(),
    sfxSyncEnabled: overrides.sfxSyncEnabled ?? true,
    sfxEvents: overrides.sfxEvents || [],
    overlayAssetIds: overrides.overlayAssetIds || [],
  };
}

export function applyTemplateToVfxPlan(
  current: AutoEditVfxPlan,
  template: MotionTemplateDefinition,
  cutTransitionTimesSec: number[] = []
): AutoEditVfxPlan {
  const heroLayer = createDefaultTypographyLayer({
    id: `typo_${template.id}`,
    text: template.editableFields.headline,
    subtext: template.editableFields.subtitle,
    fontFamily: template.supportsBengali ? 'Noto Sans Bengali' : 'Montserrat',
    styleId: template.motion.typographyStyle,
    depthLayer: template.layers.some((l) => l.depthLayer === 'behind_subject' && l.kind === 'headline')
      ? 'behind_subject'
      : 'front_overlay',
    kineticAnimation: template.motion.kineticAnimation,
    easing: template.motion.easing,
    posX: 0.5,
    posY: template.layers.find((l) => l.kind === 'headline')?.anchor === 'center' ? 0.46 : 0.24,
    scale: template.layers.find((l) => l.kind === 'headline')?.scale ?? 1.12,
    startSec: 0.2,
    durationSec: template.durationSec,
    frontColorOverride: template.colors.primary,
    glowColorOverride: template.colors.accent,
  });

  const next: AutoEditVfxPlan = {
    ...current,
    enabled: true,
    activeTemplateId: template.id,
    typographyLayers: [heroLayer],
    defaultTransition:
      typeof template.motion.entrance === 'string' &&
      [
        'smooth_zoom',
        'whip_pan',
        'directional_blur',
        'light_leak',
        'glitch',
        'flash',
        'motion_blur',
        'mask_transition',
        'push_transition',
        'cinematic_dissolve',
      ].includes(template.motion.entrance)
        ? createDefaultTransition(template.motion.entrance as AutoEditVfxPlan['defaultTransition']['id'])
        : current.defaultTransition,
    productAnimation:
      template.category === 'product_ad'
        ? {
            ...current.productAnimation,
            enabled: true,
            promoText: template.editableFields.badge || 'LIMITED OFFER',
            priceText: template.editableFields.subtitle || current.productAnimation.priceText,
            accentColor: template.colors.accent,
          }
        : current.productAnimation,
  };

  if (next.sfxSyncEnabled) {
    next.sfxEvents = buildSynchronizedSfxEvents({ vfx: next, cutTransitionTimesSec });
  }
  return next;
}
