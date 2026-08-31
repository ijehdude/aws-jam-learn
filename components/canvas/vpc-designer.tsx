'use client';

import { useId, useMemo, useReducer, useState } from 'react';
import { AlertTriangle, CircleCheck, Plus, Trash2, TriangleAlert } from 'lucide-react';
import {
  TIERS,
  TIER_LABELS,
  validateVpcDesign,
  type Tier,
  type VpcDesignState,
  type VpcTarget,
} from '@/lib/canvas/vpc-designer';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { VpcPreview } from './vpc-preview';

/**
 * VPC Designer (PRD §F4, canvas 1).
 *
 * PRD-AMBIGUITY: §F4 describes "drag subnets into AZs" while §11 requires full
 * keyboard operation of every canvas plus "a list-based alternative input".
 * Building drag-and-drop *and* a parallel accessible editor is two
 * implementations of one feature, and the accessible one is the better primary
 * for this domain — subnets are defined by exact CIDRs, zones and route table
 * associations, none of which a drag gesture expresses. So the structured
 * editor is the canvas, with a live diagram beside it. Pointer-drag placement
 * is a Phase 2 enhancement on top, not a prerequisite.
 */

type Action =
  | { type: 'set-vpc-cidr'; cidr: string }
  | { type: 'add-subnet'; tier: Tier; az: string; cidr: string }
  | { type: 'remove-subnet'; id: string }
  | { type: 'associate'; subnetId: string; routeTableId: string | null }
  | { type: 'add-route-table'; name: string }
  | { type: 'remove-route-table'; id: string }
  | { type: 'set-default-route'; tableId: string; target: string | null }
  | { type: 'add-gateway'; gatewayType: 'igw' | 'nat'; subnetId: string | null }
  | { type: 'remove-gateway'; id: string }
  | { type: 'reset'; state: VpcDesignState };

let counter = 0;
function nextId(prefix: string): string {
  counter += 1;
  return `${prefix}-${counter}`;
}

function reducer(state: VpcDesignState, action: Action): VpcDesignState {
  switch (action.type) {
    case 'set-vpc-cidr':
      return { ...state, vpcCidr: action.cidr };
    case 'add-subnet':
      return {
        ...state,
        subnets: [
          ...state.subnets,
          {
            id: nextId('subnet'),
            name: `${TIER_LABELS[action.tier]} · ${action.az}`,
            cidr: action.cidr,
            az: action.az,
            tier: action.tier,
            routeTableId: null,
          },
        ],
      };
    case 'remove-subnet':
      return {
        ...state,
        subnets: state.subnets.filter((s) => s.id !== action.id),
        gateways: state.gateways.map((g) => (g.subnetId === action.id ? { ...g, subnetId: null } : g)),
      };
    case 'associate':
      return {
        ...state,
        subnets: state.subnets.map((s) =>
          s.id === action.subnetId ? { ...s, routeTableId: action.routeTableId } : s,
        ),
      };
    case 'add-route-table':
      return {
        ...state,
        routeTables: [
          ...state.routeTables,
          { id: nextId('rtb'), name: action.name, routes: [{ destination: state.vpcCidr, target: 'local' }] },
        ],
      };
    case 'remove-route-table':
      return {
        ...state,
        routeTables: state.routeTables.filter((t) => t.id !== action.id),
        subnets: state.subnets.map((s) => (s.routeTableId === action.id ? { ...s, routeTableId: null } : s)),
      };
    case 'set-default-route':
      return {
        ...state,
        routeTables: state.routeTables.map((table) => {
          if (table.id !== action.tableId) return table;
          const withoutDefault = table.routes.filter((r) => r.destination !== '0.0.0.0/0');
          return action.target
            ? { ...table, routes: [...withoutDefault, { destination: '0.0.0.0/0', target: action.target }] }
            : { ...table, routes: withoutDefault };
        }),
      };
    case 'add-gateway':
      return {
        ...state,
        gateways: [
          ...state.gateways,
          { id: nextId(action.gatewayType), type: action.gatewayType, subnetId: action.subnetId },
        ],
      };
    case 'remove-gateway':
      return {
        ...state,
        gateways: state.gateways.filter((g) => g.id !== action.id),
        routeTables: state.routeTables.map((t) => ({
          ...t,
          routes: t.routes.filter((r) => r.target !== action.id),
        })),
      };
    case 'reset':
      return action.state;
    default:
      return state;
  }
}

export function VpcDesigner({
  target,
  initialState,
  onValidate,
  onStateChange,
}: {
  target: VpcTarget;
  initialState: VpcDesignState;
  onValidate?: (passed: boolean) => void;
  onStateChange?: (state: VpcDesignState) => void;
}) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [checked, setChecked] = useState(false);
  const [tier, setTier] = useState<Tier>('public');
  const [az, setAz] = useState(target.azs[0] ?? 'az-a');
  const [cidr, setCidr] = useState('10.12.0.0/24');

  const result = useMemo(() => validateVpcDesign(state, target), [state, target]);
  const errors = result.violations.filter((v) => v.severity === 'error');
  const warnings = result.violations.filter((v) => v.severity === 'warning');

  function act(action: Action) {
    dispatch(action);
    setChecked(false);
    // The reducer result is not available synchronously; the parent gets the
    // authoritative state on the next validate.
  }

  function check() {
    setChecked(true);
    onStateChange?.(state);
    onValidate?.(result.passed);
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        {/* ── controls ─────────────────────────────────────────────── */}
        <div className="space-y-4">
          <Fieldset legend="VPC">
            <label className="flex items-center gap-2 text-xs">
              <span className="w-16 text-[var(--text-muted)]">CIDR</span>
              <input
                value={state.vpcCidr}
                onChange={(e) => act({ type: 'set-vpc-cidr', cidr: e.target.value })}
                className="cf-mono h-9 min-w-0 flex-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface-0)] px-2 text-xs"
                aria-label="VPC CIDR block"
              />
            </label>
          </Fieldset>

          <Fieldset legend="Add a subnet">
            <div className="grid grid-cols-2 gap-2">
              <Select label="Tier" value={tier} onChange={(v) => setTier(v as Tier)} options={TIERS.map((t) => ({ value: t, label: TIER_LABELS[t] }))} />
              <Select label="Zone" value={az} onChange={setAz} options={target.azs.map((z) => ({ value: z, label: z }))} />
            </div>
            <label className="mt-2 flex items-center gap-2 text-xs">
              <span className="w-16 text-[var(--text-muted)]">CIDR</span>
              <input
                value={cidr}
                onChange={(e) => setCidr(e.target.value)}
                className="cf-mono h-9 min-w-0 flex-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface-0)] px-2 text-xs"
                aria-label="Subnet CIDR block"
              />
            </label>
            <Button
              size="sm"
              className="mt-2.5 w-full"
              onClick={() => act({ type: 'add-subnet', tier, az, cidr })}
            >
              <Plus size={13} aria-hidden />
              Add subnet
            </Button>
          </Fieldset>

          <Fieldset legend="Gateways">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => act({ type: 'add-gateway', gatewayType: 'igw', subnetId: null })}>
                <Plus size={12} aria-hidden />
                Internet gateway
              </Button>
            </div>
            <div className="mt-2 space-y-1.5">
              {state.subnets
                .filter((s) => s.tier === 'public')
                .map((subnet) => (
                  <Button
                    key={subnet.id}
                    size="sm"
                    variant="subtle"
                    className="w-full justify-start text-xs"
                    onClick={() => act({ type: 'add-gateway', gatewayType: 'nat', subnetId: subnet.id })}
                  >
                    <Plus size={12} aria-hidden />
                    NAT gateway in {subnet.cidr}
                  </Button>
                ))}
              {state.subnets.filter((s) => s.tier === 'public').length === 0 ? (
                <p className="text-[0.7rem] text-[var(--text-subtle)]">
                  Add a public subnet first — a NAT gateway has to live in one.
                </p>
              ) : null}
            </div>
            <ul className="mt-2.5 space-y-1">
              {state.gateways.map((gateway) => (
                <li key={gateway.id} className="flex items-center gap-2 text-xs">
                  <Badge tone={gateway.type === 'igw' ? 'accent' : 'hint'}>{gateway.id}</Badge>
                  <span className="text-[var(--text-subtle)]">
                    {gateway.type === 'igw'
                      ? 'attached to the VPC'
                      : (state.subnets.find((s) => s.id === gateway.subnetId)?.cidr ?? 'unplaced')}
                  </span>
                  <IconButton label={`Remove ${gateway.id}`} onClick={() => act({ type: 'remove-gateway', id: gateway.id })} />
                </li>
              ))}
            </ul>
          </Fieldset>

          <Fieldset legend="Route tables">
            <Button
              size="sm"
              variant="outline"
              className="w-full"
              onClick={() => act({ type: 'add-route-table', name: `rtb-${state.routeTables.length + 1}` })}
            >
              <Plus size={12} aria-hidden />
              New route table
            </Button>
            <ul className="mt-2.5 space-y-2.5">
              {state.routeTables.map((table) => {
                const def = table.routes.find((r) => r.destination === '0.0.0.0/0');
                return (
                  <li key={table.id} className="rounded-[6px] border border-[var(--border)] p-2.5">
                    <div className="mb-1.5 flex items-center gap-2">
                      <span className="cf-mono text-xs">{table.id}</span>
                      <IconButton label={`Remove ${table.id}`} onClick={() => act({ type: 'remove-route-table', id: table.id })} />
                    </div>
                    <Select
                      label="0.0.0.0/0 →"
                      value={def?.target ?? ''}
                      onChange={(v) => act({ type: 'set-default-route', tableId: table.id, target: v || null })}
                      options={[
                        { value: '', label: 'no default route' },
                        ...state.gateways.map((g) => ({
                          value: g.id,
                          label: `${g.id}${g.type === 'nat' ? ` (${state.subnets.find((s) => s.id === g.subnetId)?.az ?? 'unplaced'})` : ''}`,
                        })),
                      ]}
                    />
                  </li>
                );
              })}
            </ul>
          </Fieldset>
        </div>

        {/* ── preview + subnet list ────────────────────────────────── */}
        <div className="space-y-4">
          <VpcPreview state={state} azs={target.azs} />

          <div
            tabIndex={0}
            role="group"
            aria-label="Subnets in your design — scrollable table"
            className="cf-scroll-x rounded-[8px] border border-[var(--border)]"
          >
            <table className="w-full min-w-[30rem] text-xs">
              <caption className="sr-only">Subnets in your design</caption>
              <thead className="bg-[var(--surface-2)]">
                <tr>
                  <th scope="col" className="px-3 py-2 text-left font-medium">Subnet</th>
                  <th scope="col" className="px-3 py-2 text-left font-medium">Zone</th>
                  <th scope="col" className="px-3 py-2 text-left font-medium">Route table</th>
                  <th scope="col" className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {state.subnets.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-3 py-6 text-center text-[var(--text-subtle)]">
                      No subnets yet. Every tier needs one in each zone.
                    </td>
                  </tr>
                ) : null}
                {state.subnets.map((subnet) => (
                  <tr key={subnet.id} className="border-t border-[var(--border)]">
                    <td className="px-3 py-2">
                      <span className="cf-mono">{subnet.cidr}</span>
                      <span className="ml-2 text-[var(--text-subtle)]">{TIER_LABELS[subnet.tier]}</span>
                    </td>
                    <td className="px-3 py-2 text-[var(--text-muted)]">{subnet.az}</td>
                    <td className="px-3 py-2">
                      <Select
                        label=""
                        srLabel={`Route table for ${subnet.cidr}`}
                        value={subnet.routeTableId ?? ''}
                        onChange={(v) => act({ type: 'associate', subnetId: subnet.id, routeTableId: v || null })}
                        options={[
                          { value: '', label: 'none (uses main)' },
                          ...state.routeTables.map((t) => ({ value: t.id, label: t.id })),
                        ]}
                      />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <IconButton label={`Remove ${subnet.cidr}`} onClick={() => act({ type: 'remove-subnet', id: subnet.id })} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ── verdict ─────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={check}>Validate the design</Button>
        <span className="text-xs text-[var(--text-subtle)]">
          {state.subnets.length} subnets · {state.routeTables.length} route tables · {state.gateways.length} gateways
        </span>
      </div>

      <div aria-live="polite">
        {checked ? (
          errors.length === 0 && warnings.length === 0 ? (
            <p className="flex items-center gap-2 rounded-[8px] border border-[var(--correct)] bg-[var(--correct-soft)] px-4 py-3 text-sm text-[var(--correct)]">
              <CircleCheck size={15} aria-hidden />
              This design holds up. Multi-AZ across every tier, no overlaps, and the data tier has
              nowhere to go.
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

/* ────────────────────────── small primitives ─────────────────────── */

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
