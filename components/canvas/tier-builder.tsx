'use client';

import { useId, useMemo, useReducer, useState } from 'react';
import { AlertTriangle, CircleCheck, Plus, Trash2, TriangleAlert } from 'lucide-react';
import {
  NODE_KINDS,
  NODE_LABELS,
  emptyTierDesign,
  validateTierDesign,
  type IngressRule,
  type NodeKind,
  type Placement,
  type TierBuilderState,
  type TierTarget,
} from '@/lib/canvas/tier-builder';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { TierPreview } from './tier-preview';

/**
 * Tier Builder (PRD §F4 canvas 2). Same shape as the VPC Designer: a
 * structured, keyboard-native editor beside a live diagram, validated by the
 * pure function in lib/canvas/tier-builder.
 */

type Action =
  | { type: 'add-node'; kind: NodeKind; az: string; placement: Placement }
  | { type: 'remove-node'; id: string }
  | { type: 'attach-sg'; nodeId: string; securityGroupId: string | null }
  | { type: 'set-placement'; nodeId: string; placement: Placement }
  | { type: 'add-sg'; name: string }
  | { type: 'remove-sg'; id: string }
  | { type: 'add-rule'; sgId: string; rule: IngressRule }
  | { type: 'remove-rule'; sgId: string; index: number };

let seq = 0;
const nextId = (prefix: string) => `${prefix}-${(seq += 1)}`;

function reducer(state: TierBuilderState, action: Action): TierBuilderState {
  switch (action.type) {
    case 'add-node':
      return {
        ...state,
        nodes: [
          ...state.nodes,
          { id: nextId(action.kind), kind: action.kind, az: action.az, placement: action.placement, securityGroupId: null },
        ],
      };
    case 'remove-node':
      return { ...state, nodes: state.nodes.filter((n) => n.id !== action.id) };
    case 'attach-sg':
      return {
        ...state,
        nodes: state.nodes.map((n) => (n.id === action.nodeId ? { ...n, securityGroupId: action.securityGroupId } : n)),
      };
    case 'set-placement':
      return {
        ...state,
        nodes: state.nodes.map((n) => (n.id === action.nodeId ? { ...n, placement: action.placement } : n)),
      };
    case 'add-sg':
      return { ...state, securityGroups: [...state.securityGroups, { id: action.name, name: action.name, ingress: [] }] };
    case 'remove-sg':
      return {
        ...state,
        securityGroups: state.securityGroups.filter((g) => g.id !== action.id),
        nodes: state.nodes.map((n) => (n.securityGroupId === action.id ? { ...n, securityGroupId: null } : n)),
      };
    case 'add-rule':
      return {
        ...state,
        securityGroups: state.securityGroups.map((g) =>
          g.id === action.sgId ? { ...g, ingress: [...g.ingress, action.rule] } : g,
        ),
      };
    case 'remove-rule':
      return {
        ...state,
        securityGroups: state.securityGroups.map((g) =>
          g.id === action.sgId ? { ...g, ingress: g.ingress.filter((_, i) => i !== action.index) } : g,
        ),
      };
    default:
      return state;
  }
}

export function TierBuilder({
  target,
  initialState,
  onValidate,
  onStateChange,
}: {
  target: TierTarget;
  initialState?: TierBuilderState;
  onValidate?: (passed: boolean) => void;
  onStateChange?: (state: TierBuilderState) => void;
}) {
  const [state, dispatch] = useReducer(reducer, initialState ?? emptyTierDesign());
  const [checked, setChecked] = useState(false);
  const [kind, setKind] = useState<NodeKind>('alb');
  const [az, setAz] = useState(target.azs[0] ?? 'az-a');
  const [placement, setPlacement] = useState<Placement>('public');
  const [sgName, setSgName] = useState('sg-alb');

  const result = useMemo(() => validateTierDesign(state, target), [state, target]);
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

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Fieldset legend="Add a component">
            <Select label="Type" value={kind} onChange={(v) => setKind(v as NodeKind)} options={NODE_KINDS.map((k) => ({ value: k, label: NODE_LABELS[k] }))} />
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Select label="Zone" value={az} onChange={setAz} options={target.azs.map((z) => ({ value: z, label: z }))} />
              <Select
                label="Subnet"
                value={placement}
                onChange={(v) => setPlacement(v as Placement)}
                options={[
                  { value: 'public', label: 'public' },
                  { value: 'private', label: 'private' },
                ]}
              />
            </div>
            <Button size="sm" className="mt-2.5 w-full" onClick={() => act({ type: 'add-node', kind, az, placement })}>
              <Plus size={13} aria-hidden />
              Place component
            </Button>
          </Fieldset>

          <Fieldset legend="Security groups">
            <div className="flex gap-2">
              <input
                value={sgName}
                onChange={(e) => setSgName(e.target.value)}
                aria-label="New security group name"
                className="cf-mono h-9 min-w-0 flex-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface-0)] px-2 text-xs"
              />
              <Button size="sm" variant="outline" onClick={() => sgName && act({ type: 'add-sg', name: sgName })}>
                <Plus size={12} aria-hidden />
                Add
              </Button>
            </div>

            <ul className="mt-3 space-y-2.5">
              {state.securityGroups.map((group) => (
                <SecurityGroupCard
                  key={group.id}
                  group={group}
                  allGroups={state.securityGroups.map((g) => g.id)}
                  onAddRule={(rule) => act({ type: 'add-rule', sgId: group.id, rule })}
                  onRemoveRule={(index) => act({ type: 'remove-rule', sgId: group.id, index })}
                  onRemove={() => act({ type: 'remove-sg', id: group.id })}
                />
              ))}
              {state.securityGroups.length === 0 ? (
                <li className="text-[0.7rem] text-[var(--text-subtle)]">
                  One group per tier. Then chain them by reference, not by CIDR.
                </li>
              ) : null}
            </ul>
          </Fieldset>
        </div>

        <div className="space-y-4">
          <TierPreview state={state} azs={target.azs} />

          <div tabIndex={0} role="group" aria-label="Components — scrollable table" className="cf-scroll-x rounded-[8px] border border-[var(--border)]">
            <table className="w-full min-w-[30rem] text-xs">
              <caption className="sr-only">Components in your design</caption>
              <thead className="bg-[var(--surface-2)]">
                <tr>
                  <th scope="col" className="px-3 py-2 text-left font-medium">Component</th>
                  <th scope="col" className="px-3 py-2 text-left font-medium">Zone</th>
                  <th scope="col" className="px-3 py-2 text-left font-medium">Subnet</th>
                  <th scope="col" className="px-3 py-2 text-left font-medium">Security group</th>
                  <th scope="col" className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {state.nodes.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-[var(--text-subtle)]">
                      Nothing placed yet.
                    </td>
                  </tr>
                ) : null}
                {state.nodes.map((node) => (
                  <tr key={node.id} className="border-t border-[var(--border)]">
                    <td className="px-3 py-2">{NODE_LABELS[node.kind]}</td>
                    <td className="px-3 py-2 text-[var(--text-muted)]">{node.az}</td>
                    <td className="px-3 py-2">
                      <Select
                        label=""
                        srLabel={`Subnet for ${NODE_LABELS[node.kind]} in ${node.az}`}
                        value={node.placement}
                        onChange={(v) => act({ type: 'set-placement', nodeId: node.id, placement: v as Placement })}
                        options={[
                          { value: 'public', label: 'public' },
                          { value: 'private', label: 'private' },
                        ]}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <Select
                        label=""
                        srLabel={`Security group for ${NODE_LABELS[node.kind]} in ${node.az}`}
                        value={node.securityGroupId ?? ''}
                        onChange={(v) => act({ type: 'attach-sg', nodeId: node.id, securityGroupId: v || null })}
                        options={[
                          { value: '', label: 'none' },
                          ...state.securityGroups.map((g) => ({ value: g.id, label: g.name })),
                        ]}
                      />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <IconButton label={`Remove ${NODE_LABELS[node.kind]} in ${node.az}`} onClick={() => act({ type: 'remove-node', id: node.id })} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={check}>Validate the design</Button>
        <span className="text-xs text-[var(--text-subtle)]">
          {state.nodes.length} components · {state.securityGroups.length} security groups
        </span>
      </div>

      <div aria-live="polite">
        {checked ? (
          errors.length === 0 && warnings.length === 0 ? (
            <p className="flex items-center gap-2 rounded-[8px] border border-[var(--correct)] bg-[var(--correct-soft)] px-4 py-3 text-sm text-[var(--correct)]">
              <CircleCheck size={15} aria-hidden />
              This design holds up. Every tier is in two zones, the database has a standby in another
              zone, and the tiers authorise each other by reference.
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

function SecurityGroupCard({
  group,
  allGroups,
  onAddRule,
  onRemoveRule,
  onRemove,
}: {
  group: { id: string; name: string; ingress: IngressRule[] };
  allGroups: string[];
  onAddRule: (rule: IngressRule) => void;
  onRemoveRule: (index: number) => void;
  onRemove: () => void;
}) {
  const [source, setSource] = useState('0.0.0.0/0');
  const [port, setPort] = useState('443');

  function add() {
    const parsedPort = Number.parseInt(port, 10);
    if (Number.isNaN(parsedPort)) return;
    onAddRule({
      source: allGroups.includes(source)
        ? { type: 'sg', securityGroupId: source }
        : { type: 'cidr', value: source },
      port: parsedPort,
    });
  }

  return (
    <li className="rounded-[6px] border border-[var(--border)] p-2.5">
      <div className="mb-1.5 flex items-center gap-2">
        <span className="cf-mono text-xs">{group.name}</span>
        <IconButton label={`Remove ${group.name}`} onClick={onRemove} />
      </div>

      <ul className="mb-2 space-y-1">
        {group.ingress.map((rule, i) => (
          <li key={`${i}-${rule.port}`} className="flex items-center gap-1.5 text-[0.7rem]">
            <Badge tone={rule.source.type === 'sg' ? 'accent' : 'hint'}>
              {rule.source.type === 'sg' ? rule.source.securityGroupId : rule.source.value}
            </Badge>
            <span className="cf-mono text-[var(--text-subtle)]">:{rule.port}</span>
            <IconButton label={`Remove rule allowing port ${rule.port}`} onClick={() => onRemoveRule(i)} />
          </li>
        ))}
        {group.ingress.length === 0 ? (
          <li className="text-[0.7rem] text-[var(--text-subtle)]">No inbound rules — nothing can reach this tier.</li>
        ) : null}
      </ul>

      <div className="flex gap-1.5">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Source for {group.name}</span>
          <select
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="h-8 w-full rounded-[6px] border border-[var(--border)] bg-[var(--surface-0)] px-1.5 text-[0.7rem]"
          >
            <option value="0.0.0.0/0">0.0.0.0/0 (internet)</option>
            <option value="10.0.0.0/16">10.0.0.0/16 (VPC range)</option>
            {allGroups.filter((g) => g !== group.id).map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </label>
        <label className="w-16">
          <span className="sr-only">Port for {group.name}</span>
          <input
            value={port}
            onChange={(e) => setPort(e.target.value)}
            inputMode="numeric"
            className="cf-mono h-8 w-full rounded-[6px] border border-[var(--border)] bg-[var(--surface-0)] px-1.5 text-[0.7rem]"
          />
        </label>
        <Button size="sm" variant="subtle" onClick={add} className="h-8 px-2 text-[0.7rem]">
          Allow
        </Button>
      </div>
    </li>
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
  srLabel,
  value,
  onChange,
  options,
}: {
  label: string;
  srLabel?: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  // Associated by id rather than wrapping: a <label> that contains the
  // <select> absorbs the whole option list into the control's accessible
  // name, so a screen reader announces "Subnet public private" instead of
  // "Subnet".
  const id = useId();
  return (
    <span className="flex items-center gap-1.5 text-xs">
      {label ? (
        <label htmlFor={id} className="whitespace-nowrap text-[var(--text-muted)]">
          {label}
        </label>
      ) : null}
      {srLabel ? (
        <label htmlFor={id} className="sr-only">
          {srLabel}
        </label>
      ) : null}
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
