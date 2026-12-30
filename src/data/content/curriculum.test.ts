import test from 'node:test'
import assert from 'node:assert/strict'
import {
  EXAM_PRESETS,
  buildCurriculumCatalog,
  getMarkingSchemeForExam,
  isAcademicCurriculum,
  resolveSubjectsFromIds,
} from './curriculum'

test('EXAM_PRESETS includes first-class NEET, BSc, MSc, JEE, and Custom tracks', () => {
  const ids = EXAM_PRESETS.map((p) => p.id)
  assert.ok(ids.includes('neet'), 'expected dedicated NEET preset')
  assert.ok(ids.includes('bsc'), 'expected dedicated BSc preset')
  assert.ok(ids.includes('msc'), 'expected dedicated MSc preset')
  assert.ok(ids.includes('engineering'), 'expected JEE / Engineering preset')
  assert.ok(ids.includes('custom'), 'expected Custom preset')
})

test('getMarkingSchemeForExam applies +4/-1 only to competitive entrance tracks', () => {
  assert.deepEqual(getMarkingSchemeForExam('NEET'), {
    correct: 4,
    wrong: -1,
    label: '+4 per correct, −1 per wrong',
    shortLabel: '+4 / −1 marking',
    isCompetitive: true,
  })
  assert.deepEqual(getMarkingSchemeForExam('JEE / Engineering'), {
    correct: 4,
    wrong: -1,
    label: '+4 per correct, −1 per wrong',
    shortLabel: '+4 / −1 marking',
    isCompetitive: true,
  })
  assert.deepEqual(getMarkingSchemeForExam('BSc'), {
    correct: 1,
    wrong: 0,
    label: '+1 per correct, no negative marking',
    shortLabel: '+1 / 0 marking',
    isCompetitive: false,
  })
  assert.deepEqual(getMarkingSchemeForExam('MSc Data Science'), {
    correct: 1,
    wrong: 0,
    label: '+1 per correct, no negative marking',
    shortLabel: '+1 / 0 marking',
    isCompetitive: false,
  })
  assert.deepEqual(getMarkingSchemeForExam(''), {
    correct: 1,
    wrong: 0,
    label: '+1 per correct, no negative marking',
    shortLabel: '+1 / 0 marking',
    isCompetitive: false,
  })
})

test('isAcademicCurriculum recognizes degree and university tracks', () => {
  assert.equal(isAcademicCurriculum('BSc'), true)
  assert.equal(isAcademicCurriculum('MSc Physics'), true)
  assert.equal(isAcademicCurriculum('University / College'), true)
  assert.equal(isAcademicCurriculum('NEET'), false)
  assert.equal(isAcademicCurriculum('JEE / Engineering'), false)
})

test('buildCurriculumCatalog builds NEET, BSc, and MSc catalogs with zero leaked JEE strings', () => {
  for (const presetId of ['neet', 'bsc', 'msc'] as const) {
    const preset = EXAM_PRESETS.find((p) => p.id === presetId)
    assert.ok(preset)
    const subjects = resolveSubjectsFromIds(preset.subjectIds)
    const catalog = buildCurriculumCatalog(preset.name, subjects)
    assert.ok(catalog.subjects.length >= 4)
    assert.ok(catalog.chapters.length > 0)
    assert.ok(catalog.videos.length > 0)
    assert.ok(catalog.tests.length >= 16)
    for (const t of catalog.tests) {
      assert.equal(/\bJEE\b/i.test(t.name), false, `unexpected JEE in ${preset.name} test: ${t.name}`)
      assert.equal(/\bJEE\b/i.test(t.type), false, `unexpected JEE in ${preset.name} type: ${t.type}`)
    }
    if (presetId === 'bsc' || presetId === 'msc') {
      const types = new Set(catalog.tests.map((t) => t.type))
      assert.ok(types.has('Unit Test'), `${preset.name} should include Unit Test`)
      assert.ok(types.has('Midterm Mock'), `${preset.name} should include Midterm Mock`)
      assert.ok(types.has('Final Exam'), `${preset.name} should include Final Exam`)
    }
    if (presetId === 'neet') {
      assert.ok(catalog.subjects.some((s) => s.id === 'biology'), 'NEET must include Biology')
    }
  }
})
