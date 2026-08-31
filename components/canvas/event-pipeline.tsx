'use client';

import { useId, useMemo, useReducer, useState } from 'react';
import { AlertTriangle, ArrowRight, CircleCheck, Plus, Trash2, TriangleAlert } from 'lucide-react';
import {
  NODE_KINDS,
  NODE_LABELS,
  NODE_ROLE,
  emptyEventPipeline,
  validateEventPipeline,
  type EventPipelineState,
  type PipelineNodeKind,
  type PipelineTarget,
} from '@/lib/canvas/event-pipeline';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

/**
 * Event Pipeline canvas (PRD §F4 canvas 3). Same shape as the other two: a
 * structured, keyboard-native editor beside a live diagram, validated by the
 * pure function in lib/canvas/event-pipeline.
 */

type Action =
  | { type: 'add-node'; kind: PipelineNodeKind }
  | { type: 'remove-node'; id: string }
  | { type: 'connect'; from: string; to: string }
  | { type: 'disconnect'; id: string };

let seq = 0;
const nextId = (prefix: string) => `${prefix}-${(seq += 1)}`;

function reducer(state: EventPipelineState, action: Action): EventPipelineState {
  switch (action.type) {
    case 'add-node': {
      const count = state.nodes.filter((n) => n.kind === action.kind).length;
      return {
        ...state,
        nodes: [
          ...state.nodes,
          {
            id: nextId(action.kind),
            kind: action.kind,
            label: count > 0 ? `${NODE_LABELS[action.kind]} ${count + 1}` : NODE_LABELS[action.kind],
          },
        ],
      };
    }
    case 'remove-node':
      return {
        nodes: state.nodes.filter((n) => n.id !== action.id),
        edges: state.edges.filter((e) => e.from !== action.id && e.to !== action.id),
      };
    case 'connect': {
      if (action.from === action.to) return state;
      const id = `${action.from}->${action.to}`;
      if (state.edges.some((e) => e.id === id)) return state;
      return { ...state, edges: [...state.edges, { id, from: action.from, to: action.to }] };
    }
    case 'disconnect':
      return { ...state, edges: state.edges.filter((e) => e.id !== action.id) };
    default:
      return state;
  }
}

const ROLE_TONE: Record<string, string> = {
  source: 'var(--dg-accent-soft)',
  buffer: 'var(--dg-surface-alt)',
  router: 'var(--dg-accent-soft)',
  consumer: 'var(--dg-surface-alt)',
  sink: 'var(--dg-surface-alt)',
};

export function EventPipeline({
  target,
  onValidate,
  onStateChange,
}: {
  target: PipelineTarget;
  onValidate?: (passed: boolean) => void;
  onStateChange?: (state: EventPipelineState) => void;
}) {
  const [state, dispatch] = useReducer(reducer, emptyEventPipeline());
  const [checked, setChecked] = useState(false);
  const [kind, setKind] = useState<PipelineNodeKind>('producer');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const result = useMemo(() => validateEventPipeline(state, target), [state, target]);
  const errors = result.violations.filter((v) => v.severity === 'error');
  const warnings = result.violations.filter((v) => v.severity === 'warning');

  function act(action: Action) {
    dispatch(action);
    setChecked(false);
  }

  function check() {
    setChecked(true);
    onStateChange?.(state);
    onValidate?.(result.passed);
  }

  // Lay nodes out in columns by role, so the diagram reads left to right.
  const columns: { role: string; label: string }[] = [
    { role: 'source', label: 'Producers' },
    { role: 'router', label: 'Routing' },
    { role: 'buffer', label: 'Buffering' },
    { role: 'consumer', label: 'Consumers' },
    { role: 'sink', label: 'Sinks' },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Fieldset legend="Add a component">
            <Select
              label="Type"
              value={kind}
              onChange={(v) => setKind(v as PipelineNodeKind)}
              options={NODE_KINDS.map((k) => ({ value: k, label: NODE_LABELS[k] }))}
            />
            <Button size="sm" className="mt-2.5 w-full" onClick={() => act({ type: 'add-node', kind })}>
              <Plus size={13} aria-hidden />
              Add component
            </Button>
          </Fieldset>

          <Fieldset legend="Connect">
            <div className="space-y-2">
              <Select
                label="From"
                value={from}
                onChange={setFrom}
                options={[{ value: '', label: '—' }, ...state.nodes.map((n) => ({ value: n.id, label: n.label }))]}
              />
              <Select
                label="To"
                value={to}
                onChange={setTo}
                options={[{ value: '', label: '—' }, ...state.nodes.map((n) => ({ value: n.id, label: n.label }))]}
              />
              <Button
                size="sm"
                variant="outline"
                className="w-full"
                disabled={!from || !to || from === to}
                onClick={() => act({ type: 'connect', from, to })}
              >
                <ArrowRight size={13} aria-hidden />
                Connect
              </Button>
            </div>

            <ul className="mt-3 space-y-1">
              {state.edges.map((e) => {
                const a = state.nodes.find((n) => n.id === e.from);
                const b = state.nodes.find((n) => n.id === e.to);
                return (
                  <li key={e.id} className="flex items-center gap-1.5 text-[0.7rem]">
                    <span className="min-w-0 flex-1 truncate text-[var(--text-muted)]">
                      {a?.label} → {b?.label}
                    </span>
                    <IconButton
                      label={`Disconnect ${a?.label} from ${b?.label}`}
                      onClick={() => act({ type: 'disconnect', id: e.id })}
                    />
                  </li>
                );
              })}
              {state.edges.length === 0 ? (
                <li className="text-[0.7rem] text-[var(--text-subtle)]">
                  Nothing is connected yet. An unconnected component never receives an event.
                </li>
              ) : null}
            </ul>
          </Fieldset>
        </div>

        <div className="space-y-4">
          <div
            tabIndex={0}
            role="group"
            aria-label="Your pipeline — scrollable diagram"
            className="cf-scroll-x rounded-[8px] border border-[var(--border)] bg-[var(--surface-1)] p-4"
          >
            <div className="flex min-w-max gap-3">
              {columns.map((col) => {
                const nodes = state.nodes.filter((n) => NODE_ROLE[n.kind] === col.role);
                return (
                  <div key={col.role} className="min-w-[9rem] flex-1">
                    <p className="mb-2 text-[0.65rem] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
                      {col.label}
                    </p>
                    <ul className="space-y-2">
                      {nodes.map((n) => {
                        const out = state.edges.filter((e) => e.from === n.id).length;
                        const inn = state.edges.filter((e) => e.to === n.id).length;
                        return (
                          <li
                            key={n.id}
                            className="rounded-[6px] border border-[var(--border-strong)] px-2.5 py-2 text-xs"
                            style={{ background: ROLE_TONE[col.role] }}
                          >
                            <span className="block font-medium leading-snug">{n.label}</span>
                            <span className="mt-0.5 block text-[0.65rem] text-[var(--text-subtle)]">
                              {inn} in · {out} out
                            </span>
                          </li>
                        );
                      })}
                      {nodes.length === 0 ? (
                        <li className="rounded-[6px] border border-dashed border-[var(--border)] px-2.5 py-3 text-center text-[0.65rem] text-[var(--text-subtle)]">
                          empty
                        </li>
                      ) : null}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>

          <div
            tabIndex={0}
            role="group"
            aria-label="Components — scrollable table"
            className="cf-scroll-x rounded-[8px] border border-[var(--border)]"
          >
            <table className="w-full min-w-[26rem] text-xs">
              <caption className="sr-only">Components in your pipeline</caption>
              <thead className="bg-[var(--surface-2)]">
                <tr>
                  <th scope="col" className="px-3 py-2 text-left font-medium">Component</th>
                  <th scope="col" className="px-3 py-2 text-left font-medium">Role</th>
                  <th scope="col" className="px-3 py-2 text-left font-medium">Connections</th>
                  <th scope="col" className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {state.nodes.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-3 py-6 text-center text-[var(--text-subtle)]">
                      Nothing placed yet.
                    </td>
                  </tr>
                ) : null}
                {state.nodes.map((n) => (
                  <tr key={n.id} className="border-t border-[var(--border)]">
                    <td className="px-3 py-2">{n.label}</td>
                    <td className="px-3 py-2">
                      <Badge tone={NODE_ROLE[n.kind] === 'buffer' ? 'accent' : 'neutral'}>{NODE_ROLE[n.kind]}</Badge>
                    </td>
                    <td className="px-3 py-2 text-[var(--text-muted)]">
                      {state.edges.filter((e) => e.to === n.id).length} in ·{' '}
                      {state.edges.filter((e) => e.from === n.id).length} out
                    </td>
                    <td className="px-3 py-2 text-right">
                      <IconButton label={`Remove ${n.label}`} onClick={() => act({ type: 'remove-node', id: n.id })} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={check}>Validate the pipeline</Button>
        <span className="text-xs text-[var(--text-subtle)]">
          {state.nodes.length} components · {state.edges.length} connections · target: {target.semantics}
        </span>
      </div>

      <div aria-live="polite">
        {checked ? (
          errors.length === 0 && warnings.length === 0 ? (
            <p className="flex items-center gap-2 rounded-[8px] border border-[var(--correct)] bg-[var(--correct-soft)] px-4 py-3 text-sm text-[var(--correct)]">
              <CircleCheck size={15} aria-hidden />
              This pipeline holds up. The semantics match what was asked for, every consumer has
              somewhere for failures to go, and nothing loops.
            </p>
          ) : (
            <ul className="space-y-2">
              {[...errors, ...warnings].map((violation) => (
                <li
                  key={`${violation.code}-${violation.message.slice(0, 24)}`}
                  className="flex gap-2.5 rounded-[8px] border px-3.5 py-3 text-sm leading-relaxed sm:px-4"
                  style={{
                    borderColor: violation.severity === 'error' ? 'var(--incorrect)' : 'var(--hint)',
                    background: violation.severity === 'error' ? 'var(--incorrect-soft)' : 'var(--hint-soft)',
                  }}
                >
                  {violation.severity === 'error' ? (
                    <AlertTriangle size={15} className="mt-0.5 shrink-0 text-[var(--incorrect)]" aria-hidden />
                  ) : (
                    <TriangleAlert size={15} className="mt-0.5 shrink-0 text-[var(--hint)]" aria-hidden />
                  )}
                  <span>
                    <span className="sr-only">{violation.severity === 'error' ? 'Error: ' : 'Warning: '}</span>
                    {violation.message}
                  </span>
                </li>
              ))}
            </ul>
          )
        ) : null}
      </div>
    </div>
  );
}

function Fieldset({ legend, children }: { legend: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-[8px] border border-[var(--border)] p-3">
      <legend className="px-1 text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
        {legend}
      </legend>
      {children}
    </fieldset>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  const id = useId();
  return (
    <span className="flex items-center gap-1.5 text-xs">
      <label htmlFor={id} className="w-10 shrink-0 text-[var(--text-muted)]">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 min-w-0 flex-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface-0)] px-2 text-xs"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </span>
  );
}

function IconButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded text-[var(--text-subtle)] transition-colors duration-150 hover:bg-[var(--surface-2)] hover:text-[var(--incorrect)]"
    >
      <Trash2 size={12} aria-hidden />
    </button>
  );
}
