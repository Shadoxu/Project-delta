import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MOBILE_DOCK_ORDER,
  computeNavTransition,
  dockIndexForPath,
  resolveDockSwipe,
  rubberBandSwipeOffset,
  shouldDismissSheet,
} from './mobile-nav-motion'

test('dockIndexForPath maps all 6 dock destinations and aliases accurately', () => {
  assert.equal(dockIndexForPath('/'), 0)
  assert.equal(dockIndexForPath('/home'), 0)
  assert.equal(dockIndexForPath('/learning'), 1)
  assert.equal(dockIndexForPath('/library'), 1)
  assert.equal(dockIndexForPath('/doubts'), 1)
  assert.equal(dockIndexForPath('/notes'), 2)
  assert.equal(dockIndexForPath('/tests'), 3)
  assert.equal(dockIndexForPath('/syllabus'), 4)
  assert.equal(dockIndexForPath('/focus'), 5)
  assert.equal(dockIndexForPath('/profile'), -1)
  assert.equal(dockIndexForPath('/analytics'), -1)
  assert.equal(dockIndexForPath('/playground'), -1)
})

test('computeNavTransition distinguishes forward, back, push, pop, and none', () => {
  assert.equal(computeNavTransition('/', '/notes'), 'forward')
  assert.equal(computeNavTransition('/tests', '/learning'), 'back')
  assert.equal(computeNavTransition('/home', '/'), 'none')
  assert.equal(computeNavTransition('/syllabus', '/focus'), 'forward')
  assert.equal(computeNavTransition('/focus', '/home'), 'back')
  assert.equal(computeNavTransition('/', '/profile'), 'push')
  assert.equal(computeNavTransition('/profile', '/notes'), 'pop')
})

test('resolveDockSwipe switches neighboring tabs on clear drag or quick flick', () => {
  assert.deepEqual(resolveDockSwipe(-80, 12, 320, 0), {
    targetTab: 'learning',
    direction: 'forward',
  })
  assert.deepEqual(resolveDockSwipe(72, -10, 350, 3), {
    targetTab: 'notes',
    direction: 'back',
  })
  // Quick flick passes with shorter distance
  assert.deepEqual(resolveDockSwipe(-48, 8, 180, 4), {
    targetTab: 'focus',
    direction: 'forward',
  })
})

test('resolveDockSwipe ignores vertical scrolls, short taps, and edge overswipes', () => {
  assert.equal(resolveDockSwipe(-18, 4, 150, 1), null)
  assert.equal(resolveDockSwipe(-70, 75, 200, 1), null)
  assert.equal(resolveDockSwipe(90, 0, 200, 0), null)
  assert.equal(resolveDockSwipe(-90, 0, 200, MOBILE_DOCK_ORDER.length - 1), null)
  assert.equal(resolveDockSwipe(-90, 0, 200, -1), null)
})

test('rubberBandSwipeOffset resists at edges and clamps cleanly', () => {
  assert.ok(rubberBandSwipeOffset(100, 0, 6) < rubberBandSwipeOffset(100, 2, 6))
  assert.ok(rubberBandSwipeOffset(-100, 5, 6) > rubberBandSwipeOffset(-100, 2, 6))
  assert.equal(rubberBandSwipeOffset(-500, 2, 6), -42)
  assert.equal(rubberBandSwipeOffset(500, 2, 6), 42)
})

test('shouldDismissSheet requires downward drag threshold or fast flick', () => {
  assert.equal(shouldDismissSheet(-50, 100), false)
  assert.equal(shouldDismissSheet(30, 150), false)
  assert.equal(shouldDismissSheet(90, 400), true)
  assert.equal(shouldDismissSheet(50, 180), true)
  assert.equal(shouldDismissSheet(50, 420), false)
})
