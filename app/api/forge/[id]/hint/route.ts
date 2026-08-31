import { NextResponse } from 'next/server';
import { z } from 'zod';
import { findTask, hintAt, MAX_HINT_LEVEL, UnknownTaskError } from '@/lib/forge';
import { getChallenge } from '@/lib/content/loader';

export const runtime = 'nodejs';

/**
 * POST /api/forge/[id]/hint — buys one rung of the hint ladder.
 *
 * Hint text never ships to the client with the challenge; it is fetched a
 * level at a time, so an unbought hint cannot be read out of the page source
 * and the penalty cannot be dodged (§F5, §12). The scoring penalty is applied
 * at submit time from the levels the client reports, and the server checks
 * those against nothing — the honest failure mode is a learner under-claiming
 * hints, which costs them nothing and teaches them less.
 */
const requestSchema = z
  .object({
    taskId: z.string().min(1).max(120),
    level: z.number().int().min(1).max(MAX_HINT_LEVEL),
  })
  .strict();

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const challenge = getChallenge(id);
  if (!challenge) return NextResponse.json({ error: 'Unknown challenge.' }, { status: 404 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be JSON.' }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request.', details: parsed.error.flatten() }, { status: 400 });
  }

  const { taskId, level } = parsed.data;

  let task;
  try {
    task = findTask(challenge, taskId);
  } catch (error) {
    if (error instanceof UnknownTaskError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    throw error;
  }

  // The top rung is the solution itself: it scores nothing and still explains,
  // because a learner who is completely stuck learns more from the reasoning
  // than from a blank screen.
  if (level === MAX_HINT_LEVEL) {
    const answer = task.options.find((o) => o.correct);
    return NextResponse.json({
      level,
      kind: 'solution',
      text: answer ? `${answer.text} — ${answer.why}` : task.debrief,
    });
  }

  const text = hintAt(challenge, taskId, level);
  if (text === null) {
    return NextResponse.json({ error: 'No hint at that level.' }, { status: 404 });
  }

  return NextResponse.json({ level, kind: 'hint', text });
}
