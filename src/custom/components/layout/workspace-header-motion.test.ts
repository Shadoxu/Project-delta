import test from 'node:test'
import assert from 'node:assert/strict'
import {
  HEADER_COMPRESSED_HEIGHT,
  HEADER_EXPANDED_HEIGHT,
  computeHeaderMetrics,
  isHeaderFullyCompressed,
} from './workspace-header-motion'

test('header stays expanded at rest and when hovered', () => {
  const rest = computeHeaderMetrics(0, false)
  assert.equal(rest.height, HEADER_EXPANDED_HEIGHT)
  assert.equal(rest.contentOpacity, 1)
  assert.equal(rest.isFullyCompressed, false)

  const hovered = computeHeaderMetrics(1, true)
  assert.equal(hovered.height, HEADER_EXPANDED_HEIGHT)
  assert.equal(hovered.isCompressed, false)
  assert.equal(hovered.isFullyCompressed, false)
})

test('edge line remains gated off throughout mid-compression phase', () => {
  for (const p of [0.1, 0.35, 0.65, 0.85, 0.97]) {
    const metrics = computeHeaderMetrics(p, false)
    assert.equal(metrics.isFullyCompressed, false)
    assert.equal(isHeaderFullyCompressed(p), false)
  }
})

test('edge line unlocks only once header compression completes', () => {
  const done = computeHeaderMetrics(1, false)
  assert.equal(done.height, HEADER_COMPRESSED_HEIGHT)
  assert.equal(done.contentOpacity, 0)
  assert.equal(done.isCompressed, true)
  assert.equal(done.isFullyCompressed, true)
  assert.equal(isHeaderFullyCompressed(0.98), true)
})
