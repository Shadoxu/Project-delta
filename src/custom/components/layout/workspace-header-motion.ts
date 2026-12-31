// Pure motion & geometry helpers for WorkspaceHeader scroll compression and
// post-compression edge-light reveal gating.

export const HEADER_EXPANDED_HEIGHT = 64
export const HEADER_COMPRESSED_HEIGHT = 3
export const HEADER_COMPRESS_THRESHOLD = 0.98

export interface HeaderMotionMetrics {
  progress: number
  height: number
  contentOpacity: number
  contentScale: number
  contentShiftY: number
  isCompressed: boolean
  isFullyCompressed: boolean
}

export function clampProgress(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(1, Math.max(0, value))
}

export function isHeaderFullyCompressed(progress: number): boolean {
  return clampProgress(progress) >= HEADER_COMPRESS_THRESHOLD
}

export function computeHeaderMetrics(rawProgress: number, hovered: boolean): HeaderMotionMetrics {
  const progress = hovered ? 0 : clampProgress(rawProgress)
  const height =
    Math.round(
      (HEADER_EXPANDED_HEIGHT - (HEADER_EXPANDED_HEIGHT - HEADER_COMPRESSED_HEIGHT) * progress) * 10,
    ) / 10
  return {
    progress,
    height,
    contentOpacity: Math.max(0, 1 - progress * 1.45),
    contentScale: 1 - progress * 0.08,
    contentShiftY: -progress * 10,
    isCompressed: progress > 0.65,
    isFullyCompressed: isHeaderFullyCompressed(progress),
  }
}
