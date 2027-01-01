// Orientation and viewport auto-scaling math.
// Layout switches strictly on orientation (landscape vs portrait), never on
// device-type width thresholds, while scale adapts smoothly to fit any screen.

import { DEFAULT_UI_SCALE, clampUiScale } from './scale'

export type ViewportOrientation = 'landscape' | 'portrait'

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}

function round3(v: number): number {
  return Math.round(v * 1000) / 1000
}

/** Determine orientation using the CSS spec boundary (width > height = landscape). */
export function resolveOrientation(width: number, height: number): ViewportOrientation {
  const w = Number.isFinite(width) && width > 0 ? width : 1440
  const h = Number.isFinite(height) && height > 0 ? height : 900
  return w > h ? 'landscape' : 'portrait'
}

/** Compute base auto-scale factor for any viewport size in the active orientation. */
export function computeBaseAutoScale(
  width: number,
  height: number,
  orientation: ViewportOrientation = resolveOrientation(width, height),
): number {
  const w = Number.isFinite(width) && width > 0 ? width : 1440
  const h = Number.isFinite(height) && height > 0 ? height : 900
  if (orientation === 'landscape') {
    return round3(clamp(Math.min(w / 1600, h / 840), 0.46, 1.35))
  }
  return round3(clamp(Math.min(w / 410, h / 820), 0.72, 1.45))
}

/** Combine viewport auto-scale with the user's relative UI scale preference (90 = 1.0x auto). */
export function computeEffectiveScale(width: number, height: number, uiScaleSetting: number): number {
  const orientation = resolveOrientation(width, height)
  const base = computeBaseAutoScale(width, height, orientation)
  const userFactor = clampUiScale(uiScaleSetting) / DEFAULT_UI_SCALE
  return round3(clamp(base * userFactor, 0.2, 1.65))
}
