import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_UI_SCALE } from './scale'
import {
  computeBaseAutoScale,
  computeEffectiveScale,
  resolveOrientation,
} from './viewport-scale'

test('resolveOrientation separates landscape and portrait strictly by aspect ratio', () => {
  assert.equal(resolveOrientation(1440, 900), 'landscape')
  assert.equal(resolveOrientation(844, 390), 'landscape')
  assert.equal(resolveOrientation(568, 320), 'landscape')
  assert.equal(resolveOrientation(390, 844), 'portrait')
  assert.equal(resolveOrientation(768, 1024), 'portrait')
  assert.equal(resolveOrientation(1080, 1920), 'portrait')
  assert.equal(resolveOrientation(800, 800), 'portrait')
})

test('computeBaseAutoScale keeps 1440x900 baseline at 0.9 and scales all orientations proportionally', () => {
  assert.equal(computeBaseAutoScale(1440, 900), 0.9)
  assert.equal(computeBaseAutoScale(1280, 720), 0.8)
  assert.equal(computeBaseAutoScale(1920, 1080), 1.2)
  assert.equal(computeBaseAutoScale(2560, 1440), 1.35)

  const phoneLandscape = computeBaseAutoScale(844, 390)
  assert.ok(phoneLandscape >= 0.46 && phoneLandscape < 0.55)
  assert.ok(844 / phoneLandscape >= 1400)
  assert.ok(390 / phoneLandscape >= 800)

  const phonePortrait = computeBaseAutoScale(390, 844)
  assert.ok(phonePortrait > 0.9 && phonePortrait < 1.0)

  const tabletPortrait = computeBaseAutoScale(768, 1024)
  assert.ok(tabletPortrait > 1.15 && tabletPortrait <= 1.45)

  const tallMonitor = computeBaseAutoScale(1080, 1920)
  assert.equal(tallMonitor, 1.45)
})

test('computeEffectiveScale applies user multiplier cleanly and guards invalid inputs', () => {
  assert.equal(computeEffectiveScale(1440, 900, DEFAULT_UI_SCALE), 0.9)
  assert.equal(computeEffectiveScale(1440, 900, 45), 0.45)
  assert.equal(computeEffectiveScale(1440, 900, 100), 1.0)
  assert.ok(computeEffectiveScale(0, -100, Number.NaN) > 0)
})
