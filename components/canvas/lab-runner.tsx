'use client';

import { useMemo, useState } from 'react';
import { ArrowRight, CircleCheck, CircleX, Download, Lightbulb } from 'lucide-react';
import type { Lab, LabStep } from '@/lib/content/schema';
import {
  emptyVpcDesign,
  vpcTargetSchema,
  type VpcDesignState,
  type VpcTarget,
} from '@/lib/canvas/vpc-designer';
import { tierTargetSchema } from '@/lib/canvas/tier-builder';
import { pipelineTargetSchema } from '@/lib/canvas/event-pipeline';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Snippet } from '@/components/mdx/snippet';
import { cn } from '@/lib/utils';
import { EventPipeline } from './event-pipeline';
import { TierBuilder } from './tier-builder';
import { VpcDesigner } from './vpc-designer';

/**
 * Drives a lab's step machine (PRD §F4). Steps advance only when their own
 * completion condition is met: a choice needs the right option, a build needs
 * the validator to pass with no errors.
 */
export function LabRunner({ lab }: { lab: Lab }) {
  const [index, setIndex] = useState(0);
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const step = lab.steps[index];

  function complete(id: string) {
    setCompleted((current) => new Set(current).add(id));
  }

  if (!step) return null;
  const isLast = index === lab.steps.length - 1;
  const canAdvance = completed.has(step.id) || step.kind === 'instruction' || step.kind === 'takeaway';

  return (
    <div className="space-y-6">
      <ol className="flex flex-wrap gap-1.5" aria-label="Lab steps">
        {lab.steps.map((s, i) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => setIndex(i)}
              aria-current={i === index ? 'step' : undefined}
              className={cn(
                'flex h-9 w-9 items-center justify-center rounded-[6px] text-xs transition-colors duration-150 sm:h-8 sm:w-8',
                i === index && 'bg-[var(--accent)] text-[var(--accent-contrast)]',
                i !== index && completed.has(s.id) && 'bg-[var(--correct-soft)] text-[var(--correct)]',
                i !== index && !completed.has(s.id) && 'border border-[var(--border)] text-[var(--text-subtle)] hover:bg-[var(--surface-2)]',
              )}
            >
              <span className="sr-only">{s.title}</span>
              <span aria-hidden>{i + 1}</span>
            </button>
          </li>
        ))}
      </ol>

      <section className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-0)] p-4 sm:p-6">
        <header className="mb-4 flex flex-wrap items-center gap-2">
          <Badge tone="accent">{step.kind}</Badge>
          <h2 className="text-lg font-semibold tracking-tight">{step.title}</h2>
        </header>

        <p className="mb-6 max-w-[68ch] text-sm leading-relaxed text-[var(--text-muted)]">{step.body}</p>

        <StepBody step={step} onComplete={() => complete(step.id)} />
      </section>

      <div className="flex justify-end">
        {!isLast ? (
          <Button onClick={() => setIndex((i) => i + 1)} disabled={!canAdvance}>
            {canAdvance ? 'Next step' : 'Finish this step first'}
            <ArrowRight size={14} aria-hidden />
          </Button>
        ) : (
          <p className="text-sm text-[var(--text-muted)]">
            Lab complete — the template above runs in any account you own.
          </p>
        )}
      </div>
    </div>
  );
}

function StepBody({ step, onComplete }: { step: LabStep; onComplete: () => void }) {
  switch (step.kind) {
    case 'instruction':
      return (
        <div className="flex gap-2.5 rounded-[8px] border border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-3">
          <Lightbulb size={15} className="mt-0.5 shrink-0 text-[var(--accent)]" aria-hidden />
          <p className="text-sm leading-relaxed">{step.expected}</p>
        </div>
      );

    case 'choice':
      return <ChoiceStep options={step.options} onCorrect={onComplete} />;

    case 'inspect':
      return (
        <div className="space-y-5">
          <Snippet lang={step.artifact.lang === 'text' ? 'bash' : step.artifact.lang} code={step.artifact.content} />
          <p className="text-sm font-medium">{step.question}</p>
          <ChoiceStep options={step.options} onCorrect={onComplete} />
        </div>
      );

    case 'build':
      return <BuildStep canvas={step.canvas} target={step.target} onPassed={onComplete} />;

    case 'takeaway':
      return (
        <div>
          <Snippet lang={step.snippet.lang} filename={step.snippet.filename} code={step.snippet.content} />
          <p className="flex items-center gap-1.5 text-xs text-[var(--text-subtle)]">
            <Download size={12} aria-hidden />
            Copy it out — CloudForge never touches a real AWS account on your behalf.
          </p>
        </div>
      );

    default:
      return null;
  }
}

interface ChoiceOption {
  id: string;
  text: string;
  correct: boolean;
  correction: string;
}

/** Wrong choices give targeted correction and let you retry (§F4). */
function ChoiceStep({ options, onCorrect }: { options: ChoiceOption[]; onCorrect: () => void }) {
  const [tried, setTried] = useState<Set<string>>(new Set());
  const [picked, setPicked] = useState<string | null>(null);
  const current = options.find((o) => o.id === picked);
  const solved = current?.correct ?? false;

  function choose(id: string) {
    if (solved) return;
    setPicked(id);
    setTried((t) => new Set(t).add(id));
    if (options.find((o) => o.id === id)?.correct) onCorrect();
  }

  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Options" className="flex flex-col gap-2">
        {options.map((option) => {
          const attempted = tried.has(option.id);
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={picked === option.id}
              disabled={solved && !option.correct}
              onClick={() => choose(option.id)}
              className={cn(
                'flex min-h-[44px] items-start gap-3 rounded-[8px] border px-3.5 py-3 text-left text-sm transition-colors duration-150 sm:px-4',
                !attempted && 'border-[var(--border)] hover:border-[var(--accent)] hover:bg-[var(--surface-1)]',
                attempted && option.correct && 'border-[var(--correct)] bg-[var(--correct-soft)]',
                attempted && !option.correct && 'border-[var(--incorrect)] bg-[var(--incorrect-soft)] opacity-70',
              )}
            >
              <span className="cf-mono mt-px shrink-0 text-xs text-[var(--text-subtle)]">{option.id})</span>
              <span className="flex-1 leading-relaxed">{option.text}</span>
              {attempted && option.correct ? (
                <CircleCheck size={15} className="mt-px shrink-0 text-[var(--correct)]" aria-label="Correct" />
              ) : null}
              {attempted && !option.correct ? (
                <CircleX size={15} className="mt-px shrink-0 text-[var(--incorrect)]" aria-label="Incorrect" />
              ) : null}
            </button>
          );
        })}
      </div>

      <div aria-live="polite">
        {current ? (
          <p
            className="rounded-[8px] border px-4 py-3 text-sm leading-relaxed"
            style={{
              borderColor: current.correct ? 'var(--correct)' : 'var(--hint)',
              background: current.correct ? 'var(--correct-soft)' : 'var(--hint-soft)',
            }}
          >
            <span className="font-medium">{current.correct ? 'Correct. ' : 'Try again. '}</span>
            {current.correction}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function BuildStep({
  canvas,
  target,
  onPassed,
}: {
  canvas: 'vpc-designer' | 'tier-builder' | 'event-pipeline';
  target: Record<string, unknown>;
  onPassed: () => void;
}) {
  const parsed = useMemo(() => {
    if (canvas === 'vpc-designer') return vpcTargetSchema.safeParse(target);
    if (canvas === 'tier-builder') return tierTargetSchema.safeParse(target);
    return pipelineTargetSchema.safeParse(target);
  }, [canvas, target]);

  const [vpcState, setVpcState] = useState<VpcDesignState | null>(null);

  if (!parsed.success) {
    return (
      <p role="alert" className="text-sm text-[var(--incorrect)]">
        This build step&apos;s target spec is malformed — the content lint should have caught it.
      </p>
    );
  }

  if (canvas === 'event-pipeline') {
    return (
      <EventPipeline
        target={parsed.data as ReturnType<typeof pipelineTargetSchema.parse>}
        onValidate={(passed) => {
          if (passed) onPassed();
        }}
      />
    );
  }

  if (canvas === 'tier-builder') {
    return (
      <TierBuilder
        target={parsed.data as ReturnType<typeof tierTargetSchema.parse>}
        onValidate={(passed) => {
          if (passed) onPassed();
        }}
      />
    );
  }

  const spec = parsed.data as VpcTarget;
  return (
    <VpcDesigner
      target={spec}
      initialState={vpcState ?? emptyVpcDesign(spec.vpcCidr)}
      onStateChange={setVpcState}
      onValidate={(passed) => {
        if (passed) onPassed();
      }}
    />
  );
}
