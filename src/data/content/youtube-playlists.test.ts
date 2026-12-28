import assert from 'node:assert/strict'
import test from 'node:test'
import { chapters as baseChapters, videos as baseVideos } from './mock-data'
import {
  NCERT_CBSE_CLASS11_CHAPTERS,
  YOUTUBE_PLAYLIST_VIDEOS,
  buildNcertYouTubeOnlyCatalog,
  getCatalogSyncSignature,
  matchChapterRule,
  youtubeLectureId,
} from './youtube-playlists'

test('all 54 real YouTube playlist videos map to official NCERT CBSE Class 11 chapters', () => {
  assert.equal(YOUTUBE_PLAYLIST_VIDEOS.length, 54)
  const counts = { physics: 0, chemistry: 0, maths: 0, biology: 0 }
  for (const pv of YOUTUBE_PLAYLIST_VIDEOS) {
    assert.ok(pv.videoId.length >= 10, `invalid videoId: ${pv.videoId}`)
    assert.ok(pv.durationSec > 0, `invalid duration: ${pv.title}`)
    const rule = matchChapterRule(pv.subjectId, pv.title, pv.rawTitle)
    assert.ok(rule, `no NCERT chapter match for ${pv.subjectId}: ${pv.title}`)
    const specs = NCERT_CBSE_CLASS11_CHAPTERS[pv.subjectId as keyof typeof NCERT_CBSE_CLASS11_CHAPTERS]
    assert.ok(
      specs.some((s) => s.id === rule.chapterId),
      `rule chapterId ${rule.chapterId} missing from NCERT spec`,
    )
    counts[pv.subjectId as keyof typeof counts]++
  }
  assert.deepEqual(counts, { physics: 16, chemistry: 8, maths: 13, biology: 17 })
})

test('NCERT CBSE chapter counts match official rationalized Class 11 syllabus', () => {
  assert.equal(NCERT_CBSE_CLASS11_CHAPTERS.physics.length, 14)
  assert.equal(NCERT_CBSE_CLASS11_CHAPTERS.chemistry.length, 9)
  assert.equal(NCERT_CBSE_CLASS11_CHAPTERS.maths.length, 14)
  assert.equal(NCERT_CBSE_CLASS11_CHAPTERS.biology.length, 19)
})

test('buildNcertYouTubeOnlyCatalog removes every non-YouTube lecture and keeps exact NCERT order', () => {
  const result = buildNcertYouTubeOnlyCatalog(baseChapters, baseVideos)

  // Every single mock/placeholder lecture is removed.
  assert.equal(result.removedNonYouTubeCount, baseVideos.length)
  assert.equal(result.videos.length, 54)
  assert.ok(result.videos.every((v) => Boolean(v.youtubeId)), 'found non-YouTube lecture after build')

  // Every playlist video exists once in its exact NCERT chapter.
  for (const pv of YOUTUBE_PLAYLIST_VIDEOS) {
    const found = result.videos.find((v) => v.id === youtubeLectureId(pv.videoId))
    assert.ok(found, `missing video ${pv.videoId}`)
    assert.equal(found.youtubeId, pv.videoId)
    assert.equal(found.subjectId, pv.subjectId)
    const ch = result.chapters.find((c) => c.id === found.chapterId)
    assert.ok(ch, `missing chapter ${found.chapterId}`)
    assert.equal(ch.number, pv.ncertChapterNumber)
  }

  // Physics Ch 3 (Motion in a Plane) has Vectors + Motion in a Plane in order.
  const physCh3 = result.videos.filter((v) => v.chapterId === 'physics-ncert-3')
  assert.deepEqual(
    physCh3.map((v) => v.youtubeId),
    ['d3LKALPGhZc', '8wA2B_5-fBc'],
  )

  // Chapters without a YouTube video yet stay in the syllabus with 0 lectures.
  const chemCh5 = result.chapters.find((c) => c.id === 'chemistry-ncert-5')
  assert.equal(chemCh5?.title, 'Chemical Thermodynamics')
  assert.equal(chemCh5?.topicCount, 0)
  assert.equal(chemCh5?.durationMin, 0)

  const mathsCh10 = result.chapters.find((c) => c.id === 'maths-ncert-10')
  assert.equal(mathsCh10?.title, 'Conic Sections')
  assert.equal(mathsCh10?.topicCount, 0)

  const bioCh12 = result.chapters.find((c) => c.id === 'biology-ncert-12')
  assert.equal(bioCh12?.title, 'Respiration in Plants')
  assert.equal(bioCh12?.topicCount, 0)

  const bioCh13 = result.chapters.find((c) => c.id === 'biology-ncert-13')
  assert.equal(bioCh13?.title, 'Plant Growth and Development')
  assert.equal(bioCh13?.topicCount, 0)

  // Re-running is strictly idempotent with 0 removed and identical length.
  const second = buildNcertYouTubeOnlyCatalog(result.chapters, result.videos)
  assert.equal(second.removedNonYouTubeCount, 0)
  assert.equal(second.videos.length, 54)
  assert.equal(second.chapters.length, result.chapters.length)
})

test('NCERT chapter numbers are strictly sequential within every subject', () => {
  const result = buildNcertYouTubeOnlyCatalog(baseChapters, baseVideos)
  for (const subjectId of ['physics', 'chemistry', 'maths', 'biology'] as const) {
    const nums = result.chapters.filter((c) => c.subjectId === subjectId).map((c) => c.number)
    assert.deepEqual(
      nums,
      nums.map((_, i) => i + 1),
      `non-sequential chapters in ${subjectId}`,
    )
  }
})

test('getCatalogSyncSignature is deterministic and reacts to future catalog edits', () => {
  const sigA = getCatalogSyncSignature()
  const sigB = getCatalogSyncSignature()
  assert.equal(sigA, sigB)
  assert.match(sigA, /^ncert-yt-[0-9a-f]{8}-54$/)

  const withExtraVideo = [
    ...YOUTUBE_PLAYLIST_VIDEOS,
    {
      ...YOUTUBE_PLAYLIST_VIDEOS[0]!,
      videoId: 'EXTRAVIDEO1',
      title: 'Chemical Thermodynamics — One Shot',
      subjectId: 'chemistry',
      ncertChapterNumber: 5,
    },
  ]
  const sigC = getCatalogSyncSignature(NCERT_CBSE_CLASS11_CHAPTERS, withExtraVideo)
  assert.notEqual(sigA, sigC)
})

test('no video appears in another chapter or subject and topicCount matches exactly', () => {
  const result = buildNcertYouTubeOnlyCatalog(baseChapters, baseVideos)
  const chapterById = new Map(result.chapters.map((c) => [c.id, c]))
  const seenVideoIds = new Set<string>()
  const seenYtIds = new Set<string>()

  for (const v of result.videos) {
    assert.ok(!seenVideoIds.has(v.id), `duplicate video id ${v.id}`)
    assert.ok(v.youtubeId && !seenYtIds.has(v.youtubeId), `duplicate youtubeId ${v.youtubeId}`)
    seenVideoIds.add(v.id)
    seenYtIds.add(v.youtubeId)

    const ch = chapterById.get(v.chapterId)
    assert.ok(ch, `video ${v.id} references unknown chapter ${v.chapterId}`)
    assert.equal(v.subjectId, ch.subjectId, `video ${v.id} subject mismatch with chapter ${ch.id}`)
  }

  for (const ch of result.chapters) {
    const actual = result.videos.filter((v) => v.chapterId === ch.id).length
    assert.equal(ch.topicCount, actual, `chapter ${ch.id} topicCount mismatch`)
  }
})

