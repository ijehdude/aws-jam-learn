/**
 * Canvas contract (PRD §F4): every canvas is a pure function of state —
 * `validate(state, targetSpec) → { passed, violations[] }`.
 */

export interface Violation {
  /** Stable code so a step can key off a specific failure. */
  code: string;
  /** Human-worded advice. Never a rule name; always what to do about it. */
  message: string;
  /** Ids of the elements to highlight in the canvas, if any. */
  subjects?: string[];
  severity: 'error' | 'warning';
}

export interface ValidationResult {
  passed: boolean;
  violations: Violation[];
}

export type CanvasId = 'vpc-designer' | 'tier-builder' | 'event-pipeline';
