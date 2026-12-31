import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { estimateSubjectBreakdown, safeScorePercent } from './analysis-math.ts'

describe('safeScorePercent', () => {
  it('computes standard percentage', () => {
    assert.equal(safeScorePercent(27, 30), 90)
    assert.equal(safeScorePercent(150, 300), 50)
  })

  it('guards against zero, negative, or non-finite totals', () => {
    assert.equal(safeScorePercent(10, 0), 0)
    assert.equal(safeScorePercent(10, -5), 0)
    assert.equal(safeScorePercent(Number.NaN, 10), 0)
  })
})

describe('estimateSubjectBreakdown', () => {
  it('scales proportionally for non-300 totals like BSc 30-mark tests', () => {
    const rows = estimateSubjectBreakdown(['Mathematics', 'Physics', 'Chemistry'], {
      score: 28,
      total: 30,
    })
    assert.equal(rows.length, 3)
    assert.ok(rows[0]!.correct >= 8, `Expected high correct count for 28/30, got ${rows[0]!.correct}`)
    for (const r of rows) {
      assert.equal(r.correct + r.wrong + r.unattempted, r.total)
      assert.ok(r.correct >= 0 && r.wrong >= 0 && r.unattempted >= 0)
    }
  })

  it('handles zero-score and zero-total rows cleanly without NaN', () => {
    const zeroScore = estimateSubjectBreakdown(['Biology'], { score: 0, total: 120 })
    assert.equal(zeroScore[0]!.correct, 0)
    assert.equal(zeroScore[0]!.correct + zeroScore[0]!.wrong + zeroScore[0]!.unattempted, 10)

    const zeroTotal = estimateSubjectBreakdown([], { score: 10, total: 0 })
    assert.equal(zeroTotal[0]!.sub, 'General')
    assert.equal(zeroTotal[0]!.correct, 5)
  })
})
