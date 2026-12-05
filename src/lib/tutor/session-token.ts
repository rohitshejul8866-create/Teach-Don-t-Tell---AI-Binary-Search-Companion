import crypto from 'node:crypto';
import { RunStateSchema, type RunState } from './schemas';

const GLOBAL_KEY = '__mindstep_ephemeral_secret__';
const TURN_TRACKER_KEY = '__mindstep_turn_tracker__';

function getSessionSecret(): string {
  const configured = process.env.MINDSTEP_SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (process.env.NODE_ENV === 'test') {
    return 'mindstep-deterministic-test-secret-key-do-not-use-in-prod';
  }
  const g = globalThis as Record<string, unknown>;
  if (typeof g[GLOBAL_KEY] !== 'string') {
    g[GLOBAL_KEY] = crypto.randomBytes(32).toString('hex');
  }
  return g[GLOBAL_KEY] as string;
}

function getTurnTracker(): Map<string, number> {
  const g = globalThis as Record<string, unknown>;
  if (!(g[TURN_TRACKER_KEY] instanceof Map)) {
    g[TURN_TRACKER_KEY] = new Map<string, number>();
  }
  return g[TURN_TRACKER_KEY] as Map<string, number>;
}

function recordTurnProgress(runId: string, turnCount: number): void {
  const tracker = getTurnTracker();
  if (tracker.size >= 5000) {
    const oldestKey = tracker.keys().next().value;
    if (oldestKey) tracker.delete(oldestKey);
  }
  tracker.set(runId, turnCount);
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');
}

export function signRunState(runState: RunState): string {
  const payload = JSON.stringify(runState);
  const encodedPayload = Buffer.from(payload, 'utf8').toString('base64url');
  const signature = signPayload(encodedPayload);
  recordTurnProgress(runState.runId, runState.turnCount);
  return `${encodedPayload}.${signature}`;
}

export class InvalidSessionTokenError extends Error {
  readonly code = 'INVALID_SESSION_TOKEN';
  constructor(message: string) {
    super(message);
    this.name = 'InvalidSessionTokenError';
  }
}

export function verifyRunStateToken(token: string): RunState {
  const parts = token.split('.');
  if (parts.length !== 2) {
    throw new InvalidSessionTokenError('Malformed session token.');
  }
  const [encodedPayload, providedSignature] = parts;
  if (!encodedPayload || !providedSignature) {
    throw new InvalidSessionTokenError('Incomplete session token.');
  }

  const expectedSignature = signPayload(encodedPayload);
  const providedBuf = Buffer.from(providedSignature, 'utf8');
  const expectedBuf = Buffer.from(expectedSignature, 'utf8');

  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    throw new InvalidSessionTokenError('Session token verification failed.');
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
  } catch {
    throw new InvalidSessionTokenError('Session token payload is unreadable.');
  }

  const result = RunStateSchema.safeParse(parsedJson);
  if (!result.success) {
    throw new InvalidSessionTokenError('Session token state schema mismatch.');
  }

  const state = result.data;
  const highestSeen = getTurnTracker().get(state.runId);
  if (highestSeen !== undefined && state.turnCount < highestSeen) {
    throw new InvalidSessionTokenError('Stale session token replay detected.');
  }

  return state;
}

export function clearTurnTrackerForTests(): void {
  getTurnTracker().clear();
}
