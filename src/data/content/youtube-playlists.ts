// Real Class 11 One Shot YouTube playlist catalog, official rationalized
// NCERT CBSE Class 11 syllabus definitions, and pure catalog builder.
// Keeps ONLY real YouTube lectures in each chapter — zero mock/placeholder
// lectures — while preserving exact NCERT CBSE chapter order and names.

import type { Chapter, SubjectId, Video } from './content-types'

export interface YouTubePlaylistVideo {
  videoId: string
  subjectId: SubjectId
  playlistId: string
  rawTitle: string
  title: string
  instructor: string
  durationSec: number
  /** Canonical rationalized NCERT CBSE Class 11 chapter number (1-based). */
  ncertChapterNumber: number
  /** Canonical rationalized NCERT CBSE Class 11 chapter title. */
  preferredChapter: string
  /** Optional NCERT order hint inside the subject (lower = earlier). */
  orderHint: number
}

export interface NcertChapterSpec {
  id: string
  subjectId: SubjectId
  number: number
  title: string
}

/**
 * Official rationalized NCERT / CBSE Class 11 syllabus chapters across
 * Physics (14), Chemistry (9), Mathematics (14), and Biology (19).
 */
export const NCERT_CBSE_CLASS11_CHAPTERS: Record<
  'physics' | 'chemistry' | 'maths' | 'biology',
  NcertChapterSpec[]
> = {
  physics: [
    { id: 'physics-ncert-1', subjectId: 'physics', number: 1, title: 'Units and Measurements' },
    { id: 'physics-ncert-2', subjectId: 'physics', number: 2, title: 'Motion in a Straight Line' },
    { id: 'physics-ncert-3', subjectId: 'physics', number: 3, title: 'Motion in a Plane' },
    { id: 'physics-ncert-4', subjectId: 'physics', number: 4, title: 'Laws of Motion' },
    { id: 'physics-ncert-5', subjectId: 'physics', number: 5, title: 'Work, Energy and Power' },
    { id: 'physics-ncert-6', subjectId: 'physics', number: 6, title: 'System of Particles and Rotational Motion' },
    { id: 'physics-ncert-7', subjectId: 'physics', number: 7, title: 'Gravitation' },
    { id: 'physics-ncert-8', subjectId: 'physics', number: 8, title: 'Mechanical Properties of Solids' },
    { id: 'physics-ncert-9', subjectId: 'physics', number: 9, title: 'Mechanical Properties of Fluids' },
    { id: 'physics-ncert-10', subjectId: 'physics', number: 10, title: 'Thermal Properties of Matter' },
    { id: 'physics-ncert-11', subjectId: 'physics', number: 11, title: 'Thermodynamics' },
    { id: 'physics-ncert-12', subjectId: 'physics', number: 12, title: 'Kinetic Theory' },
    { id: 'physics-ncert-13', subjectId: 'physics', number: 13, title: 'Oscillations' },
    { id: 'physics-ncert-14', subjectId: 'physics', number: 14, title: 'Waves' },
  ],
  chemistry: [
    { id: 'chemistry-ncert-1', subjectId: 'chemistry', number: 1, title: 'Some Basic Concepts of Chemistry' },
    { id: 'chemistry-ncert-2', subjectId: 'chemistry', number: 2, title: 'Structure of Atom' },
    { id: 'chemistry-ncert-3', subjectId: 'chemistry', number: 3, title: 'Classification of Elements and Periodicity in Properties' },
    { id: 'chemistry-ncert-4', subjectId: 'chemistry', number: 4, title: 'Chemical Bonding and Molecular Structure' },
    { id: 'chemistry-ncert-5', subjectId: 'chemistry', number: 5, title: 'Chemical Thermodynamics' },
    { id: 'chemistry-ncert-6', subjectId: 'chemistry', number: 6, title: 'Equilibrium' },
    { id: 'chemistry-ncert-7', subjectId: 'chemistry', number: 7, title: 'Redox Reactions' },
    { id: 'chemistry-ncert-8', subjectId: 'chemistry', number: 8, title: 'Organic Chemistry: Basic Principles and Techniques' },
    { id: 'chemistry-ncert-9', subjectId: 'chemistry', number: 9, title: 'Hydrocarbons' },
  ],
  maths: [
    { id: 'maths-ncert-1', subjectId: 'maths', number: 1, title: 'Sets' },
    { id: 'maths-ncert-2', subjectId: 'maths', number: 2, title: 'Relations and Functions' },
    { id: 'maths-ncert-3', subjectId: 'maths', number: 3, title: 'Trigonometric Functions' },
    { id: 'maths-ncert-4', subjectId: 'maths', number: 4, title: 'Complex Numbers and Quadratic Equations' },
    { id: 'maths-ncert-5', subjectId: 'maths', number: 5, title: 'Linear Inequalities' },
    { id: 'maths-ncert-6', subjectId: 'maths', number: 6, title: 'Permutations and Combinations' },
    { id: 'maths-ncert-7', subjectId: 'maths', number: 7, title: 'Binomial Theorem' },
    { id: 'maths-ncert-8', subjectId: 'maths', number: 8, title: 'Sequences and Series' },
    { id: 'maths-ncert-9', subjectId: 'maths', number: 9, title: 'Straight Lines' },
    { id: 'maths-ncert-10', subjectId: 'maths', number: 10, title: 'Conic Sections' },
    { id: 'maths-ncert-11', subjectId: 'maths', number: 11, title: 'Introduction to Three Dimensional Geometry' },
    { id: 'maths-ncert-12', subjectId: 'maths', number: 12, title: 'Limits and Derivatives' },
    { id: 'maths-ncert-13', subjectId: 'maths', number: 13, title: 'Statistics' },
    { id: 'maths-ncert-14', subjectId: 'maths', number: 14, title: 'Probability' },
  ],
  biology: [
    { id: 'biology-ncert-1', subjectId: 'biology', number: 1, title: 'The Living World' },
    { id: 'biology-ncert-2', subjectId: 'biology', number: 2, title: 'Biological Classification' },
    { id: 'biology-ncert-3', subjectId: 'biology', number: 3, title: 'Plant Kingdom' },
    { id: 'biology-ncert-4', subjectId: 'biology', number: 4, title: 'Animal Kingdom' },
    { id: 'biology-ncert-5', subjectId: 'biology', number: 5, title: 'Morphology of Flowering Plants' },
    { id: 'biology-ncert-6', subjectId: 'biology', number: 6, title: 'Anatomy of Flowering Plants' },
    { id: 'biology-ncert-7', subjectId: 'biology', number: 7, title: 'Structural Organisation in Animals' },
    { id: 'biology-ncert-8', subjectId: 'biology', number: 8, title: 'Cell: The Unit of Life' },
    { id: 'biology-ncert-9', subjectId: 'biology', number: 9, title: 'Biomolecules' },
    { id: 'biology-ncert-10', subjectId: 'biology', number: 10, title: 'Cell Cycle and Cell Division' },
    { id: 'biology-ncert-11', subjectId: 'biology', number: 11, title: 'Photosynthesis in Higher Plants' },
    { id: 'biology-ncert-12', subjectId: 'biology', number: 12, title: 'Respiration in Plants' },
    { id: 'biology-ncert-13', subjectId: 'biology', number: 13, title: 'Plant Growth and Development' },
    { id: 'biology-ncert-14', subjectId: 'biology', number: 14, title: 'Breathing and Exchange of Gases' },
    { id: 'biology-ncert-15', subjectId: 'biology', number: 15, title: 'Body Fluids and Circulation' },
    { id: 'biology-ncert-16', subjectId: 'biology', number: 16, title: 'Excretory Products and their Elimination' },
    { id: 'biology-ncert-17', subjectId: 'biology', number: 17, title: 'Locomotion and Movement' },
    { id: 'biology-ncert-18', subjectId: 'biology', number: 18, title: 'Neural Control and Coordination' },
    { id: 'biology-ncert-19', subjectId: 'biology', number: 19, title: 'Chemical Coordination and Integration' },
  ],
}

export interface ChapterMatchRule {
  subjectId: SubjectId
  keywords: string[]
  chapterId: string
  chapterTitle: string
}

const CHAPTER_RULES: ChapterMatchRule[] = [
  // --- PHYSICS (14 NCERT chapters) ---
  { subjectId: 'physics', keywords: ['units and measurements', 'units & measurements', 'dimensions'], chapterId: 'physics-ncert-1', chapterTitle: 'Units and Measurements' },
  { subjectId: 'physics', keywords: ['motion in a straight line'], chapterId: 'physics-ncert-2', chapterTitle: 'Motion in a Straight Line' },
  { subjectId: 'physics', keywords: ['vectors', 'motion in a plane'], chapterId: 'physics-ncert-3', chapterTitle: 'Motion in a Plane' },
  { subjectId: 'physics', keywords: ['laws of motion', 'friction', 'circular dynamics'], chapterId: 'physics-ncert-4', chapterTitle: 'Laws of Motion' },
  { subjectId: 'physics', keywords: ['work energy', 'work, energy'], chapterId: 'physics-ncert-5', chapterTitle: 'Work, Energy and Power' },
  { subjectId: 'physics', keywords: ['rotational motion', 'system of particles', 'rotational dynamics'], chapterId: 'physics-ncert-6', chapterTitle: 'System of Particles and Rotational Motion' },
  { subjectId: 'physics', keywords: ['gravitation'], chapterId: 'physics-ncert-7', chapterTitle: 'Gravitation' },
  { subjectId: 'physics', keywords: ['mechanical properties of solids'], chapterId: 'physics-ncert-8', chapterTitle: 'Mechanical Properties of Solids' },
  { subjectId: 'physics', keywords: ['mechanical properties of fluids'], chapterId: 'physics-ncert-9', chapterTitle: 'Mechanical Properties of Fluids' },
  { subjectId: 'physics', keywords: ['thermal properties of matter', 'thermal properties'], chapterId: 'physics-ncert-10', chapterTitle: 'Thermal Properties of Matter' },
  { subjectId: 'physics', keywords: ['thermodynamics'], chapterId: 'physics-ncert-11', chapterTitle: 'Thermodynamics' },
  { subjectId: 'physics', keywords: ['kinetic theory of gases', 'kinetic theory'], chapterId: 'physics-ncert-12', chapterTitle: 'Kinetic Theory' },
  { subjectId: 'physics', keywords: ['oscillations'], chapterId: 'physics-ncert-13', chapterTitle: 'Oscillations' },
  { subjectId: 'physics', keywords: ['waves'], chapterId: 'physics-ncert-14', chapterTitle: 'Waves' },

  // --- CHEMISTRY (9 NCERT chapters) ---
  { subjectId: 'chemistry', keywords: ['some basic concepts of chemistry', 'mole concept'], chapterId: 'chemistry-ncert-1', chapterTitle: 'Some Basic Concepts of Chemistry' },
  { subjectId: 'chemistry', keywords: ['structure of atom', 'atomic structure'], chapterId: 'chemistry-ncert-2', chapterTitle: 'Structure of Atom' },
  { subjectId: 'chemistry', keywords: ['periodic classification', 'classification of elements', 'periodicity'], chapterId: 'chemistry-ncert-3', chapterTitle: 'Classification of Elements and Periodicity in Properties' },
  { subjectId: 'chemistry', keywords: ['chemical bonding'], chapterId: 'chemistry-ncert-4', chapterTitle: 'Chemical Bonding and Molecular Structure' },
  { subjectId: 'chemistry', keywords: ['chemical thermodynamics', 'thermodynamics'], chapterId: 'chemistry-ncert-5', chapterTitle: 'Chemical Thermodynamics' },
  { subjectId: 'chemistry', keywords: ['chemical equilibrium', 'equilibrium'], chapterId: 'chemistry-ncert-6', chapterTitle: 'Equilibrium' },
  { subjectId: 'chemistry', keywords: ['redox reaction', 'redox'], chapterId: 'chemistry-ncert-7', chapterTitle: 'Redox Reactions' },
  { subjectId: 'chemistry', keywords: ['iupac', 'isomerism', 'organic chemistry'], chapterId: 'chemistry-ncert-8', chapterTitle: 'Organic Chemistry: Basic Principles and Techniques' },
  { subjectId: 'chemistry', keywords: ['hydrocarbons'], chapterId: 'chemistry-ncert-9', chapterTitle: 'Hydrocarbons' },

  // --- MATHS (14 NCERT chapters) ---
  { subjectId: 'maths', keywords: ['sets'], chapterId: 'maths-ncert-1', chapterTitle: 'Sets' },
  { subjectId: 'maths', keywords: ['relation and functions', 'relations and functions'], chapterId: 'maths-ncert-2', chapterTitle: 'Relations and Functions' },
  { subjectId: 'maths', keywords: ['trigonometric functions', 'trigonometry'], chapterId: 'maths-ncert-3', chapterTitle: 'Trigonometric Functions' },
  { subjectId: 'maths', keywords: ['complex numbers'], chapterId: 'maths-ncert-4', chapterTitle: 'Complex Numbers and Quadratic Equations' },
  { subjectId: 'maths', keywords: ['linear inequalities', 'inequalities'], chapterId: 'maths-ncert-5', chapterTitle: 'Linear Inequalities' },
  { subjectId: 'maths', keywords: ['permutations'], chapterId: 'maths-ncert-6', chapterTitle: 'Permutations and Combinations' },
  { subjectId: 'maths', keywords: ['binomial theorem', 'binomial'], chapterId: 'maths-ncert-7', chapterTitle: 'Binomial Theorem' },
  { subjectId: 'maths', keywords: ['sequence and series', 'sequences and series'], chapterId: 'maths-ncert-8', chapterTitle: 'Sequences and Series' },
  { subjectId: 'maths', keywords: ['straight lines'], chapterId: 'maths-ncert-9', chapterTitle: 'Straight Lines' },
  { subjectId: 'maths', keywords: ['conic sections'], chapterId: 'maths-ncert-10', chapterTitle: 'Conic Sections' },
  { subjectId: 'maths', keywords: ['3d geometry', 'three dimensional geometry'], chapterId: 'maths-ncert-11', chapterTitle: 'Introduction to Three Dimensional Geometry' },
  { subjectId: 'maths', keywords: ['limits and derivatives', 'limits'], chapterId: 'maths-ncert-12', chapterTitle: 'Limits and Derivatives' },
  { subjectId: 'maths', keywords: ['statistics'], chapterId: 'maths-ncert-13', chapterTitle: 'Statistics' },
  { subjectId: 'maths', keywords: ['probability'], chapterId: 'maths-ncert-14', chapterTitle: 'Probability' },

  // --- BIOLOGY (19 NCERT chapters) ---
  { subjectId: 'biology', keywords: ['the living world', 'living world'], chapterId: 'biology-ncert-1', chapterTitle: 'The Living World' },
  { subjectId: 'biology', keywords: ['biological classification'], chapterId: 'biology-ncert-2', chapterTitle: 'Biological Classification' },
  { subjectId: 'biology', keywords: ['plant kingdom'], chapterId: 'biology-ncert-3', chapterTitle: 'Plant Kingdom' },
  { subjectId: 'biology', keywords: ['animal kingdom'], chapterId: 'biology-ncert-4', chapterTitle: 'Animal Kingdom' },
  { subjectId: 'biology', keywords: ['morphology of flowering'], chapterId: 'biology-ncert-5', chapterTitle: 'Morphology of Flowering Plants' },
  { subjectId: 'biology', keywords: ['anatomy of flowering'], chapterId: 'biology-ncert-6', chapterTitle: 'Anatomy of Flowering Plants' },
  { subjectId: 'biology', keywords: ['structural organisation in animals'], chapterId: 'biology-ncert-7', chapterTitle: 'Structural Organisation in Animals' },
  { subjectId: 'biology', keywords: ['cell the unit of life', 'cell: the unit of life'], chapterId: 'biology-ncert-8', chapterTitle: 'Cell: The Unit of Life' },
  { subjectId: 'biology', keywords: ['biomolecules'], chapterId: 'biology-ncert-9', chapterTitle: 'Biomolecules' },
  { subjectId: 'biology', keywords: ['cell cycle', 'cell division'], chapterId: 'biology-ncert-10', chapterTitle: 'Cell Cycle and Cell Division' },
  { subjectId: 'biology', keywords: ['photosynthesis'], chapterId: 'biology-ncert-11', chapterTitle: 'Photosynthesis in Higher Plants' },
  { subjectId: 'biology', keywords: ['respiration in plants'], chapterId: 'biology-ncert-12', chapterTitle: 'Respiration in Plants' },
  { subjectId: 'biology', keywords: ['plant growth'], chapterId: 'biology-ncert-13', chapterTitle: 'Plant Growth and Development' },
  { subjectId: 'biology', keywords: ['breathing and exchange'], chapterId: 'biology-ncert-14', chapterTitle: 'Breathing and Exchange of Gases' },
  { subjectId: 'biology', keywords: ['body fluids and circulation'], chapterId: 'biology-ncert-15', chapterTitle: 'Body Fluids and Circulation' },
  { subjectId: 'biology', keywords: ['excretory products'], chapterId: 'biology-ncert-16', chapterTitle: 'Excretory Products and their Elimination' },
  { subjectId: 'biology', keywords: ['locomotion and movement'], chapterId: 'biology-ncert-17', chapterTitle: 'Locomotion and Movement' },
  { subjectId: 'biology', keywords: ['neural control'], chapterId: 'biology-ncert-18', chapterTitle: 'Neural Control and Coordination' },
  { subjectId: 'biology', keywords: ['chemical coordination'], chapterId: 'biology-ncert-19', chapterTitle: 'Chemical Coordination and Integration' },
]

export const YOUTUBE_PLAYLIST_IDS = {
  maths: 'PLev-MfB_WiONdAzYllhUFjeW04nITRgkC',
  chemistry: 'PLev-MfB_WiOOCULbiA3SKbP5u1MeGA2KL',
  biology: 'PLev-MfB_WiOOAbMsYprGrUF1W_S4qVKyV',
  physics: 'PLev-MfB_WiONl1Rifc4OliH5rYRlXa62j',
} as const

/** All 54 real YouTube videos from the 4 supplied Class 11 playlists. */
export const YOUTUBE_PLAYLIST_VIDEOS: YouTubePlaylistVideo[] = [
  // ======================== PHYSICS (16) ========================
  {
    videoId: '8UdbJrIp47I',
    subjectId: 'physics',
    playlistId: YOUTUBE_PLAYLIST_IDS.physics,
    rawTitle: 'Units and Measurements Class 11 One Shot 🔥 | NCERT + PYQs + Tricks | Physics Chapter 1',
    title: 'Units and Measurements — One Shot',
    instructor: 'Akshay Tyagi Sir',
    durationSec: 7546,
    ncertChapterNumber: 1,
    preferredChapter: 'Units and Measurements',
    orderHint: 1,
  },
  {
    videoId: 'Tf_NDFEPiEQ',
    subjectId: 'physics',
    playlistId: YOUTUBE_PLAYLIST_IDS.physics,
    rawTitle: 'Motion in a Straight Line Class 11 One Shot🔥| NCERT + Derivation + PYQs | Physics Chapter 2',
    title: 'Motion in a Straight Line — One Shot',
    instructor: 'Akshay Tyagi Sir',
    durationSec: 9500,
    ncertChapterNumber: 2,
    preferredChapter: 'Motion in a Straight Line',
    orderHint: 2,
  },
  {
    videoId: 'd3LKALPGhZc',
    subjectId: 'physics',
    playlistId: YOUTUBE_PLAYLIST_IDS.physics,
    rawTitle: 'Vectors Physics class 11th One Shot🔥| NCERT + PYQs + Derivations | Motion in a Plane Chapter 3',
    title: 'Vectors — One Shot',
    instructor: 'Akshay Tyagi Sir',
    durationSec: 8778,
    ncertChapterNumber: 3,
    preferredChapter: 'Motion in a Plane',
    orderHint: 3,
  },
  {
    videoId: '8wA2B_5-fBc',
    subjectId: 'physics',
    playlistId: YOUTUBE_PLAYLIST_IDS.physics,
    rawTitle: 'Motion in a Plane Class 11 One Shot🔥| NCERT + PYQs + Derivations | Physics Chapter 3',
    title: 'Motion in a Plane — One Shot',
    instructor: 'Akshay Tyagi Sir',
    durationSec: 9182,
    ncertChapterNumber: 3,
    preferredChapter: 'Motion in a Plane',
    orderHint: 4,
  },
  {
    videoId: 'FAc6PUTcHCk',
    subjectId: 'physics',
    playlistId: YOUTUBE_PLAYLIST_IDS.physics,
    rawTitle: 'Laws Of Motion Class 11 One Shot 🔥| NCERT + PYQs + Derivations | Physics Chapter 4',
    title: 'Laws of Motion — One Shot',
    instructor: 'Akshay Tyagi Sir',
    durationSec: 9256,
    ncertChapterNumber: 4,
    preferredChapter: 'Laws of Motion',
    orderHint: 5,
  },
  {
    videoId: 'DxIuH5eazSE',
    subjectId: 'physics',
    playlistId: YOUTUBE_PLAYLIST_IDS.physics,
    rawTitle: 'Friction And Circular Dynamics | Full Chapter in ONE SHOT | Class 11 Physics 🔥',
    title: 'Friction and Circular Dynamics — One Shot',
    instructor: 'Akshay Tyagi Sir',
    durationSec: 10231,
    ncertChapterNumber: 4,
    preferredChapter: 'Laws of Motion',
    orderHint: 6,
  },
  {
    videoId: 'dhNhg9t3Lhw',
    subjectId: 'physics',
    playlistId: YOUTUBE_PLAYLIST_IDS.physics,
    rawTitle: 'Work Energy And Power class 11 One Shot 🔥 | NCERT  + Derivations | Physics Chapter 5 By Akshay Sir',
    title: 'Work, Energy and Power — One Shot',
    instructor: 'Akshay Tyagi Sir',
    durationSec: 9910,
    ncertChapterNumber: 5,
    preferredChapter: 'Work, Energy and Power',
    orderHint: 7,
  },
  {
    videoId: 'nwV_ADaD1Dk',
    subjectId: 'physics',
    playlistId: YOUTUBE_PLAYLIST_IDS.physics,
    rawTitle: 'Rotational Motion Physics Class 11 One Shot 🔥 | NCERT + PYQs + Derivations | Physics Chapter 6',
    title: 'System of Particles and Rotational Motion — One Shot',
    instructor: 'Akshay Tyagi Sir',
    durationSec: 11410,
    ncertChapterNumber: 6,
    preferredChapter: 'System of Particles and Rotational Motion',
    orderHint: 8,
  },
  {
    videoId: '-jJgjcF3TVI',
    subjectId: 'physics',
    playlistId: YOUTUBE_PLAYLIST_IDS.physics,
    rawTitle: 'Gravitation Class 11 One Shot 🔥 | NCERT + PYQs + Derivations | Physics Chapter 7',
    title: 'Gravitation — One Shot',
    instructor: 'Akshay Tyagi Sir',
    durationSec: 9901,
    ncertChapterNumber: 7,
    preferredChapter: 'Gravitation',
    orderHint: 9,
  },
  {
    videoId: 'ZwD4CoXKEUk',
    subjectId: 'physics',
    playlistId: YOUTUBE_PLAYLIST_IDS.physics,
    rawTitle: 'Mechanical Properties of Solids Class 11 One Shot 🔥 | NCERT + PYQs + Derivations | Physics Chapter 8',
    title: 'Mechanical Properties of Solids — One Shot',
    instructor: 'Akshay Tyagi Sir',
    durationSec: 5393,
    ncertChapterNumber: 8,
    preferredChapter: 'Mechanical Properties of Solids',
    orderHint: 10,
  },
  {
    videoId: '6aS6LcLU8hM',
    subjectId: 'physics',
    playlistId: YOUTUBE_PLAYLIST_IDS.physics,
    rawTitle: 'Mechanical Properties of Fluids Class11 🔥  | NCERT + PYQs + Derivations | Physics Chapter 9',
    title: 'Mechanical Properties of Fluids — One Shot',
    instructor: 'Akshay Tyagi Sir',
    durationSec: 9713,
    ncertChapterNumber: 9,
    preferredChapter: 'Mechanical Properties of Fluids',
    orderHint: 11,
  },
  {
    videoId: '43KARHMMW_w',
    subjectId: 'physics',
    playlistId: YOUTUBE_PLAYLIST_IDS.physics,
    rawTitle: 'Thermal Properties Of Matter Class 11 One Shot 🔥 | NCERT + PYQs + Derivations | Physics Chapter 10',
    title: 'Thermal Properties of Matter — One Shot',
    instructor: 'Akshay Tyagi Sir',
    durationSec: 9478,
    ncertChapterNumber: 10,
    preferredChapter: 'Thermal Properties of Matter',
    orderHint: 12,
  },
  {
    videoId: 'IECrvO3wjP0',
    subjectId: 'physics',
    playlistId: YOUTUBE_PLAYLIST_IDS.physics,
    rawTitle: 'Thermodynamics Physics Class 11 One Shot 🔥 | NCERT + PYQs + Derivations | Physics Chapter 11',
    title: 'Thermodynamics — One Shot',
    instructor: 'Akshay Tyagi Sir',
    durationSec: 10268,
    ncertChapterNumber: 11,
    preferredChapter: 'Thermodynamics',
    orderHint: 13,
  },
  {
    videoId: 'k4FvOpHU0jo',
    subjectId: 'physics',
    playlistId: YOUTUBE_PLAYLIST_IDS.physics,
    rawTitle: 'Kinetic Theory Of Gases Class 11 Physics One Shot  🔥 | NCERT + Derivations | Physics Chapter 12',
    title: 'Kinetic Theory of Gases — One Shot',
    instructor: 'Akshay Tyagi Sir',
    durationSec: 6610,
    ncertChapterNumber: 12,
    preferredChapter: 'Kinetic Theory',
    orderHint: 14,
  },
  {
    videoId: 'n0cEcXWPFCU',
    subjectId: 'physics',
    playlistId: YOUTUBE_PLAYLIST_IDS.physics,
    rawTitle: 'Oscillations Class 11 One Shot 🔥 | NCERT + Derivations | Physics Chapter 13 | by Akshay Tyagi Sir',
    title: 'Oscillations — One Shot',
    instructor: 'Akshay Tyagi Sir',
    durationSec: 8263,
    ncertChapterNumber: 13,
    preferredChapter: 'Oscillations',
    orderHint: 15,
  },
  {
    videoId: 'p3vMfyGjfcM',
    subjectId: 'physics',
    playlistId: YOUTUBE_PLAYLIST_IDS.physics,
    rawTitle: 'Waves | Full Chapter in ONE SHOT | Chapter 14 | Class 11 Physics 🔥',
    title: 'Waves — One Shot',
    instructor: 'Akshay Tyagi Sir',
    durationSec: 8672,
    ncertChapterNumber: 14,
    preferredChapter: 'Waves',
    orderHint: 16,
  },

  // ======================== CHEMISTRY (8) ========================
  {
    videoId: 'BB43j3fu1E4',
    subjectId: 'chemistry',
    playlistId: YOUTUBE_PLAYLIST_IDS.chemistry,
    rawTitle: 'Some Basic Concepts of Chemistry Class 11 One Shot 🔥| NCERT + Equations + PYQs | Chemistry Chapter 1',
    title: 'Some Basic Concepts of Chemistry — One Shot',
    instructor: "Shourya Ma'am",
    durationSec: 6771,
    ncertChapterNumber: 1,
    preferredChapter: 'Some Basic Concepts of Chemistry',
    orderHint: 1,
  },
  {
    videoId: 'JC3IguOuekk',
    subjectId: 'chemistry',
    playlistId: YOUTUBE_PLAYLIST_IDS.chemistry,
    rawTitle: 'Structure of Atom Class 11 One Shot🔥| All Concepts + NCERT + PYQs | Chemistry Chapter 2',
    title: 'Structure of Atom — One Shot',
    instructor: "Shourya Ma'am",
    durationSec: 9563,
    ncertChapterNumber: 2,
    preferredChapter: 'Structure of Atom',
    orderHint: 2,
  },
  {
    videoId: 'oQjijI-n8y4',
    subjectId: 'chemistry',
    playlistId: YOUTUBE_PLAYLIST_IDS.chemistry,
    rawTitle: 'Periodic Classification Of Elements Class 11🔥 | All Concepts + NCERT + PYQs | Chemistry Chapter 3',
    title: 'Classification of Elements and Periodicity — One Shot',
    instructor: "Shourya Ma'am",
    durationSec: 5722,
    ncertChapterNumber: 3,
    preferredChapter: 'Classification of Elements and Periodicity in Properties',
    orderHint: 3,
  },
  {
    videoId: '5aNVgIGW7Dc',
    subjectId: 'chemistry',
    playlistId: YOUTUBE_PLAYLIST_IDS.chemistry,
    rawTitle: 'Chemical Bonding Class 11🔥| All Concepts + NCERT + PYQs | Chemistry Chapter 4',
    title: 'Chemical Bonding and Molecular Structure — One Shot',
    instructor: "Shourya Ma'am",
    durationSec: 6836,
    ncertChapterNumber: 4,
    preferredChapter: 'Chemical Bonding and Molecular Structure',
    orderHint: 4,
  },
  {
    videoId: 'MU2jURO0-EU',
    subjectId: 'chemistry',
    playlistId: YOUTUBE_PLAYLIST_IDS.chemistry,
    rawTitle: 'Chemical Equilibrium Class 11 One Shot 🔥 | All Concepts + NCERT | Chemistry Chapter 12',
    title: 'Chemical Equilibrium — One Shot',
    instructor: "Shourya Ma'am",
    durationSec: 4364,
    ncertChapterNumber: 6,
    preferredChapter: 'Equilibrium',
    orderHint: 5,
  },
  {
    videoId: 'eGjeAZO7SRg',
    subjectId: 'chemistry',
    playlistId: YOUTUBE_PLAYLIST_IDS.chemistry,
    rawTitle: 'Redox Reaction Class 11 One Shot 🔥 | All Concepts + NCERT + PYQs | Chemistry Chapter 7',
    title: 'Redox Reactions — One Shot',
    instructor: "Shourya Ma'am",
    durationSec: 7436,
    ncertChapterNumber: 7,
    preferredChapter: 'Redox Reactions',
    orderHint: 6,
  },
  {
    videoId: 'aG1PKZXVjJ0',
    subjectId: 'chemistry',
    playlistId: YOUTUBE_PLAYLIST_IDS.chemistry,
    rawTitle: 'IUPAC Nomenclature + Isomerism Class 11 One Shot 🔥| Full Chapter + Tricks | Organic Chemistry',
    title: 'IUPAC Nomenclature & Isomerism — One Shot',
    instructor: "Shourya Ma'am",
    durationSec: 6915,
    ncertChapterNumber: 8,
    preferredChapter: 'Organic Chemistry: Basic Principles and Techniques',
    orderHint: 7,
  },
  {
    videoId: 'SW98bpLnRlk',
    subjectId: 'chemistry',
    playlistId: YOUTUBE_PLAYLIST_IDS.chemistry,
    rawTitle: 'Hydrocarbons Chemistry Class 11 One Shot 🔥 | All Concepts + NCERT | Chemistry Chapter 13',
    title: 'Hydrocarbons — One Shot',
    instructor: "Shourya Ma'am",
    durationSec: 5024,
    ncertChapterNumber: 9,
    preferredChapter: 'Hydrocarbons',
    orderHint: 8,
  },

  // ======================== MATHS (13) ========================
  {
    videoId: 'F_7WUK7htRg',
    subjectId: 'maths',
    playlistId: YOUTUBE_PLAYLIST_IDS.maths,
    rawTitle: 'Sets | Full Chapter in ONE SHOT | Chapter 1 | Class 11 Maths 🔥',
    title: 'Sets — One Shot',
    instructor: 'UDAY Titans',
    durationSec: 13887,
    ncertChapterNumber: 1,
    preferredChapter: 'Sets',
    orderHint: 1,
  },
  {
    videoId: '4VXUlNRlT3c',
    subjectId: 'maths',
    playlistId: YOUTUBE_PLAYLIST_IDS.maths,
    rawTitle: 'Relation And Functions | Full Chapter in ONE SHOT | Chapter 2 | Class 11 Maths 🔥',
    title: 'Relations and Functions — One Shot',
    instructor: 'UDAY Titans',
    durationSec: 15807,
    ncertChapterNumber: 2,
    preferredChapter: 'Relations and Functions',
    orderHint: 2,
  },
  {
    videoId: 'kcSMOgFRp6w',
    subjectId: 'maths',
    playlistId: YOUTUBE_PLAYLIST_IDS.maths,
    rawTitle: 'Trigonometric Functions | Full Chapter in ONE SHOT | Chapter 3 | Class 11 Maths 🔥',
    title: 'Trigonometric Functions — One Shot',
    instructor: 'UDAY Titans',
    durationSec: 17674,
    ncertChapterNumber: 3,
    preferredChapter: 'Trigonometric Functions',
    orderHint: 3,
  },
  {
    videoId: '7tu6_GH5qAw',
    subjectId: 'maths',
    playlistId: YOUTUBE_PLAYLIST_IDS.maths,
    rawTitle: 'Complex Numbers And Quadratic Equations | Full Chapter in ONE SHOT | Chapter 4 | Class 11 Maths 🔥',
    title: 'Complex Numbers and Quadratic Equations — One Shot',
    instructor: 'UDAY Titans',
    durationSec: 9640,
    ncertChapterNumber: 4,
    preferredChapter: 'Complex Numbers and Quadratic Equations',
    orderHint: 4,
  },
  {
    videoId: 'Kdcd7m0jme0',
    subjectId: 'maths',
    playlistId: YOUTUBE_PLAYLIST_IDS.maths,
    rawTitle: 'Linear Inequalities | Full Chapter in ONE SHOT | Chapter 5 | Class 11 Maths 🔥',
    title: 'Linear Inequalities — One Shot',
    instructor: 'UDAY Titans',
    durationSec: 6310,
    ncertChapterNumber: 5,
    preferredChapter: 'Linear Inequalities',
    orderHint: 5,
  },
  {
    videoId: 'Y1X_zLptX_E',
    subjectId: 'maths',
    playlistId: YOUTUBE_PLAYLIST_IDS.maths,
    rawTitle: 'Permutations And Combinations 🔥 | Full Chapter in ONE SHOT | Chapter 6 | Class 11 Maths',
    title: 'Permutations and Combinations — One Shot',
    instructor: 'UDAY Titans',
    durationSec: 16898,
    ncertChapterNumber: 6,
    preferredChapter: 'Permutations and Combinations',
    orderHint: 6,
  },
  {
    videoId: 'hxPoUsmq7Xs',
    subjectId: 'maths',
    playlistId: YOUTUBE_PLAYLIST_IDS.maths,
    rawTitle: 'Binomial Theorem | Full Chapter in ONE SHOT | Chapter 7 | Class 11 Maths 🔥',
    title: 'Binomial Theorem — One Shot',
    instructor: 'UDAY Titans',
    durationSec: 6588,
    ncertChapterNumber: 7,
    preferredChapter: 'Binomial Theorem',
    orderHint: 7,
  },
  {
    videoId: 'pVX8_vNbta4',
    subjectId: 'maths',
    playlistId: YOUTUBE_PLAYLIST_IDS.maths,
    rawTitle: 'Sequence And Series | Full Chapter in ONE SHOT | Chapter 8 | Class 11 Maths 🔥',
    title: 'Sequences and Series — One Shot',
    instructor: 'UDAY Titans',
    durationSec: 14236,
    ncertChapterNumber: 8,
    preferredChapter: 'Sequences and Series',
    orderHint: 8,
  },
  {
    videoId: 'lRrHW6hfAiA',
    subjectId: 'maths',
    playlistId: YOUTUBE_PLAYLIST_IDS.maths,
    rawTitle: 'Straight Lines | Full Chapter in ONE SHOT | Chapter 9 | Class 11 Maths 🔥',
    title: 'Straight Lines — One Shot',
    instructor: 'UDAY Titans',
    durationSec: 13174,
    ncertChapterNumber: 9,
    preferredChapter: 'Straight Lines',
    orderHint: 9,
  },
  {
    videoId: 'iTV5LP5j17s',
    subjectId: 'maths',
    playlistId: YOUTUBE_PLAYLIST_IDS.maths,
    rawTitle: 'Introduction to 3D Geometry | Full Chapter in ONE SHOT | Chapter 11 | Class 11 Maths 🔥',
    title: 'Introduction to 3D Geometry — One Shot',
    instructor: 'UDAY Titans',
    durationSec: 4403,
    ncertChapterNumber: 11,
    preferredChapter: 'Introduction to Three Dimensional Geometry',
    orderHint: 10,
  },
  {
    videoId: 'CHWhaAlo_ms',
    subjectId: 'maths',
    playlistId: YOUTUBE_PLAYLIST_IDS.maths,
    rawTitle: 'Limits and Derivatives | Full Chapter in ONE SHOT | Chapter 12 | Class 11 Maths 🔥',
    title: 'Limits and Derivatives — One Shot',
    instructor: 'UDAY Titans',
    durationSec: 13504,
    ncertChapterNumber: 12,
    preferredChapter: 'Limits and Derivatives',
    orderHint: 11,
  },
  {
    videoId: '4LxrzD-MRBk',
    subjectId: 'maths',
    playlistId: YOUTUBE_PLAYLIST_IDS.maths,
    rawTitle: 'Statistics | Full Chapter in ONE SHOT | Chapter 13 | Class 11 Maths 🔥',
    title: 'Statistics — One Shot',
    instructor: 'UDAY Titans',
    durationSec: 9602,
    ncertChapterNumber: 13,
    preferredChapter: 'Statistics',
    orderHint: 12,
  },
  {
    videoId: '5Ok1AkHBsnw',
    subjectId: 'maths',
    playlistId: YOUTUBE_PLAYLIST_IDS.maths,
    rawTitle: 'Probability | Full Chapter in ONE SHOT | Chapter 16 | Class 11 Maths 🔥',
    title: 'Probability — One Shot',
    instructor: 'UDAY Titans',
    durationSec: 10040,
    ncertChapterNumber: 14,
    preferredChapter: 'Probability',
    orderHint: 13,
  },

  // ======================== BIOLOGY (17) ========================
  {
    videoId: 'Z7sJjW0fpYo',
    subjectId: 'biology',
    playlistId: YOUTUBE_PLAYLIST_IDS.biology,
    rawTitle: 'The Living World Biology class 11 One Shot 🔥| NCERT + Diagrams + PYQs | Chapter 1',
    title: 'The Living World — One Shot',
    instructor: "Aarushi Ma'am",
    durationSec: 5094,
    ncertChapterNumber: 1,
    preferredChapter: 'The Living World',
    orderHint: 1,
  },
  {
    videoId: '8otprppDQr8',
    subjectId: 'biology',
    playlistId: YOUTUBE_PLAYLIST_IDS.biology,
    rawTitle: 'Biological Classification Class 11 One Shot 🔥| NCERT + Diagrams + PYQs | Chapter 2',
    title: 'Biological Classification — One Shot',
    instructor: "Aarushi Ma'am",
    durationSec: 8425,
    ncertChapterNumber: 2,
    preferredChapter: 'Biological Classification',
    orderHint: 2,
  },
  {
    videoId: 'Pz7w4oGjYew',
    subjectId: 'biology',
    playlistId: YOUTUBE_PLAYLIST_IDS.biology,
    rawTitle: "Plant kingdom Class 11 One Shot 🔥 | NCERT + Diagrams + PYQs | Chapter 3 by Supriya Ma'am",
    title: 'Plant Kingdom — One Shot',
    instructor: "Supriya Ma'am",
    durationSec: 6954,
    ncertChapterNumber: 3,
    preferredChapter: 'Plant Kingdom',
    orderHint: 3,
  },
  {
    videoId: 'O8l0COAQzCY',
    subjectId: 'biology',
    playlistId: YOUTUBE_PLAYLIST_IDS.biology,
    rawTitle: "Animal Kingdom Class 11 One Shot 🔥 | NCERT + Diagrams + PYQs | Biology Chapter 4 by Aarushi Ma'am",
    title: 'Animal Kingdom — One Shot',
    instructor: "Aarushi Ma'am",
    durationSec: 7378,
    ncertChapterNumber: 4,
    preferredChapter: 'Animal Kingdom',
    orderHint: 4,
  },
  {
    videoId: 'gJ3vY0oHCvE',
    subjectId: 'biology',
    playlistId: YOUTUBE_PLAYLIST_IDS.biology,
    rawTitle: 'Morphology Of Flowering Plants Class 11 One Shot 🔥| NCERT + Diagrams + PYQs | Chapter 5',
    title: 'Morphology of Flowering Plants — One Shot',
    instructor: "Aarushi Ma'am",
    durationSec: 7036,
    ncertChapterNumber: 5,
    preferredChapter: 'Morphology of Flowering Plants',
    orderHint: 5,
  },
  {
    videoId: 'JFuglrco0Y4',
    subjectId: 'biology',
    playlistId: YOUTUBE_PLAYLIST_IDS.biology,
    rawTitle: 'Anatomy Of Flowering Plants Class 11 One Shot 🔥| NCERT + Diagrams + PYQs | Chapter 6',
    title: 'Anatomy of Flowering Plants — One Shot',
    instructor: "Aarushi Ma'am",
    durationSec: 4866,
    ncertChapterNumber: 6,
    preferredChapter: 'Anatomy of Flowering Plants',
    orderHint: 6,
  },
  {
    videoId: 'oTUBhbGD0z0',
    subjectId: 'biology',
    playlistId: YOUTUBE_PLAYLIST_IDS.biology,
    rawTitle: 'Structural Organisation In Animals Class 11 One Shot 🔥 | NCERT + Diagrams | Biology Chapter 7',
    title: 'Structural Organisation in Animals — One Shot',
    instructor: "Aarushi Ma'am",
    durationSec: 3226,
    ncertChapterNumber: 7,
    preferredChapter: 'Structural Organisation in Animals',
    orderHint: 7,
  },
  {
    videoId: 'hTBA-p0qctQ',
    subjectId: 'biology',
    playlistId: YOUTUBE_PLAYLIST_IDS.biology,
    rawTitle: 'Cell The Unit of Life Class 11 One Shot🔥| NCERT + Diagrams + PYQs | Chapter 8',
    title: 'Cell: The Unit of Life — One Shot',
    instructor: "Aarushi Ma'am",
    durationSec: 7990,
    ncertChapterNumber: 8,
    preferredChapter: 'Cell: The Unit of Life',
    orderHint: 8,
  },
  {
    videoId: 'mLwtDG_hU0A',
    subjectId: 'biology',
    playlistId: YOUTUBE_PLAYLIST_IDS.biology,
    rawTitle: 'Biomolecules Class 11 Biology One Shot 🔥 | NCERT + Diagrams | Biology Chapter 9',
    title: 'Biomolecules — One Shot',
    instructor: "Aarushi Ma'am",
    durationSec: 7762,
    ncertChapterNumber: 9,
    preferredChapter: 'Biomolecules',
    orderHint: 9,
  },
  {
    videoId: 'R_x36D8LCr0',
    subjectId: 'biology',
    playlistId: YOUTUBE_PLAYLIST_IDS.biology,
    rawTitle: 'Cell Cycle And Cell Division Class 11 One Shot 🔥| NCERT + Diagrams + PYQs | Chapter 10',
    title: 'Cell Cycle and Cell Division — One Shot',
    instructor: "Aarushi Ma'am",
    durationSec: 5332,
    ncertChapterNumber: 10,
    preferredChapter: 'Cell Cycle and Cell Division',
    orderHint: 10,
  },
  {
    videoId: '0X5ItiVXbGc',
    subjectId: 'biology',
    playlistId: YOUTUBE_PLAYLIST_IDS.biology,
    rawTitle: 'Photosynthesis in Higher Plants Class 11 One Shot 🔥| NCERT + Diagrams + PYQs | Chapter 11',
    title: 'Photosynthesis in Higher Plants — One Shot',
    instructor: "Aarushi Ma'am",
    durationSec: 11522,
    ncertChapterNumber: 11,
    preferredChapter: 'Photosynthesis in Higher Plants',
    orderHint: 11,
  },
  {
    videoId: 'ySzgxdKTRZQ',
    subjectId: 'biology',
    playlistId: YOUTUBE_PLAYLIST_IDS.biology,
    rawTitle: 'Breathing And Exchange Of Gases Class 11 One Shot 🔥 | NCERT + Diagrams | Biology Chapter 17',
    title: 'Breathing and Exchange of Gases — One Shot',
    instructor: "Aarushi Ma'am",
    durationSec: 5258,
    ncertChapterNumber: 14,
    preferredChapter: 'Breathing and Exchange of Gases',
    orderHint: 12,
  },
  {
    videoId: '0k8r7r1zEZ0',
    subjectId: 'biology',
    playlistId: YOUTUBE_PLAYLIST_IDS.biology,
    rawTitle: 'Body Fluids and Circulation Class 11 One Shot 🔥 | NCERT + Diagrams | Biology Chapter 18',
    title: 'Body Fluids and Circulation — One Shot',
    instructor: "Aarushi Ma'am",
    durationSec: 6993,
    ncertChapterNumber: 15,
    preferredChapter: 'Body Fluids and Circulation',
    orderHint: 13,
  },
  {
    videoId: 'M7C0sRGBrJA',
    subjectId: 'biology',
    playlistId: YOUTUBE_PLAYLIST_IDS.biology,
    rawTitle: 'Excretory Products and their Elimination Class 11 One Shot 🔥 | NCERT + Diagrams | Biology Chapter 16',
    title: 'Excretory Products and their Elimination — One Shot',
    instructor: "Aarushi Ma'am",
    durationSec: 5002,
    ncertChapterNumber: 16,
    preferredChapter: 'Excretory Products and their Elimination',
    orderHint: 14,
  },
  {
    videoId: 'vNnZYN_WYqE',
    subjectId: 'biology',
    playlistId: YOUTUBE_PLAYLIST_IDS.biology,
    rawTitle: 'Locomotion And Movement Class 11 One Shot 🔥 | NCERT + Diagrams | Biology Chapter 17',
    title: 'Locomotion and Movement — One Shot',
    instructor: "Aarushi Ma'am",
    durationSec: 6827,
    ncertChapterNumber: 17,
    preferredChapter: 'Locomotion and Movement',
    orderHint: 15,
  },
  {
    videoId: 'Wvok_046cOc',
    subjectId: 'biology',
    playlistId: YOUTUBE_PLAYLIST_IDS.biology,
    rawTitle: "Neural Control And Coordination Class 11 One Shot 🔥 | NCERT + Diagrams | By Aarushi Ma'am",
    title: 'Neural Control and Coordination — One Shot',
    instructor: "Aarushi Ma'am",
    durationSec: 4213,
    ncertChapterNumber: 18,
    preferredChapter: 'Neural Control and Coordination',
    orderHint: 16,
  },
  {
    videoId: 'WWrLBQ8O3Ec',
    subjectId: 'biology',
    playlistId: YOUTUBE_PLAYLIST_IDS.biology,
    rawTitle: "Chemical Coordination And Integration Class 11 One Shot 🔥 | NCERT + Diagrams | By Aarushi Ma'am",
    title: 'Chemical Coordination and Integration — One Shot',
    instructor: "Aarushi Ma'am",
    durationSec: 4096,
    ncertChapterNumber: 19,
    preferredChapter: 'Chemical Coordination and Integration',
    orderHint: 17,
  },
]

/** Deterministic video ID prefix for imported YouTube lectures. */
export function youtubeLectureId(videoId: string): string {
  return `yt-${videoId}`
}

/**
 * Pure auto-classifier: maps a lecture title/rawTitle to its official
 * rationalized NCERT CBSE Class 11 chapter inside the subject.
 */
export function matchChapterRule(
  subjectId: SubjectId,
  title: string,
  rawTitle = '',
): ChapterMatchRule | null {
  const haystack = `${title} ${rawTitle}`.toLowerCase()
  let bestRule: ChapterMatchRule | null = null
  let bestScore = 0

  for (const rule of CHAPTER_RULES) {
    if (rule.subjectId !== subjectId) continue
    let score = 0
    for (const kw of rule.keywords) {
      if (haystack.includes(kw.toLowerCase())) {
        score = Math.max(score, kw.length)
      }
    }
    if (score > bestScore) {
      bestScore = score
      bestRule = rule
    }
  }
  return bestRule
}

/**
 * Pure, idempotent catalog builder:
 * 1. Replaces Physics, Chemistry, Maths, and Biology chapters with the exact
 *    official rationalized NCERT CBSE Class 11 syllabus (preserving any other
 *    subjects' chapter lists).
 * 2. Removes ALL non-YouTube (mock/placeholder) lectures from every chapter.
 * 3. Places every real YouTube lecture into its exact NCERT chapter, sorted
 *    cleanly, and recomputes `topicCount` and `durationMin`.
 */
export function buildNcertYouTubeOnlyCatalog(
  existingChapters: readonly Chapter[],
  existingVideos: readonly Video[],
  playlistVideos: readonly YouTubePlaylistVideo[] = YOUTUBE_PLAYLIST_VIDEOS,
): {
  chapters: Chapter[]
  videos: Video[]
  removedNonYouTubeCount: number
} {
  const ncertSubjects = new Set(Object.keys(NCERT_CBSE_CLASS11_CHAPTERS))
  const nextChapters: Chapter[] = []

  // Emit official NCERT CBSE Class 11 chapters in exact syllabus order.
  for (const key of ['physics', 'chemistry', 'maths', 'biology'] as const) {
    for (const spec of NCERT_CBSE_CLASS11_CHAPTERS[key]) {
      nextChapters.push({
        id: spec.id,
        subjectId: spec.subjectId,
        number: spec.number,
        title: spec.title,
        topicCount: 0,
        durationMin: 0,
      })
    }
  }

  // Keep non-science subjects (e.g. CS, English) intact in their existing order.
  for (const ch of existingChapters) {
    if (!ncertSubjects.has(ch.subjectId)) {
      nextChapters.push({ ...ch, topicCount: 0, durationMin: 0 })
    }
  }

  // Count removed non-YouTube lectures for reporting/tests.
  const removedNonYouTubeCount = existingVideos.filter((v) => !v.youtubeId).length

  // Collect all unique YouTube lectures (playlist seed + any user-added YT videos).
  const byChapter = new Map<string, Video[]>()
  const seenYtIds = new Set<string>()
  const chapterIdSet = new Set(nextChapters.map((c) => c.id))

  const pushVideo = (video: Video) => {
    if (!video.youtubeId || seenYtIds.has(video.youtubeId)) return
    if (!chapterIdSet.has(video.chapterId)) return
    seenYtIds.add(video.youtubeId)
    const list = byChapter.get(video.chapterId) ?? []
    list.push(video)
    byChapter.set(video.chapterId, list)
  }

  // Seed canonical 54 Class 11 YouTube lectures first in orderHint order.
  const sortedSeed = [...playlistVideos].sort((a, b) => a.orderHint - b.orderHint)
  for (const pv of sortedSeed) {
    const rule = matchChapterRule(pv.subjectId, pv.title, pv.rawTitle)
    const targetChapterId =
      rule?.chapterId ??
      NCERT_CBSE_CLASS11_CHAPTERS[pv.subjectId as keyof typeof NCERT_CBSE_CLASS11_CHAPTERS]?.[
        pv.ncertChapterNumber - 1
      ]?.id
    if (!targetChapterId) continue
    pushVideo({
      id: youtubeLectureId(pv.videoId),
      chapterId: targetChapterId,
      subjectId: pv.subjectId,
      number: 1,
      title: pv.title,
      instructor: pv.instructor,
      durationSec: pv.durationSec,
      youtubeId: pv.videoId,
    })
  }

  // Preserve any additional user-supplied YouTube videos (if any ever exist).
  for (const v of existingVideos) {
    if (!v.youtubeId || seenYtIds.has(v.youtubeId)) continue
    const rule = matchChapterRule(v.subjectId, v.title)
    const targetChapterId = rule?.chapterId ?? v.chapterId
    pushVideo({
      ...v,
      chapterId: targetChapterId,
    })
  }

  // Rebuild flat videos array in chapter order and recalculate chapter stats.
  const nextVideos: Video[] = []
  for (const ch of nextChapters) {
    const list = byChapter.get(ch.id) ?? []
    list.forEach((v, idx) => {
      v.number = idx + 1
      nextVideos.push(v)
    })
    ch.topicCount = list.length
    ch.durationMin =
      list.length > 0 ? Math.round(list.reduce((sum, v) => sum + v.durationSec, 0) / 60) : 0
  }

  return {
    chapters: nextChapters,
    videos: nextVideos,
    removedNonYouTubeCount,
  }
}

/**
 * Pure deterministic signature over the NCERT chapter list and YouTube video
 * catalog. Stored in SQLite `meta.catalog_sync_signature` so any future repo
 * update (new lecture, edited title, new chapter) automatically syncs into
 * existing browsers while preserving 100% of user progress, notes, and XP.
 */
export function getCatalogSyncSignature(
  chaptersMap: typeof NCERT_CBSE_CLASS11_CHAPTERS = NCERT_CBSE_CLASS11_CHAPTERS,
  playlistVideos: readonly YouTubePlaylistVideo[] = YOUTUBE_PLAYLIST_VIDEOS,
): string {
  const payload = JSON.stringify({
    c: Object.entries(chaptersMap).map(([k, list]) => [
      k,
      list.map((ch) => [ch.id, ch.number, ch.title]),
    ]),
    v: playlistVideos.map((pv) => [
      pv.videoId,
      pv.subjectId,
      pv.ncertChapterNumber,
      pv.title,
      pv.instructor,
      pv.durationSec,
      pv.orderHint,
    ]),
  })
  // FNV-1a 32-bit hash — tiny, zero dependencies, stable across Node & browsers.
  let hash = 0x811c9dc5
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return `ncert-yt-${(hash >>> 0).toString(16).padStart(8, '0')}-${playlistVideos.length}`
}

/** Backwards-compatible alias kept for any caller still importing the previous name. */
export const mergeYouTubePlaylistsIntoCatalog = buildNcertYouTubeOnlyCatalog
