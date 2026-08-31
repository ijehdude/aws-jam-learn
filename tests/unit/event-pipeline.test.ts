import { describe, expect, it } from 'vitest';
import {
  DELIVERS_ONCE,
  NODE_ROLE,
  PRESERVES_ORDER,
  emptyEventPipeline,
  eventPipelineStateSchema,
  hasCycle,
  incoming,
  outgoing,
  pipelineTargetSchema,
  reachableFromProducers,
  validateEventPipeline,
  type EventPipelineState,
  type PipelineTarget,
} from '@/lib/canvas/event-pipeline';

const node = (id: string, kind: Parameters<typeof NODE_ROLE.producer extends never ? never : any>[0] | string, label = id) =>
  ({ id, kind, label }) as EventPipelineState['nodes'][number];
const edge = (from: string, to: string) => ({ id: `${from}->${to}`, from, to });

const workQueue: PipelineTarget = pipelineTargetSchema.parse({ semantics: 'work-queue', minConsumers: 1 });
const fanOut: PipelineTarget = pipelineTargetSchema.parse({
  semantics: 'fan-out',
  minConsumers: 2,
  requireBufferBeforeConsumer: true,
});
const ordered: PipelineTarget = pipelineTargetSchema.parse({ semantics: 'ordered', minConsumers: 1 });
const stream: PipelineTarget = pipelineTargetSchema.parse({ semantics: 'stream', minConsumers: 1 });

const codes = (state: EventPipelineState, target: PipelineTarget) =>
  validateEventPipeline(state, target).violations.map((v) => v.code);

/** producer → SQS → Lambda, with a DLQ. The canonical work queue. */
function workQueueDesign(): EventPipelineState {
  return {
    nodes: [
      node('p', 'producer'),
      node('q', 'sqs', 'orders queue'),
      node('c', 'lambda', 'order worker'),
      node('d', 'dlq', 'orders DLQ'),
    ],
    edges: [edge('p', 'q'), edge('q', 'c'), edge('q', 'd')],
  };
}

/** producer → SNS → two queues → two consumers. The canonical fan-out. */
function fanOutDesign(): EventPipelineState {
  return {
    nodes: [
      node('p', 'producer'),
      node('t', 'sns', 'order events topic'),
      node('q1', 'sqs', 'billing queue'),
      node('q2', 'sqs', 'analytics queue'),
      node('c1', 'lambda', 'billing worker'),
      node('c2', 'ecs', 'analytics worker'),
      node('d1', 'dlq', 'billing DLQ'),
      node('d2', 'dlq', 'analytics DLQ'),
    ],
    edges: [
      edge('p', 't'),
      edge('t', 'q1'),
      edge('t', 'q2'),
      edge('q1', 'c1'),
      edge('q2', 'c2'),
      edge('q1', 'd1'),
      edge('q2', 'd2'),
    ],
  };
}

describe('pipeline metadata', () => {
  it('classifies every node kind', () => {
    expect(NODE_ROLE.sqs).toBe('buffer');
    expect(NODE_ROLE.sns).toBe('router');
    expect(NODE_ROLE.lambda).toBe('consumer');
    expect(NODE_ROLE.producer).toBe('source');
  });

  it('knows which kinds deliver once and which preserve order', () => {
    expect(DELIVERS_ONCE.has('sqs')).toBe(true);
    expect(DELIVERS_ONCE.has('sns')).toBe(false);
    expect(PRESERVES_ORDER.has('sqs-fifo')).toBe(true);
    expect(PRESERVES_ORDER.has('kinesis')).toBe(true);
    expect(PRESERVES_ORDER.has('sqs')).toBe(false);
  });

  it('parses a state round-trip', () => {
    expect(() => eventPipelineStateSchema.parse(workQueueDesign())).not.toThrow();
  });
});

describe('graph helpers', () => {
  it('walks edges in both directions', () => {
    const state = fanOutDesign();
    expect(outgoing(state, 't').map((n) => n.id).sort()).toEqual(['q1', 'q2']);
    expect(incoming(state, 'c1').map((n) => n.id)).toEqual(['q1']);
    expect(outgoing(state, 'missing')).toEqual([]);
  });

  it('finds everything a producer feeds', () => {
    expect(reachableFromProducers(fanOutDesign()).size).toBe(8);
    expect(reachableFromProducers({ nodes: [node('x', 'sqs')], edges: [] }).size).toBe(0);
  });

  it('detects a cycle', () => {
    expect(hasCycle(workQueueDesign())).toBe(false);
    const looped = workQueueDesign();
    looped.edges.push(edge('c', 'q'));
    expect(hasCycle(looped)).toBe(true);
  });
});

describe('validateEventPipeline — work queue', () => {
  it('passes the canonical design with no violations', () => {
    const result = validateEventPipeline(workQueueDesign(), workQueue);
    expect(result.violations).toEqual([]);
    expect(result.passed).toBe(true);
  });

  it('reports an empty canvas', () => {
    const found = codes(emptyEventPipeline(), workQueue);
    expect(found).toEqual(expect.arrayContaining(['no-producer', 'no-consumer']));
  });

  it('catches a producer wired straight to a consumer', () => {
    const state: EventPipelineState = {
      nodes: [node('p', 'producer'), node('c', 'lambda')],
      edges: [edge('p', 'c')],
    };
    const violation = validateEventPipeline(state, workQueue).violations.find(
      (v) => v.code === 'work-queue-without-buffer',
    );
    expect(violation!.message).toMatch(/backpressure straight to the producer/);
  });

  it('catches a missing dead-letter queue', () => {
    const state = workQueueDesign();
    state.nodes = state.nodes.filter((n) => n.id !== 'd');
    state.edges = state.edges.filter((e) => e.to !== 'd');
    const violation = validateEventPipeline(state, workQueue).violations.find((v) => v.code === 'no-dlq');
    expect(violation!.message).toMatch(/silently, while blocking nothing and alerting no one/);
  });

  it('warns about a DLQ attached to nothing', () => {
    const state = workQueueDesign();
    state.edges = state.edges.filter((e) => e.to !== 'd');
    const found = validateEventPipeline(state, workQueue).violations;
    expect(found.find((v) => v.code === 'dlq-unattached')?.severity).toBe('warning');
  });

  it('warns when a router delivers straight to a consumer', () => {
    const state = workQueueDesign();
    state.nodes.push(node('t', 'sns'));
    state.nodes.push(node('c2', 'lambda'));
    state.edges.push(edge('p', 't'), edge('t', 'c2'));
    const violation = validateEventPipeline(state, workQueue).violations.find(
      (v) => v.code === 'router-without-buffer',
    );
    expect(violation?.severity).toBe('warning');
    expect(violation!.message).toMatch(/retried a fixed number of times and then lost/);
  });

  it('catches a cycle', () => {
    const state = workQueueDesign();
    state.edges.push(edge('c', 'q'));
    expect(codes(state, workQueue)).toContain('cycle');
  });

  it('catches an orphaned node', () => {
    const state = workQueueDesign();
    state.nodes.push(node('orphan', 'ecs', 'stray worker'));
    expect(codes(state, workQueue)).toContain('unreachable');
  });
});

describe('validateEventPipeline — fan-out', () => {
  it('passes the canonical topic-then-queue-per-consumer design', () => {
    const result = validateEventPipeline(fanOutDesign(), fanOut);
    expect(result.violations).toEqual([]);
    expect(result.passed).toBe(true);
  });

  it('catches several consumers competing behind one queue', () => {
    const state: EventPipelineState = {
      nodes: [
        node('p', 'producer'),
        node('q', 'sqs', 'events queue'),
        node('c1', 'lambda', 'billing'),
        node('c2', 'lambda', 'analytics'),
        node('d', 'dlq'),
      ],
      edges: [edge('p', 'q'), edge('q', 'c1'), edge('q', 'c2'), edge('q', 'd')],
    };
    const violation = validateEventPipeline(state, fanOut).violations.find(
      (v) => v.code === 'fan-out-through-queue',
    );
    expect(violation!.message).toMatch(/compete for messages rather than each receiving a copy/);
  });

  it('catches fan-out with nothing doing the copying', () => {
    const state: EventPipelineState = {
      nodes: [
        node('p', 'producer'),
        node('q1', 'sqs'),
        node('q2', 'sqs'),
        node('c1', 'lambda'),
        node('c2', 'lambda'),
        node('d1', 'dlq'),
        node('d2', 'dlq'),
      ],
      edges: [
        edge('p', 'q1'),
        edge('p', 'q2'),
        edge('q1', 'c1'),
        edge('q2', 'c2'),
        edge('q1', 'd1'),
        edge('q2', 'd2'),
      ],
    };
    // The producer publishing twice is not fan-out; it is two pipelines.
    expect(codes(state, fanOut)).toContain('fan-out-without-router');
  });

  it('requires a buffer in front of each consumer', () => {
    const state: EventPipelineState = {
      nodes: [
        node('p', 'producer'),
        node('t', 'sns'),
        node('c1', 'lambda'),
        node('c2', 'lambda'),
      ],
      edges: [edge('p', 't'), edge('t', 'c1'), edge('t', 'c2')],
    };
    const violation = validateEventPipeline(state, fanOut).violations.find(
      (v) => v.code === 'consumer-without-buffer',
    );
    expect(violation!.message).toMatch(/does not lose its events while the others carry on/);
  });

  it('counts consumers against the target', () => {
    const state = fanOutDesign();
    state.nodes = state.nodes.filter((n) => n.id !== 'c2');
    state.edges = state.edges.filter((e) => e.to !== 'c2');
    expect(codes(state, fanOut)).toContain('too-few-consumers');
  });
});

describe('validateEventPipeline — ordering and streams', () => {
  it('rejects a standard queue where order is required', () => {
    const found = codes(workQueueDesign(), ordered);
    expect(found).toContain('standard-queue-in-ordered-pipeline');
  });

  it('accepts a FIFO queue', () => {
    const state = workQueueDesign();
    state.nodes = state.nodes.map((n) => (n.id === 'q' ? { ...n, kind: 'sqs-fifo' as const } : n));
    const result = validateEventPipeline(state, ordered);
    expect(result.violations).toEqual([]);
  });

  it('warns that a standard SNS topic does not preserve order', () => {
    const state = fanOutDesign();
    state.nodes = state.nodes.map((n) =>
      n.kind === 'sqs' ? { ...n, kind: 'sqs-fifo' as const } : n,
    );
    const violation = validateEventPipeline(state, ordered).violations.find(
      (v) => v.code === 'standard-topic-in-ordered-pipeline',
    );
    expect(violation?.severity).toBe('warning');
  });

  it('reports when nothing guarantees order at all', () => {
    const state: EventPipelineState = {
      nodes: [node('p', 'producer'), node('t', 'eventbridge'), node('c', 'lambda')],
      edges: [edge('p', 't'), edge('t', 'c')],
    };
    expect(codes(state, ordered)).toContain('no-ordering-guarantee');
  });

  it('requires a replayable stream when the semantics say stream', () => {
    expect(codes(workQueueDesign(), stream)).toContain('no-stream');

    const withStream: EventPipelineState = {
      nodes: [node('p', 'producer'), node('k', 'kinesis'), node('c', 'lambda')],
      edges: [edge('p', 'k'), edge('k', 'c')],
    };
    // Kinesis has its own retry semantics, so no DLQ is demanded of it.
    expect(validateEventPipeline(withStream, stream).violations).toEqual([]);
  });
});
