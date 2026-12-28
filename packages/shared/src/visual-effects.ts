import type { AppearanceConfig, VisualQuality } from './types.js';

export interface VisualEffectState {
  quality: VisualQuality;
  grain: boolean;
  ambientGlow: boolean;
  volumetricLight: boolean;
  reflections: boolean;
  colorGrading: boolean;
}

export function resolveVisualEffects(appearance: Pick<AppearanceConfig,
  'visualQuality' | 'enableGrain' | 'enableAmbientGlow' | 'enableVolumetricLight' | 'enableReflections' | 'enableColorGrading'>
): VisualEffectState {
  const quality: VisualQuality = appearance.visualQuality === 'clean' || appearance.visualQuality === 'cinematic'
    ? appearance.visualQuality
    : 'balanced';
  const clean = quality === 'clean';
  const enabled = (choice: boolean | undefined, fallback = true) => !clean && (choice ?? fallback);
  return {
    quality,
    grain: enabled(appearance.enableGrain),
    ambientGlow: enabled(appearance.enableAmbientGlow),
    volumetricLight: enabled(appearance.enableVolumetricLight, quality === 'cinematic'),
    reflections: enabled(appearance.enableReflections),
    colorGrading: enabled(appearance.enableColorGrading),
  };
}

export function visualSurfaceTokens(
  appearance: AppearanceConfig,
  accent: string,
  isDark: boolean,
  secondaryAccent: string = accent
): Record<string, string> {
  const effects = resolveVisualEffects(appearance);
  const themeId = appearance.themeId;
  const quality = effects.quality;
  const blurDefault = quality === 'cinematic' ? 10 : 4;
  const blurLimit = quality === 'cinematic' ? 16 : 8;
  const blur = quality === 'clean' ? 0 : Math.min(blurLimit, Math.max(0, appearance.blurPx ?? blurDefault));
  const grade = themeId === 'liquid-air'
    ? { saturation: '1.045', contrast: '1.012', vignette: '0.065', roughness: '0.24' }
    : themeId === 'liquid-obsidian'
    ? { saturation: '1.07', contrast: '1.028', vignette: '0.16', roughness: '0.3' }
    : themeId === 'warm-campus'
    ? { saturation: '0.985', contrast: '1.01', vignette: '0.055', roughness: '0.68' }
    : { saturation: isDark ? '1.035' : '1.015', contrast: '1.012', vignette: isDark ? '0.12' : '0.075', roughness: '0.52' };
  const qualityRoughness = quality === 'cinematic' ? 0.82 : quality === 'balanced' ? 1 : 1.12;
  const roughness = Math.min(0.9, Number(grade.roughness) * qualityRoughness);

  return {
    '--silvia-surface-blur': `${blur}px`,
    '--silvia-surface-saturation': quality === 'cinematic' ? '1.08' : quality === 'balanced' ? '1.035' : '1',
    '--silvia-surface-roughness': String(roughness),
    '--silvia-surface-specular-opacity': quality === 'cinematic' && effects.reflections ? '0.2' : quality === 'balanced' && effects.reflections ? '0.11' : '0',
    '--silvia-contact-shadow': isDark ? '0 1px 2px rgba(0,0,0,.22)' : '0 1px 2px rgba(15,23,42,.08)',
    '--silvia-ambient-shadow': isDark ? '0 10px 26px rgba(0,0,0,.12)' : '0 10px 24px rgba(15,23,42,.055)',
    '--silvia-grain-opacity': effects.grain ? (quality === 'cinematic' ? '0.035' : '0.025') : '0',
    '--silvia-ambient-opacity': effects.ambientGlow ? (quality === 'cinematic' ? '0.2' : '0.12') : '0',
    '--silvia-volume-opacity': effects.volumetricLight ? (quality === 'cinematic' ? '0.12' : '0.05') : '0',
    '--silvia-vignette-opacity': effects.colorGrading ? grade.vignette : '0',
    '--silvia-grade-saturation': grade.saturation,
    '--silvia-grade-contrast': grade.contrast,
    '--silvia-accent': accent,
    '--silvia-secondary-accent': secondaryAccent,
    '--silvia-specular-line': isDark ? 'rgba(225,238,255,.38)' : 'rgba(255,255,255,.72)',
  };
}
