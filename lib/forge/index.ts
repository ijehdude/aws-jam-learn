/**
 * Forge Mode scoring (PRD §F5). Pure: no I/O, no clock, no database.
 *
 * The rules the learner needs to hold in their head are deliberately few:
 * every task is worth its face value, hints discount that value, and finishing
 * inside the clock adds a bonus proportional to the time you did not use.
 */
import type { Challenge, ChallengeTask } from '@/lib/content/schema';

/**
 * PRD-AMBIGUITY: §F5 gives the hint ladder as "−10% / −25% / −100%" without
 * saying whether the penalties stack. We read them as replacing rather than
 * accumulating — buying the second hint costs 25% of the task, not 35% — which
 * is the simpler rule to explain on screen and the kinder one to a learner who
 * is genuinely stuck. Level 3 is the full solution: it scores nothing but
 * still shows the reasoning, because a blank screen teaches nothing.
 */
export const HINT_MULTIPLIER = [1, 0.9, 0.75, 0] as const;
export const MAX_HINT_LEVEL = HINT_MULTIPLIER.length - 1;
export type HintLevel = 0 | 1 | 2 | 3;

/** The most a fast run can add, as a fraction of the points actually earned. */
export const TIME_BONUS_CEILING = 0.15;

/** Percent thresholds for the three medals shown on the results screen. */
export const MEDAL_THRESHOLDS = { gold: 90, silver: 75, bronze: 60 } as const;
export type Medal = 'gold' | 'silver' | 'bronze' | 'none';

export function isHintLevel(value: number): value is HintLevel {
  return Number.isInteger(value) && value >= 0 && value <= MAX_HINT_LEVEL;
}

/**
 * The next rung available on a task, given how many hints it actually has
 * authored. Tasks carry zero, one or two hints; the reveal is always the top
 * rung, so a task with a single hint offers hint 1 and then the reveal, and a
 * task with none offers only the reveal. Returns null when the ladder is spent.
 */
export function nextRung(hintLevel: HintLevel, hintCount: number): HintLevel | null {
  if (hintLevel >= MAX_HINT_LEVEL) return null;
  if (hintLevel < Math.min(hintCount, MAX_HINT_LEVEL - 1)) return (hintLevel + 1) as HintLevel;
  return MAX_HINT_LEVEL as HintLevel;
}

/** What a task is worth once hints are accounted for. Always a whole number. */
export function scoreTask(points: number, correct: boolean, hintLevel: HintLevel): number {
  if (!correct) return 0;
  return Math.round(points * HINT_MULTIPLIER[hintLevel]!);
}

/**
 * Time bonus. Zero if nothing was earned, if the clock ran out, or if the run
 * is unfinished — you cannot bank speed on a challenge you did not complete.
 */
export function timeBonus(earned: number, elapsedSeconds: number, limitSeconds: number): number {
  if (earned <= 0 || limitSeconds <= 0) return 0;
  const remaining = limitSeconds - Math.max(0, elapsedSeconds);
  if (remaining <= 0) return 0;
  return Math.round(earned * TIME_BONUS_CEILING * (remaining / limitSeconds));
}

export function medalFor(percent: number): Medal {
  if (percent >= MEDAL_THRESHOLDS.gold) return 'gold';
  if (percent >= MEDAL_THRESHOLDS.silver) return 'silver';
  if (percent >= MEDAL_THRESHOLDS.bronze) return 'bronze';
  return 'none';
}

export interface TaskOutcome {
  taskId: string;
  correct: boolean;
  points: number;
  hintLevel: HintLevel;
}

export interface RunScore {
  earned: number;
  bonus: number;
  total: number;
  max: number;
  percent: number;
  correctCount: number;
  hintsUsed: number;
  medal: Medal;
}

/**
 * The whole run in one number, plus the parts it was built from — the results
 * screen shows the arithmetic rather than announcing a score from nowhere.
 */
export function scoreRun(
  outcomes: TaskOutcome[],
  elapsedSeconds: number,
  limitSeconds: number,
): RunScore {
  const max = outcomes.reduce((sum, o) => sum + o.points, 0);
  const earned = outcomes.reduce((sum, o) => sum + scoreTask(o.points, o.correct, o.hintLevel), 0);
  const bonus = timeBonus(earned, elapsedSeconds, limitSeconds);
  const total = earned + bonus;
  // The bonus can push a flawless fast run past 100%; cap the reported
  // percentage so the medal ladder stays legible.
  const percent = max === 0 ? 0 : Math.min(100, Math.round((total / max) * 100));
  return {
    earned,
    bonus,
    total,
    max,
    percent,
    correctCount: outcomes.filter((o) => o.correct).length,
    hintsUsed: outcomes.reduce((sum, o) => sum + o.hintLevel, 0),
    medal: medalFor(percent),
  };
}

/* ─────────────────────────── grading a task ──────────────────────── */

export class UnknownTaskError extends Error {
  constructor(taskId: string) {
    super(`Challenge has no task "${taskId}".`);
    this.name = 'UnknownTaskError';
  }
}

export interface TaskVerdict {
  correct: boolean;
  /** The option the learner picked, so the debrief can quote it back. */
  chosen: { id: string; text: string; why: string; constraintFlip?: string };
  /** The option that was right, always disclosed once the task is answered. */
  answer: { id: string; text: string; why: string };
  debrief: string;
}

export function findTask(challenge: Challenge, taskId: string): ChallengeTask {
  const task = challenge.tasks.find((t) => t.id === taskId);
  if (!task) throw new UnknownTaskError(taskId);
  return task;
}

export function gradeTask(challenge: Challenge, taskId: string, choiceId: string): TaskVerdict {
  const task = findTask(challenge, taskId);
  const chosen = task.options.find((o) => o.id === choiceId);
  const answer = task.options.find((o) => o.correct);
  if (!chosen) throw new UnknownTaskError(`${taskId}:${choiceId}`);
  if (!answer) throw new UnknownTaskError(`${taskId}:no-correct-option`);
  return {
    correct: chosen.correct,
    chosen: {
      id: chosen.id,
      text: chosen.text,
      why: chosen.why,
      ...(chosen.constraint_flip ? { constraintFlip: chosen.constraint_flip } : {}),
    },
    answer: { id: answer.id, text: answer.text, why: answer.why },
    debrief: task.debrief,
  };
}

/**
 * Reveals hints one at a time. The client never holds unbought hint text —
 * this runs on the server and returns only the level asked for (§F5, §12).
 */
export function hintAt(challenge: Challenge, taskId: string, level: number): string | null {
  const task = findTask(challenge, taskId);
  if (level < 1 || level > task.hints.length) return null;
  return task.hints[level - 1]!.text;
}

/* ──────────────────────── the debrief diff ───────────────────────── */

export interface DecisionRow {
  label: string;
  /** What the reference architecture does. */
  reference: string;
  /** What this learner chose, or null where they never reached the task. */
  yours: string | null;
  matched: boolean;
}

/**
 * Side-by-side decision diff (§F5). Pairing is positional: the reference
 * decisions are authored in task order, one per task, and the lint enforces
 * that. A task the learner never answered shows as an unmade decision rather
 * than as a wrong one.
 */
export function decisionDiff(
  challenge: Challenge,
  answers: { taskId: string; choiceId: string }[],
): DecisionRow[] {
  const byTask = new Map(answers.map((a) => [a.taskId, a.choiceId]));
  return challenge.reference.decisions.map((decision, index) => {
    const task = challenge.tasks[index];
    const choiceId = task ? byTask.get(task.id) : undefined;
    const chosen = task?.options.find((o) => o.id === choiceId);
    return {
      label: decision.label,
      reference: decision.choice,
      yours: chosen ? chosen.text : null,
      matched: chosen?.correct === true,
    };
  });
}

/** Seconds left on the clock, floored at zero. */
export function remainingSeconds(limitSeconds: number, elapsedSeconds: number): number {
  return Math.max(0, limitSeconds - Math.max(0, elapsedSeconds));
}

export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safe / 60);
  return `${minutes}:${String(safe % 60).padStart(2, '0')}`;
}
