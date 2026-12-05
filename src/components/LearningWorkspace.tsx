'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CornerDownLeft,
  Eye,
  RotateCcw,
} from 'lucide-react';
import { TUTORING_LIMITS } from '@/lib/tutor/concept-card';
import type {
  ResponseType,
  RunState,
  SolutionPayload,
  TutorApiResponse,
  VisualState,
} from '@/lib/tutor/schemas';
import { ArrayVisualization } from './ArrayVisualization';
import { BrandMark } from './BrandMark';
import { ConceptCard, PracticeProblemCard } from './ConceptAndProblem';
import { UnderstandingSummary } from './UnderstandingSummary';

interface ProviderStatusPayload {
  tutorName: string;
  available: boolean;
  configured: boolean;
  mode: 'gemini' | 'fallback';
  model: string | null;
  notice: string;
}

interface MessageItem {
  id: string;
  role: 'learner' | 'tutor';
  content: string;
  turnNumber: number;
  timestamp: string;
  responseType?: ResponseType;
  hintLevel?: number;
  responseSource?: 'gemini' | 'fallback';
}

interface LearningWorkspaceProps {
  onBackToOverview: () => void;
}

const INITIAL_VISUAL_STATE: VisualState = {
  low: 0,
  high: 8,
  mid: null,
  eliminatedIndices: [],
  foundIndex: null,
  verifiedStepsCount: 0,
  caption: 'Active search range: indices 0 to 8 (target: 31).',
};

function createFreshClientRunState(): RunState {
  return {
    runId: 'pending-init',
    turnCount: 0,
    hintCount: 0,
    clarificationUsed: false,
    completed: false,
    solutionRevealed: false,
    understandingLabel: null,
    summaryReason: null,
    nextStep: null,
    verifiedStepsCount: 0,
    history: [],
  };
}

function formatResponseTag(responseType?: ResponseType): {
  label: string;
  className: string;
} {
  switch (responseType) {
    case 'clarifying_question':
      return {
        label: 'Clarifying Question',
        className: 'border-[rgba(244,241,234,0.24)] bg-[#1a1d24] text-[#f4f1ea]',
      };
    case 'hint_1':
      return {
        label: 'Hint 1 / 2',
        className: 'border-[#e2a03f]/45 bg-[#e2a03f]/12 text-[#e2a03f]',
      };
    case 'hint_2':
      return {
        label: 'Hint 2 / 2',
        className: 'border-[#e2a03f]/55 bg-[#e2a03f]/18 text-[#ebb057]',
      };
    case 'redirect':
      return {
        label: 'Redirect',
        className: 'border-[rgba(244,241,234,0.16)] bg-[#1a1d24] text-[#b8b3a8]',
      };
    case 'summary':
      return {
        label: 'Assessment Complete',
        className: 'border-[#64a87b]/45 bg-[#64a87b]/15 text-[#98d3ab]',
      };
    case 'solution':
      return {
        label: 'Worked Solution',
        className: 'border-[#e2a03f]/45 bg-[#e2a03f]/12 text-[#e2a03f]',
      };
    default:
      return {
        label: 'Tutor',
        className: 'border-[rgba(244,241,234,0.16)] bg-[#1a1d24] text-[#b8b3a8]',
      };
  }
}

function formatCurrentTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function LearningWorkspace({ onBackToOverview }: LearningWorkspaceProps) {
  const [runEpoch, setRunEpoch] = useState(1);
  const [runState, setRunState] = useState<RunState>(createFreshClientRunState);
  const [stateToken, setStateToken] = useState<string | null>(null);
  const [visualState, setVisualState] = useState<VisualState>(INITIAL_VISUAL_STATE);
  const [solutionPayload, setSolutionPayload] = useState<SolutionPayload | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [composerText, setComposerText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [providerStatus, setProviderStatus] = useState<ProviderStatusPayload | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const summaryStartRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/tutor/status', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ProviderStatusPayload | null) => {
        if (data) setProviderStatus(data);
      })
      .catch(() => {
        // Ignore abort or transient status fetch errors
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (runState.completed && summaryStartRef.current) {
      summaryStartRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, isSubmitting, runState.completed]);

  const handleStartNewRun = () => {
    setRunEpoch((prev) => prev + 1);
    setRunState(createFreshClientRunState());
    setStateToken(null);
    setVisualState(INITIAL_VISUAL_STATE);
    setSolutionPayload(null);
    setMessages([]);
    setComposerText('');
    setErrorMessage(null);
    setFallbackNotice(null);
    setIsSubmitting(false);
    setTimeout(() => {
      textareaRef.current?.focus();
    }, 30);
  };

  const scrollToConcept = () => {
    const el = document.getElementById('concept-card');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const submitTurn = async (action: 'submit' | 'show_solution') => {
    if (
      isSubmitting ||
      runState.completed ||
      runState.turnCount >= TUTORING_LIMITS.maxTurns
    ) {
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    const outgoingMessage = action === 'show_solution' ? '' : composerText;
    const optimisticTurnNumber = runState.turnCount + 1;
    const optimisticLearnerText =
      action === 'show_solution'
        ? 'Show Solution requested'
        : outgoingMessage.trim().length > 0
          ? outgoingMessage.trim()
          : '(Empty submission)';

    const tempLearnerId = `learner-${runEpoch}-${optimisticTurnNumber}-${Date.now()}`;
    const timestamp = formatCurrentTime();

    setMessages((prev) => [
      ...prev,
      {
        id: tempLearnerId,
        role: 'learner',
        content: optimisticLearnerText,
        turnNumber: optimisticTurnNumber,
        timestamp,
      },
    ]);

    if (action === 'submit') {
      setComposerText('');
    }

    try {
      const response = await fetch('/api/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          message: outgoingMessage,
          ...(stateToken ? { stateToken } : {}),
        }),
      });

      const payload = (await response.json()) as TutorApiResponse & {
        error?: string;
        code?: string;
      };

      if (!response.ok) {
        setMessages((prev) => prev.filter((item) => item.id !== tempLearnerId));
        if (action === 'submit') {
          setComposerText(outgoingMessage);
        }
        setErrorMessage(
          payload.error ?? 'Unable to evaluate your response right now. Please try again.'
        );
        return;
      }

      const lastTutorTurn = [...payload.runState.history]
        .reverse()
        .find((entry) => entry.role === 'tutor');

      setRunState(payload.runState);
      setStateToken(payload.stateToken);
      setVisualState(payload.visualState);
      setSolutionPayload(payload.solutionPayload);
      setFallbackNotice(payload.fallbackNotice);

      if (lastTutorTurn) {
        setMessages((prev) => [
          ...prev,
          {
            id: `tutor-${runEpoch}-${lastTutorTurn.turnNumber}-${Date.now()}`,
            role: 'tutor',
            content: lastTutorTurn.content,
            turnNumber: lastTutorTurn.turnNumber,
            timestamp: formatCurrentTime(),
            responseType: lastTutorTurn.responseType,
            hintLevel: lastTutorTurn.hintLevel,
            responseSource: lastTutorTurn.responseSource,
          },
        ]);
      }
    } catch {
      setMessages((prev) => prev.filter((item) => item.id !== tempLearnerId));
      if (action === 'submit') {
        setComposerText(outgoingMessage);
      }
      setErrorMessage(
        'Network error while contacting the MINDSTEP tutor. Your turn was not consumed — please retry.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitTurn('submit');
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submitTurn('submit');
    }
  };

  const remainingTurns = Math.max(0, TUTORING_LIMITS.maxTurns - runState.turnCount);
  const showFallbackAlert =
    fallbackNotice !== null || providerStatus?.mode === 'fallback';

  return (
    <div className="min-h-screen flex flex-col bg-[#0c0d10] text-[#f4f1ea]">
      {/* Compact Instrument Header */}
      <header className="sticky top-0 z-20 border-b border-[rgba(244,241,234,0.09)] bg-[#0c0d10]/95">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToOverview}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-[rgba(244,241,234,0.14)] bg-[#13151a] px-2 sm:px-2.5 py-1 text-xs font-medium text-[#b8b3a8] hover:text-[#f4f1ea] hover:border-[rgba(244,241,234,0.28)] transition-colors cursor-pointer shrink-0"
              aria-label="Back to welcome screen"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Overview</span>
            </button>
            <BrandMark compact />
            <span className="hidden md:inline text-xs text-[#7c7a74] truncate">
              · Binary Search Study Instrument
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={scrollToConcept}
              className="lg:hidden inline-flex items-center gap-1.5 rounded-[4px] border border-[rgba(244,241,234,0.14)] bg-[#13151a] px-2.5 py-1 text-[11px] font-medium text-[#b8b3a8] hover:text-[#f4f1ea] cursor-pointer"
            >
              <BookOpen className="w-3 h-3 text-[#e2a03f]" aria-hidden="true" />
              <span>Notes</span>
            </button>

            {providerStatus && (
              <div
                className="hidden sm:inline-flex items-center gap-1.5 rounded-[4px] border border-[rgba(244,241,234,0.12)] bg-[#13151a] px-2.5 py-1 text-[11px] font-mono-tabular text-[#b8b3a8]"
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    providerStatus.mode === 'gemini' ? 'bg-[#64a87b]' : 'bg-[#e2a03f]'
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {providerStatus.mode === 'gemini'
                    ? `Gemini${providerStatus.model ? ` · ${providerStatus.model}` : ''}`
                    : 'Fallback Mode'}
                </span>
              </div>
            )}

            {(runState.turnCount > 0 || runState.completed) && (
              <button
                type="button"
                onClick={handleStartNewRun}
                className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#e2a03f]/45 bg-[#e2a03f]/12 hover:bg-[#e2a03f]/20 px-2.5 py-1 text-[11px] sm:text-xs font-medium text-[#e2a03f] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>New Run</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Responsive Instrument Layout (Single DOM copy: Array -> Tutor -> Notes on mobile; 7/5 split on desktop) */}
      <main className="flex-1 mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex flex-col lg:grid lg:grid-cols-12 gap-6 items-start">
          {/* Array Visualization Centerpiece */}
          <div className="w-full order-1 lg:order-none lg:col-start-1 lg:col-span-7 lg:row-start-1">
            <ArrayVisualization
              key={runEpoch}
              visualState={visualState}
              completed={runState.completed}
              solutionPayload={solutionPayload}
            />
          </div>

          {/* Personal Socratic Tutor Dialogue Panel */}
          <section
            aria-label="AI Tutor workspace"
            className="w-full order-2 lg:order-none lg:col-start-8 lg:col-span-5 lg:row-start-1 lg:row-span-2 surface-panel flex flex-col overflow-hidden lg:sticky lg:top-20 lg:max-h-[calc(100vh-6.5rem)]"
          >
            {/* Tutor Identity + Session Ledger */}
            <div className="border-b border-[rgba(244,241,234,0.09)] p-4 sm:p-5 space-y-4 bg-[#101216]">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="inline-block w-2 h-2 rounded-xs bg-[#e2a03f]" aria-hidden="true" />
                    <h1 className="font-editorial text-lg font-medium text-[#f4f1ea]">
                      MINDSTEP Socratic Tutor
                    </h1>
                  </div>
                  <p className="text-xs text-[#7c7a74]">
                    {runState.completed
                      ? 'Session concluded · Review your summary or start a fresh run'
                      : isSubmitting
                        ? 'Evaluating your reasoning against Binary Search invariants...'
                        : providerStatus?.mode === 'gemini'
                          ? 'Available · Grounded in the Binary Search Concept Card'
                          : 'Available · Temporary rule-based fallback ready'}
                  </p>
                </div>
              </div>

              {/* Precision 3-Turn / 2-Hint / 1-Clarification Ledger */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="surface-elevated px-3 py-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#7c7a74] font-medium">Turns</span>
                    <span
                      data-testid="turn-counter"
                      className="font-mono-tabular font-semibold text-[#f4f1ea]"
                    >
                      {runState.turnCount} / {TUTORING_LIMITS.maxTurns}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1" aria-hidden="true">
                    {[1, 2, 3].map((step) => (
                      <div
                        key={step}
                        className={`h-1 rounded-[1px] transition-colors duration-200 ${
                          runState.turnCount >= step
                            ? 'bg-[#e2a03f]'
                            : 'bg-[rgba(244,241,234,0.09)]'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="surface-elevated px-3 py-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#7c7a74] font-medium">Hints</span>
                    <span
                      data-testid="hint-counter"
                      className="font-mono-tabular font-semibold text-[#f4f1ea]"
                    >
                      {runState.hintCount} / {TUTORING_LIMITS.maxHints}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1" aria-hidden="true">
                    {[1, 2].map((hint) => (
                      <div
                        key={hint}
                        className={`h-1 rounded-[1px] transition-colors duration-200 ${
                          runState.hintCount >= hint
                            ? 'bg-[#f4f1ea]'
                            : 'bg-[rgba(244,241,234,0.09)]'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="surface-elevated px-3 py-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#7c7a74] font-medium">Clarify</span>
                    <span
                      data-testid="clarification-counter"
                      className="font-mono-tabular font-semibold text-[#f4f1ea]"
                    >
                      {runState.clarificationUsed ? '1' : '0'} / {TUTORING_LIMITS.maxClarifications}
                    </span>
                  </div>
                  <div
                    className="h-1 rounded-[1px] bg-[rgba(244,241,234,0.09)] overflow-hidden"
                    aria-hidden="true"
                  >
                    <div
                      className={`h-full transition-all duration-200 ${
                        runState.clarificationUsed
                          ? 'w-full bg-[#b8b3a8]'
                          : 'w-0 bg-[#b8b3a8]'
                      }`}
                    />
                  </div>
                </div>
              </div>

              {showFallbackAlert && (
                <div
                  role="status"
                  className="rounded-[5px] border border-[#e2a03f]/35 bg-[#e2a03f]/10 px-3 py-2 flex items-start gap-2.5 text-xs text-[#f4f1ea]/90"
                >
                  <AlertTriangle
                    className="w-4 h-4 shrink-0 mt-0.5 text-[#e2a03f]"
                    aria-hidden="true"
                  />
                  <div>
                    <span className="font-semibold text-[#e2a03f]">
                      Temporary Rule-Based Fallback Active:{' '}
                    </span>
                    <span className="text-[#b8b3a8]">
                      {fallbackNotice ??
                        providerStatus?.notice ??
                        'Live Gemini AI is unavailable, so deterministic concept-grounded evaluation is temporarily handling turns.'}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Editorial Dialogue Stream (Scholarly Journal Style, not ChatGPT bubbles) */}
            <div
              role="log"
              aria-live="polite"
              aria-label="Tutoring conversation"
              className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 min-h-[260px]"
            >
              {messages.length === 0 ? (
                <div className="border border-dashed border-[rgba(244,241,234,0.14)] rounded-[6px] p-5 space-y-2 my-2 bg-[#0f1014]">
                  <p className="font-editorial text-base text-[#f4f1ea]">
                    Begin with your reasoning
                  </p>
                  <p className="text-xs sm:text-sm text-[#b8b3a8] leading-[1.6]">
                    Walk through how Binary Search locates{' '}
                    <span className="font-mono-tabular text-[#e2a03f] font-semibold">
                      31
                    </span>{' '}
                    in the sorted array. Include your starting boundaries, middle
                    elements checked, boundary updates, final index, and inspection count.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[rgba(244,241,234,0.08)]">
                  {messages.map((msg) => {
                    if (msg.role === 'learner') {
                      return (
                        <article
                          key={msg.id}
                          className="py-3.5 first:pt-0 animate-appear"
                        >
                          <div className="border-l-2 border-[rgba(244,241,234,0.28)] pl-3.5 space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular uppercase tracking-wider text-[#7c7a74]">
                              <span>Learner · Turn 0{msg.turnNumber}</span>
                              <span>{msg.timestamp}</span>
                            </div>
                            <p className="text-sm text-[#f4f1ea] whitespace-pre-wrap leading-[1.65] break-words">
                              {msg.content}
                            </p>
                          </div>
                        </article>
                      );
                    }

                    const tag = formatResponseTag(msg.responseType);
                    return (
                      <article
                        key={msg.id}
                        className="py-4 first:pt-0 animate-appear"
                      >
                        <div className="border-l-2 border-[#e2a03f] pl-3.5 space-y-2">
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="font-mono-tabular uppercase tracking-wider font-semibold text-[#e2a03f]">
                              MINDSTEP Tutor
                            </span>
                            <span
                              className={`rounded-[3px] border px-1.5 py-0.5 text-[10px] font-medium ${tag.className}`}
                            >
                              {tag.label}
                            </span>
                            {msg.responseSource === 'fallback' && (
                              <span className="rounded-[3px] border border-[#e2a03f]/30 bg-[#e2a03f]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#e2a03f]">
                                Temporary Fallback
                              </span>
                            )}
                            <span className="font-mono-tabular text-[#7c7a74] ml-auto">
                              {msg.timestamp}
                            </span>
                          </div>
                          <p className="text-sm text-[#e8e4da] whitespace-pre-wrap leading-[1.68] break-words">
                            {msg.content}
                          </p>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {isSubmitting && (
                <div
                  className="border-l-2 border-[#e2a03f]/50 pl-3.5 py-1 inline-flex items-center gap-2.5"
                  aria-label="Tutor is evaluating"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#e2a03f] animate-pulse" />
                  <span className="text-xs font-mono-tabular text-[#b8b3a8]">
                    Evaluating reasoning...
                  </span>
                </div>
              )}

              {runState.completed &&
                runState.understandingLabel &&
                runState.summaryReason &&
                runState.nextStep && (
                  <div ref={summaryStartRef} className="scroll-mt-4">
                    <UnderstandingSummary
                      understandingLabel={runState.understandingLabel}
                      summaryReason={runState.summaryReason}
                      nextStep={runState.nextStep}
                      solutionPayload={solutionPayload}
                      solutionRevealed={runState.solutionRevealed}
                      onStartNewRun={handleStartNewRun}
                    />
                  </div>
                )}

              <div ref={chatEndRef} />
            </div>

            {/* Composer & Controls */}
            <form
              onSubmit={handleFormSubmit}
              className="border-t border-[rgba(244,241,234,0.09)] bg-[#101216] p-4 sm:p-5 space-y-3"
            >
              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-[4px] border border-[#d97777]/45 bg-[#d97777]/10 px-3 py-2 text-xs text-[#f2b8b8]"
                >
                  {errorMessage}
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="learner-explanation"
                    className="text-xs font-medium text-[#b8b3a8]"
                  >
                    Your Binary Search explanation
                  </label>
                  <span className="text-[11px] font-mono-tabular text-[#7c7a74]">
                    {runState.completed
                      ? 'Run closed'
                      : remainingTurns === 1
                        ? 'Final turn (3 / 3)'
                        : `${remainingTurns} turns remaining`}
                  </span>
                </div>

                <textarea
                  ref={textareaRef}
                  id="learner-explanation"
                  name="learnerExplanation"
                  rows={3}
                  value={composerText}
                  onChange={(e) => setComposerText(e.target.value)}
                  onKeyDown={handleTextareaKeyDown}
                  disabled={runState.completed || isSubmitting}
                  maxLength={TUTORING_LIMITS.maxInputLength}
                  placeholder={
                    runState.completed
                      ? 'Session complete. Click "Start New Run" above to begin a fresh attempt.'
                      : 'State initial low & high, each mid index and value, boundary updates, final index, and total middle checks...'
                  }
                  className="w-full rounded-[5px] border border-[rgba(244,241,234,0.16)] bg-[#0c0d10] px-3.5 py-2.5 text-sm text-[#f4f1ea] placeholder:text-[#5b5954] focus:outline-none focus:border-[#e2a03f] transition-colors disabled:opacity-45 disabled:cursor-not-allowed resize-y min-h-[88px]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] text-[#7c7a74]">
                  Enter submits · Every submission consumes 1 turn
                </p>

                <div className="flex flex-wrap items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => void submitTurn('show_solution')}
                    disabled={runState.completed || isSubmitting}
                    className="inline-flex items-center gap-1.5 rounded-[5px] border border-[rgba(244,241,234,0.18)] bg-[#13151a] hover:border-[rgba(244,241,234,0.34)] px-3.5 py-2 text-xs font-medium text-[#f4f1ea] transition-colors disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e2a03f] cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#b8b3a8]" aria-hidden="true" />
                    <span>Show Solution</span>
                  </button>

                  <button
                    type="submit"
                    disabled={runState.completed || isSubmitting}
                    className="inline-flex items-center gap-1.5 rounded-[5px] bg-[#e2a03f] hover:bg-[#ebb057] active:bg-[#d39234] px-4 py-2 text-xs font-semibold text-[#0c0d10] transition-colors disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e2a03f] cursor-pointer"
                  >
                    <span>Submit Answer</span>
                    <CornerDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </form>
          </section>

          {/* Practice Problem & Concept Card (below Array on desktop, below Tutor on mobile — single DOM instance) */}
          <div className="w-full space-y-6 order-3 lg:order-none lg:col-start-1 lg:col-span-7 lg:row-start-2">
            <PracticeProblemCard />
            <ConceptCard />
          </div>
        </div>
      </main>
    </div>
  );
}
