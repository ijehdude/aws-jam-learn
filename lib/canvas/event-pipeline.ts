/**
 * Event Pipeline validator (PRD §F4 canvas 3 — module 11). Pure: no I/O.
 *
 * It checks the three things that decide whether an event-driven design
 * actually behaves: fan-out versus work-queue semantics, whether failures have
 * anywhere to go, and whether ordering is guaranteed or merely hoped for.
 */
import { z } from 'zod';
import type { ValidationResult, Violation } from './types';

/* ────────────────────────────── state ────────────────────────────── */

export const NODE_KINDS = [
  'producer',
  'sqs',
  'sqs-fifo',
  'sns',
  'eventbridge',
  'kinesis',
  'lambda',
  'ecs',
  'firehose',
  'sink',
  'dlq',
] as const;
export type PipelineNodeKind = (typeof NODE_KINDS)[number];

export const NODE_LABELS: Record<PipelineNodeKind, string> = {
  producer: 'Producer',
  sqs: 'SQS standard queue',
  'sqs-fifo': 'SQS FIFO queue',
  sns: 'SNS topic',
  eventbridge: 'EventBridge bus',
  kinesis: 'Kinesis data stream',
  lambda: 'Lambda consumer',
  ecs: 'ECS/Fargate consumer',
  firehose: 'Kinesis Firehose',
  sink: 'Data store',
  dlq: 'Dead-letter queue',
};

/** What each kind is, structurally — this drives every rule below. */
export const NODE_ROLE: Record<PipelineNodeKind, 'source' | 'buffer' | 'router' | 'consumer' | 'sink'> = {
  producer: 'source',
  sqs: 'buffer',
  'sqs-fifo': 'buffer',
  kinesis: 'buffer',
  sns: 'router',
  eventbridge: 'router',
  lambda: 'consumer',
  ecs: 'consumer',
  firehose: 'consumer',
  sink: 'sink',
  dlq: 'sink',
};

/** A buffer delivers each message to exactly one consumer; a router copies it. */
export const DELIVERS_ONCE: ReadonlySet<PipelineNodeKind> = new Set(['sqs', 'sqs-fifo']);
export const PRESERVES_ORDER: ReadonlySet<PipelineNodeKind> = new Set(['sqs-fifo', 'kinesis']);

export interface PipelineNode {
  id: string;
  kind: PipelineNodeKind;
  label: string;
}

export interface PipelineEdge {
  id: string;
  from: string;
  to: string;
}

export interface EventPipelineState {
  nodes: PipelineNode[];
  edges: PipelineEdge[];
}

export const eventPipelineStateSchema = z.object({
  nodes: z.array(z.object({ id: z.string(), kind: z.enum(NODE_KINDS), label: z.string() })),
  edges: z.array(z.object({ id: z.string(), from: z.string(), to: z.string() })),
});

/* ────────────────────────────── target ───────────────────────────── */

export const pipelineTargetSchema = z.object({
  /**
   * work-queue — each message processed once, by one consumer.
   * fan-out    — each message reaches several independent consumers.
   * ordered    — messages for a given key processed in order.
   * stream     — replayable, several consumers reading at their own position.
   */
  semantics: z.enum(['work-queue', 'fan-out', 'ordered', 'stream']),
  /** How many independent consumers the design must end up with. */
  minConsumers: z.number().int().min(1).default(1),
  /** Every asynchronous consumer needs somewhere for poison messages to go. */
  requireDlq: z.boolean().default(true),
  /** A durable buffer between a router and each consumer. */
  requireBufferBeforeConsumer: z.boolean().default(false),
});
export type PipelineTarget = z.infer<typeof pipelineTargetSchema>;

/* ──────────────────────────── validation ─────────────────────────── */

function err(code: string, message: string, subjects?: string[]): Violation {
  return subjects ? { code, message, subjects, severity: 'error' } : { code, message, severity: 'error' };
}
function warn(code: string, message: string, subjects?: string[]): Violation {
  return subjects ? { code, message, subjects, severity: 'warning' } : { code, message, severity: 'warning' };
}

function nodeById(state: EventPipelineState, id: string): PipelineNode | undefined {
  return state.nodes.find((n) => n.id === id);
}

export function outgoing(state: EventPipelineState, id: string): PipelineNode[] {
  return state.edges
    .filter((e) => e.from === id)
    .map((e) => nodeById(state, e.to))
    .filter((n): n is PipelineNode => n !== undefined);
}

export function incoming(state: EventPipelineState, id: string): PipelineNode[] {
  return state.edges
    .filter((e) => e.to === id)
    .map((e) => nodeById(state, e.from))
    .filter((n): n is PipelineNode => n !== undefined);
}

/** Nodes reachable from any producer, following edges forwards. */
export function reachableFromProducers(state: EventPipelineState): Set<string> {
  const seen = new Set<string>();
  const queue = state.nodes.filter((n) => n.kind === 'producer').map((n) => n.id);
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const next of outgoing(state, id)) queue.push(next.id);
  }
  return seen;
}

/** True when following edges forwards can return to where it started. */
export function hasCycle(state: EventPipelineState): boolean {
  const visiting = new Set<string>();
  const done = new Set<string>();

  function walk(id: string): boolean {
    if (visiting.has(id)) return true;
    if (done.has(id)) return false;
    visiting.add(id);
    for (const next of outgoing(state, id)) {
      if (walk(next.id)) return true;
    }
    visiting.delete(id);
    done.add(id);
    return false;
  }

  return state.nodes.some((n) => walk(n.id));
}

export function validateEventPipeline(
  state: EventPipelineState,
  target: PipelineTarget,
): ValidationResult {
  const violations: Violation[] = [];

  const producers = state.nodes.filter((n) => n.kind === 'producer');
  const consumers = state.nodes.filter((n) => NODE_ROLE[n.kind] === 'consumer');
  const buffers = state.nodes.filter((n) => NODE_ROLE[n.kind] === 'buffer');
  const routers = state.nodes.filter((n) => NODE_ROLE[n.kind] === 'router');

  /* ── 1. structure ── */
  if (producers.length === 0) {
    violations.push(err('no-producer', 'Nothing produces events. Add a producer so there is something for the pipeline to carry.'));
  }
  if (consumers.length === 0) {
    violations.push(err('no-consumer', 'Nothing consumes events. Messages would accumulate until they expired.'));
  }

  if (hasCycle(state)) {
    violations.push(
      err(
        'cycle',
        'This pipeline loops back on itself. A consumer feeding its own source will reprocess the same events forever — and the bill grows with it.',
      ),
    );
  }

  const reachable = reachableFromProducers(state);
  for (const node of state.nodes) {
    if (node.kind === 'producer' || reachable.has(node.id)) continue;
    violations.push(
      err('unreachable', `${node.label} is not connected to anything a producer feeds, so it will never receive an event.`, [node.id]),
    );
  }

  /* ── 2. consumer count ── */
  if (consumers.length < target.minConsumers) {
    violations.push(
      err(
        'too-few-consumers',
        `This design needs ${target.minConsumers} independent consumers and has ${consumers.length}.`,
      ),
    );
  }

  /* ── 3. semantics ── */
  if (target.semantics === 'fan-out') {
    // Several consumers behind one queue is the classic mistake: a queue
    // delivers each message once, so the consumers compete rather than
    // each receiving a copy.
    for (const buffer of buffers) {
      const downstream = outgoing(state, buffer.id).filter((n) => NODE_ROLE[n.kind] === 'consumer');
      if (DELIVERS_ONCE.has(buffer.kind) && downstream.length > 1) {
        violations.push(
          err(
            'fan-out-through-queue',
            `${buffer.label} feeds ${downstream.length} consumers directly. A queue delivers each message to exactly one of them, so they will compete for messages rather than each receiving a copy. Publish to a topic and give each consumer its own queue.`,
            [buffer.id],
          ),
        );
      }
    }
    if (routers.length === 0 && consumers.length > 1) {
      violations.push(
        err(
          'fan-out-without-router',
          'Several consumers need a copy of each event, but nothing is copying them. An SNS topic or an EventBridge bus is what turns one event into several deliveries.',
        ),
      );
    }
  }

  if (target.semantics === 'work-queue') {
    if (buffers.length === 0) {
      violations.push(
        err(
          'work-queue-without-buffer',
          'There is no queue between the producer and the consumer, so a slow or failing consumer applies backpressure straight to the producer. A queue is what decouples their rates.',
        ),
      );
    }
    for (const router of routers) {
      const direct = outgoing(state, router.id).filter((n) => NODE_ROLE[n.kind] === 'consumer');
      if (direct.length > 0) {
        violations.push(
          warn(
            'router-without-buffer',
            `${router.label} delivers straight to a consumer with no queue in between. If the consumer is throttled or erroring, those deliveries are retried a fixed number of times and then lost — there is nothing holding them.`,
            [router.id],
          ),
        );
      }
    }
  }

  if (target.semantics === 'ordered') {
    const ordering = state.nodes.filter((n) => PRESERVES_ORDER.has(n.kind));
    if (ordering.length === 0) {
      violations.push(
        err(
          'no-ordering-guarantee',
          'Nothing here preserves order. A standard SQS queue and an SNS topic are both best-effort — use a FIFO queue, or a Kinesis stream with a partition key, when order actually matters.',
        ),
      );
    }
    for (const node of state.nodes) {
      if (node.kind === 'sqs') {
        violations.push(
          err(
            'standard-queue-in-ordered-pipeline',
            `${node.label} is a standard queue, which delivers at-least-once and in no guaranteed order. In a pipeline that requires ordering it is the weakest link.`,
            [node.id],
          ),
        );
      }
      if (node.kind === 'sns') {
        violations.push(
          warn(
            'standard-topic-in-ordered-pipeline',
            `${node.label} is a standard SNS topic and does not preserve order. A FIFO topic paired with FIFO queues does, at lower throughput.`,
            [node.id],
          ),
        );
      }
    }
  }

  if (target.semantics === 'stream') {
    const streams = state.nodes.filter((n) => n.kind === 'kinesis');
    if (streams.length === 0) {
      violations.push(
        err(
          'no-stream',
          'Nothing here is replayable. A queue deletes a message once it is processed; a Kinesis stream retains it, so several consumers can read at their own position and a new consumer can start from the beginning.',
        ),
      );
    }
  }

  /* ── 4. failure handling ── */
  if (target.requireDlq) {
    const dlqs = state.nodes.filter((n) => n.kind === 'dlq');
    for (const buffer of buffers) {
      const hasDlq = outgoing(state, buffer.id).some((n) => n.kind === 'dlq');
      if (!hasDlq && buffer.kind !== 'kinesis') {
        violations.push(
          err(
            'no-dlq',
            `${buffer.label} has no dead-letter queue. A message the consumer cannot process will be retried until it expires, silently, while blocking nothing and alerting no one.`,
            [buffer.id],
          ),
        );
      }
    }
    for (const dlq of dlqs) {
      if (incoming(state, dlq.id).length === 0) {
        violations.push(
          warn('dlq-unattached', `${dlq.label} is not attached to anything, so nothing will ever land in it.`, [dlq.id]),
        );
      }
    }
  }

  /* ── 5. durable buffer between router and consumer ── */
  if (target.requireBufferBeforeConsumer) {
    for (const consumer of consumers) {
      const upstream = incoming(state, consumer.id);
      const bufferedUpstream = upstream.some((n) => NODE_ROLE[n.kind] === 'buffer');
      if (upstream.length > 0 && !bufferedUpstream) {
        violations.push(
          err(
            'consumer-without-buffer',
            `${consumer.label} is fed directly, with nothing buffering it. Give each consumer its own queue so a failure in one does not lose its events while the others carry on.`,
            [consumer.id],
          ),
        );
      }
    }
  }

  return { passed: violations.every((v) => v.severity !== 'error'), violations };
}

export function emptyEventPipeline(): EventPipelineState {
  return { nodes: [], edges: [] };
}
