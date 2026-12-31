export interface SubjectBreakdownRow {
  sub: string
  total: number
  correct: number
  wrong: number
  unattempted: number
}

/**
 * Returns score percentage guarded against zero/negative totals so UI views
 * never display NaN% or Infinity%.
 */
export function safeScorePercent(score: number, total: number): number {
  if (!Number.isFinite(score) || !Number.isFinite(total) || total <= 0) return 0
  return (score / total) * 100
}

/**
 * Builds an estimated per-subject breakdown for historical test rows that do
 * not carry per-question records. Scales proportionally to `score / total`
 * (never a hardcoded exam denominator like 300).
 */
export function estimateSubjectBreakdown(
  subjectNames: string[],
  row: { score: number; total: number } | null,
): SubjectBreakdownRow[] {
  const subjects = subjectNames.length > 0 ? subjectNames : ['General']
  const ratio =
    row && Number.isFinite(row.score) && Number.isFinite(row.total) && row.total > 0
      ? Math.max(0, Math.min(1, row.score / row.total))
      : 0.5

  return subjects.map((sub, k) => {
    const total = 10
    const rawCorrect = Math.round(ratio * total)
    const jitter = subjects.length > 1 && k === 0 ? 0 : k % 2 === 1 ? -1 : 0
    const correct = Math.max(0, Math.min(total, rawCorrect + jitter))
    const remaining = total - correct
    const wrong = Math.min(remaining, Math.max(0, Math.round((1 - ratio) * total * 0.6)))
    return {
      sub,
      total,
      correct,
      wrong,
      unattempted: total - correct - wrong,
    }
  })
}
