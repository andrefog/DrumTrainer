/** Shared JSON score contract (Phase 1–3). */

export type PieceId =
  | "kick"
  | "snare"
  | "hihat_closed"
  | "hihat_open"
  | "hihat_pedal"
  | "tom_high"
  | "ride"
  | "tom_mid"
  | "crash"
  | "tom_floor";

export type SectionKind = "groove" | "chorus" | "fill" | "other";

export type Section = {
  id: string;
  name: string;
  startBar: number;
  barCount: number;
  kind: SectionKind;
};

export type Hand = "R" | "L";

/** Chart dynamics shared by imported notes, the player score, and judgment. Default is `"normal"`. */
export type NoteDynamic = "normal" | "ghost" | "accent";

export type Note = {
  bar: number;
  t: number;
  piece: PieceId;
  vel?: number;
  /** Ghost / accent marking. Omitted or `"normal"` keeps today's playback. */
  dynamic?: NoteDynamic;
  /** Canonical sticking hand ('R' | 'L'). Never set on foot pieces (kick, hihat_pedal). */
  hand?: Hand;
  /** Optional grace-note hand for flams (e.g. 'L' grace into 'R' primary stroke). */
  graceHand?: Hand;
  /** Distinguishes authored pedagogical sticking from heuristic "Mãos Auto" suggestions. */
  stickingOrigin?: "explicit" | "auto";
};

/** One decoded package stem. Multitrack songs keep every file here. */
export type ScoreStemLayer = {
  name: string;
  bus: StemId;
  url: string;
};

/** Per-stem URLs or object URLs (+ drumless mix as backing). */
export type ScoreAudio = {
  drums: string | null;
  backing: string | null;
  bass?: string | null;
  other?: string | null;
  vocals?: string | null;
  /** Every playable stem when a package has two or more audio files. */
  layers?: ScoreStemLayer[];
};

export type StemId = "drums" | "bass" | "other" | "vocals";

export type Score = {
  version: number;
  title: string;
  bpm: number;
  timeSignature: [number, number];
  audio: ScoreAudio;
  sections: Section[];
  notes: Note[];
};

export type Judgment = "perfect" | "good" | "poor" | "miss";

export type RuntimeNote = {
  id: number;
  /** Unique virtual instance identifier for unrolled loop notes (`"${sourceIdx}_cycle_${cycle}"`). */
  instanceId?: string;
  /** 0-based loop cycle index when spawned inside an unrolled section loop. */
  cycle?: number;
  piece: PieceId;
  absBar: number;
  t: number;
  beat: number;
  vel: number;
  dynamic?: NoteDynamic;
  /** Raw input velocity recorded on a successful match, for later dynamics feedback. */
  hitVelocity?: number;
  hand?: Hand;
  graceHand?: Hand;
  autoHand?: Hand;
  hit: boolean;
  missed: boolean;
  /** Passed the window while the piece was off. Not a hit and not a miss. */
  ignored?: boolean;
  judgment: Judgment | null;
  _guided?: boolean;
};

export type Floater = {
  text: string;
  color: string;
  x: number;
  y: number;
  life: number;
  piece: PieceId;
};

export type VisualMode = "rockband" | "melodics" | "staff";

export type PieceHitStats = {
  hits: number;
  total: number;
  perfects: number;
};

export type AchievementLevel = 1 | 2 | 3 | 4;

export type UnlockedAchievement = {
  unlockedAt: string;
  level: AchievementLevel;
};

export type ProfileStats = {
  /** Real active play/training time in seconds (excludes menu idle and pauses). */
  totalPlayTimeSec: number;
  totalNotesHit: number;
  totalNotesPlayed: number;
  hitCounts: {
    perfect: number;
    good: number;
    poor: number;
    miss: number;
  };
  /** Accumulated extra / wrong-pad strikes tracked separately from missed notes (optional for backwards compatibility). */
  extraHitsCount?: number;
  totalSessions: number;
  fullCombosCount: number;
  platinasCount: number;
  maxComboEver: number;
  streakDays: number;
  maxStreakDays: number;
  /** ISO calendar date (YYYY-MM-DD) of the most recent active practice day, or empty string. */
  lastPracticeDate: string;
  pieceStats: Record<PieceId, PieceHitStats>;
  uniqueSongsPlayed: string[];
  uniqueSongsCompleted90: string[];
  lessonsCompletedCount: number;
  drillsCompletedCount: number;
  avgJitterMs: number;
  avgTimingOffsetMs: number;
  /** Accumulated session samples for weighted running averages of jitter and timing offset. */
  timingSamplesCount: number;
  /** Longest consecutive streak of Perfect hits ever recorded. */
  maxPerfectStreakEver: number;
  uniqueSongsCompleted70: string[];
  uniqueSongsCompleted80: string[];
  uniqueSongsCompleted100: string[];
  /** Distinct songs practiced at < 80% speed (pre-requisite for "Do Lento ao Real"). */
  slowPracticedSongs: string[];
  /** Distinct songs practiced < 80% and later closed at 100% speed with >= 85% accuracy. */
  slowToRealSongs: string[];
  /** Distinct songs completed with >= 85% in pure sheet mode ("staff"). */
  staffOnlyCompletedSongs: string[];
  /** Distinct songs completed with >= 85% on El Estepario Siberiano difficulty. */
  esteparioCompletedSongs: string[];
  /** Distinct songs where the mascot reached Rock mood. */
  rockModeSongs: string[];
  /** Largest note count in a single completed song with >= 90% accuracy. */
  marathonNotesBest: number;
  /** Count of songs finished with jitter <= 22ms and "no tempo" timing tendency. */
  swissClockCount: number;
  /** Count of sessions finished at or after 22:00 local time. */
  lateNightCount: number;
  /** Count of fill/virada drills completed. */
  fillDrillsCompletedCount: number;
  /** Drill category IDs whose full set of exercises has been completed. */
  completedDrillCategories: string[];
  /** Count of songs finished with exactly 1 miss and >= 98% accuracy. */
  heartbreakCount: number;
  /** Count of full songs completed with < 40% accuracy. */
  neverGiveUpCount: number;
  /** Count of times the player beat their own previous record on a song. */
  recordBeatsCount: number;
  /** Per-day activity counter (YYYY-MM-DD -> sessions count) for the 30/90-day activity calendar. */
  dailyActivity: Record<string, number>;
};
