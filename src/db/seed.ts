// One-time SQLite database initializer and real-app migration.
// Seeds ONLY the learning catalog (subjects, chapters, videos, tests, question
// bank, live schedule, and unearned achievement definitions) — zero fake user
// progress, streaks, XP, notes, doubts, or test history. Every personal metric
// starts cleanly at zero and is recorded genuinely as the user studies.

import type { Database } from 'sql.js'
import type { Chapter, Video } from '../data/content/content-types'
import { DB_SCHEMA_VERSION } from './schema'

const REAL_APP_SEED_SOURCE = 'real-app-v2'
const CATALOG_SIGNATURE_META_KEY = 'catalog_sync_signature'
const NEUTRAL_CATALOG_META_KEY = 'neutral_catalog_v1'

const MOCK_APP_STATE_KEYS_TO_RESET = [
  'streak',
  'hoursToday',
  'points',
  'pointsToday',
  'doubtsAsked',
  'nightOwlCount',
  'earlyBirdCount',
  'lastOwlDay',
  'lastBirdDay',
  'focusSessionsToday',
  'focusSessionsTotal',
  'claimedQuestsByDate',
  'unlockedExtra',
  'votedDoubts',
  'notifications',
  'liveAttended',
  'onboardingXpAwarded',
  'onboardingBonusAwarded',
  'onboardingCompletedHints',
  'onboardingDismissedHints',
] as const

function getMetaValue(db: Database, key: string): string | null {
  try {
    const stmt = db.prepare(`SELECT value FROM meta WHERE key = ? LIMIT 1`)
    stmt.bind([key])
    const val = stmt.step() ? stmt.getAsObject().value : null
    stmt.free()
    return typeof val === 'string' ? val : val != null ? String(val) : null
  } catch {
    return null
  }
}

export function isDatabaseSeeded(db: Database): boolean {
  try {
    const seededAt = getMetaValue(db, 'seeded_at')
    if (!seededAt) return false
    const countRes = db.exec(`SELECT COUNT(*) FROM subjects`)
    const count = Number(countRes[0]?.values[0]?.[0] ?? 0)
    return count > 0
  } catch {
    return false
  }
}

function migrateLegacyMockSeedToRealApp(db: Database, now: number): void {
  db.run('BEGIN TRANSACTION')
  try {
    // Wipe demo-generated personal activity, progress, history, notes, doubts, and charts.
    db.run('DELETE FROM video_progress')
    db.run('DELETE FROM activity')
    db.run('DELETE FROM test_history')
    db.run('DELETE FROM notes')
    db.run('DELETE FROM doubts')
    db.run('DELETE FROM study_hours')
    db.run('DELETE FROM score_trend')
    db.run('DELETE FROM subject_completion')
    db.run('DELETE FROM study_heatmap')

    // Reset all achievement definitions to unearned with 0 progress.
    db.run('UPDATE achievements SET earned = 0, earned_at = NULL, progress = 0')

    // Reset fake personal counters in app_state while preserving user preferences & profile.
    const delStmt = db.prepare(`DELETE FROM app_state WHERE key = ?`)
    for (const key of MOCK_APP_STATE_KEYS_TO_RESET) {
      delStmt.run([key])
    }
    delStmt.free()

    const metaStmt = db.prepare(`INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)`)
    metaStmt.run(['schema_version', String(DB_SCHEMA_VERSION)])
    metaStmt.run(['seed_source', REAL_APP_SEED_SOURCE])
    metaStmt.run(['migrated_at', new Date(now).toISOString()])
    metaStmt.free()

    db.run('COMMIT')
  } catch (err) {
    try {
      db.run('ROLLBACK')
    } catch {
      /* ignore rollback failure */
    }
    throw err
  }
}

async function syncYouTubePlaylistsIntoDb(
  db: Database,
  now: number,
  signature: string,
): Promise<boolean> {
  const { buildNcertYouTubeOnlyCatalog } = await import('../data/content/youtube-playlists')

  const chStmt = db.prepare(
    `SELECT id, subject_id, number, title, topic_count, duration_min FROM chapters ORDER BY sort_order ASC`,
  )
  const currentChapters: Chapter[] = []
  while (chStmt.step()) {
    const r = chStmt.getAsObject()
    currentChapters.push({
      id: String(r.id),
      subjectId: String(r.subject_id),
      number: Number(r.number),
      title: String(r.title),
      topicCount: Number(r.topic_count),
      durationMin: Number(r.duration_min),
    })
  }
  chStmt.free()

  const vStmt = db.prepare(
    `SELECT id, chapter_id, subject_id, number, title, instructor, duration_sec, youtube_id FROM videos ORDER BY sort_order ASC`,
  )
  const currentVideos: Video[] = []
  while (vStmt.step()) {
    const r = vStmt.getAsObject()
    currentVideos.push({
      id: String(r.id),
      chapterId: String(r.chapter_id),
      subjectId: String(r.subject_id),
      number: Number(r.number),
      title: String(r.title),
      instructor: String(r.instructor),
      durationSec: Number(r.duration_sec),
      ...(r.youtube_id ? { youtubeId: String(r.youtube_id) } : {}),
    })
  }
  vStmt.free()

  const merged = buildNcertYouTubeOnlyCatalog(currentChapters, currentVideos)

  db.run('BEGIN TRANSACTION')
  try {
    db.run('DELETE FROM chapters')
    const insCh = db.prepare(
      `INSERT INTO chapters (id, subject_id, number, title, topic_count, duration_min, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    merged.chapters.forEach((c, i) => {
      insCh.run([c.id, c.subjectId, c.number, c.title, c.topicCount, c.durationMin, i])
    })
    insCh.free()

    db.run('DELETE FROM videos')
    const insVid = db.prepare(
      `INSERT INTO videos (id, chapter_id, subject_id, number, title, instructor, duration_sec, youtube_id, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    merged.videos.forEach((v, i) => {
      insVid.run([v.id, v.chapterId, v.subjectId, v.number, v.title, v.instructor, v.durationSec, v.youtubeId ?? null, i])
    })
    insVid.free()

    const metaStmt = db.prepare(`INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)`)
    metaStmt.run(['schema_version', String(DB_SCHEMA_VERSION)])
    metaStmt.run([CATALOG_SIGNATURE_META_KEY, signature])
    metaStmt.run(['catalog_synced_at', new Date(now).toISOString()])
    metaStmt.free()

    db.run('COMMIT')
    return true
  } catch (err) {
    try {
      db.run('ROLLBACK')
    } catch {
      /* ignore rollback failure */
    }
    throw err
  }
}

export async function seedDatabaseIfEmpty(db: Database): Promise<boolean> {
  const now = Date.now()
  if (isDatabaseSeeded(db)) {
    let changed = false
    // One-time upgrade for existing browsers that were seeded with the old mock story.
    const seedSource = getMetaValue(db, 'seed_source')
    if (seedSource === 'initial-seed' || seedSource === null) {
      migrateLegacyMockSeedToRealApp(db, now)
      changed = true
    }
    // Signature-driven sync: skips with 0 DB writes when unchanged, and
    // automatically picks up any future repo changes to chapters or YouTube
    // lectures while keeping all user progress, notes, doubts, XP, and settings.
    const { getCatalogSyncSignature } = await import('../data/content/youtube-playlists')
    const currentSignature = getCatalogSyncSignature()
    if (getMetaValue(db, CATALOG_SIGNATURE_META_KEY) !== currentSignature) {
      await syncYouTubePlaylistsIntoDb(db, now, currentSignature)
      changed = true
    }
    // One-time neutral catalog migration: refresh hardcoded JEE default tests
    // and topic titles only when the user has NOT enabled a custom curriculum.
    if (getMetaValue(db, NEUTRAL_CATALOG_META_KEY) !== '1') {
      const customCurriculumVal = (() => {
        try {
          const stmt = db.prepare(`SELECT value_json FROM app_state WHERE key = 'customCurriculum' LIMIT 1`)
          const val = stmt.step() ? stmt.getAsObject().value_json : null
          stmt.free()
          return val === 'true'
        } catch {
          return false
        }
      })()
      const seed = await import('../data/content/mock-data')
      db.run('BEGIN TRANSACTION')
      try {
        if (!customCurriculumVal) {
          db.run('DELETE FROM tests')
          const testStmt = db.prepare(
            `INSERT OR REPLACE INTO tests (id, name, type, subject, question_count, duration_min, deadline_hours, difficulty, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          seed.tests.forEach((t, i) => {
            testStmt.run([
              t.id,
              t.name,
              t.type,
              t.subject,
              t.questionCount,
              t.durationMin,
              t.deadlineHours,
              t.difficulty,
              i,
            ])
          })
          testStmt.free()
        }
        db.run(
          `UPDATE videos SET title = REPLACE(title, 'JEE Level Problems', 'Problem Solving & Drills') WHERE title LIKE '%JEE Level Problems%'`,
        )
        const metaStmt = db.prepare(`INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)`)
        metaStmt.run([NEUTRAL_CATALOG_META_KEY, '1'])
        metaStmt.free()
        db.run('COMMIT')
        changed = true
      } catch (err) {
        try {
          db.run('ROLLBACK')
        } catch {
          /* ignore rollback failure */
        }
        throw err
      }
    }
    return changed
  }

  // Dynamic import ensures mock-data is never loaded once SQLite is initialized.
  const seed = await import('../data/content/mock-data')
  const { buildNcertYouTubeOnlyCatalog, getCatalogSyncSignature } = await import(
    '../data/content/youtube-playlists'
  )
  const merged = buildNcertYouTubeOnlyCatalog(seed.chapters, seed.videos)
  const initialSignature = getCatalogSyncSignature()

  db.run('BEGIN TRANSACTION')
  try {
    const subStmt = db.prepare(
      `INSERT OR REPLACE INTO subjects (id, name, icon, color, topics_json, sort_order) VALUES (?, ?, ?, ?, ?, ?)`,
    )
    seed.SUBJECTS.forEach((s, i) => {
      subStmt.run([s.id, s.name, s.icon, s.color, s.topics ? JSON.stringify(s.topics) : null, i])
    })
    subStmt.free()

    const chStmt = db.prepare(
      `INSERT OR REPLACE INTO chapters (id, subject_id, number, title, topic_count, duration_min, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    merged.chapters.forEach((c, i) => {
      chStmt.run([c.id, c.subjectId, c.number, c.title, c.topicCount, c.durationMin, i])
    })
    chStmt.free()

    const vidStmt = db.prepare(
      `INSERT OR REPLACE INTO videos (id, chapter_id, subject_id, number, title, instructor, duration_sec, youtube_id, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    merged.videos.forEach((v, i) => {
      vidStmt.run([v.id, v.chapterId, v.subjectId, v.number, v.title, v.instructor, v.durationSec, v.youtubeId ?? null, i])
    })
    vidStmt.free()

    const testStmt = db.prepare(
      `INSERT OR REPLACE INTO tests (id, name, type, subject, question_count, duration_min, deadline_hours, difficulty, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    seed.tests.forEach((t, i) => {
      testStmt.run([
        t.id,
        t.name,
        t.type,
        t.subject,
        t.questionCount,
        t.durationMin,
        t.deadlineHours,
        t.difficulty,
        i,
      ])
    })
    testStmt.free()

    const qStmt = db.prepare(
      `INSERT OR REPLACE INTO questions (id, subject, text, options_json, correct_index, explanation, is_generic, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    let qOrder = 0
    for (const [subject, items] of Object.entries(seed.QUESTION_BANK)) {
      items.forEach((q, idx) => {
        qStmt.run([
          `qb-${subject.toLowerCase()}-${idx + 1}`,
          subject,
          q.text,
          JSON.stringify(q.options),
          q.correct,
          q.exp,
          0,
          qOrder++,
        ])
      })
    }
    seed.GENERIC_STEMS.forEach((q, idx) => {
      qStmt.run([
        `qb-generic-${idx + 1}`,
        'Generic',
        q.text,
        JSON.stringify(q.options),
        q.correct,
        q.exp,
        1,
        qOrder++,
      ])
    })
    qStmt.free()

    const liveStmt = db.prepare(
      `INSERT OR REPLACE INTO live_sessions (id, subject, topic, instructor, starts_in_hours, viewers, is_live, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    seed.liveSessions.forEach((ls, i) => {
      liveStmt.run([ls.id, ls.subject, ls.topic, ls.instructor, ls.startsInHours, ls.viewers, ls.isLive ? 1 : 0, i])
    })
    liveStmt.free()

    // Seed achievement definitions as unearned (0 progress) — earned strictly through real activity.
    const achStmt = db.prepare(
      `INSERT OR REPLACE INTO achievements (id, title, description, category, rarity, icon, earned, earned_at, progress, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    seed.achievements.forEach((a, i) => {
      achStmt.run([
        a.id,
        a.title,
        a.description,
        a.category,
        a.rarity,
        a.icon,
        0,
        null,
        0,
        i,
      ])
    })
    achStmt.free()

    // Personal tables (video_progress, activity, test_history, notes, doubts,
    // study_hours, score_trend, subject_completion, study_heatmap) intentionally
    // start empty so every record reflects real user activity.

    const metaStmt = db.prepare(`INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)`)
    metaStmt.run(['schema_version', String(DB_SCHEMA_VERSION)])
    metaStmt.run(['seeded_at', new Date(now).toISOString()])
    metaStmt.run(['seed_source', REAL_APP_SEED_SOURCE])
    metaStmt.run([CATALOG_SIGNATURE_META_KEY, initialSignature])
    metaStmt.run([NEUTRAL_CATALOG_META_KEY, '1'])
    metaStmt.run(['catalog_synced_at', new Date(now).toISOString()])
    metaStmt.free()

    db.run('COMMIT')
    return true
  } catch (err) {
    try {
      db.run('ROLLBACK')
    } catch {
      /* ignore rollback failure */
    }
    throw err
  }
}
