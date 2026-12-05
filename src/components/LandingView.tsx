'use client';

import React, { useState } from 'react';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { BrandMark } from './BrandMark';

interface LandingViewProps {
  onStartLearning: () => void;
}

const PROGRESSION_STAGES = [
  {
    step: '01',
    label: 'Initial Trace',
    caption: 'State your mental model openly before any hints.',
    rangeStart: 0,
    rangeEnd: 8,
    focusIndex: 4,
    note: 'Turn 1 evaluates how you initialise boundaries and locate the midpoint.',
  },
  {
    step: '02',
    label: 'Guided Hint',
    caption: 'When a step slips, a calibrated hint narrows the gap.',
    rangeStart: 5,
    rangeEnd: 8,
    focusIndex: 6,
    note: 'Up to 2 progressive hints nudge your trace without revealing the solution.',
  },
  {
    step: '03',
    label: 'Verified Insight',
    caption: 'Confirm every invariant and earn an honest next step.',
    rangeStart: 5,
    rangeEnd: 5,
    focusIndex: 5,
    note: 'Concludes with an evidence-based understanding label and one extension.',
  },
] as const;

const PEDAGOGY_ROWS = [
  {
    num: '01',
    title: 'Explain rather than guess',
    detail:
      'Instead of choosing A, B, or C, you write out how Binary Search narrows the search interval—covering initial bounds, middle checks, updates, and total inspections.',
  },
  {
    num: '02',
    title: 'Bounded three-turn discipline',
    detail:
      'Every session is deliberately constrained to three turns, at most two progressive hints, and at most one neutral clarification—creating focus without passive hand-holding.',
  },
  {
    num: '03',
    title: 'Evidence-based assessment',
    detail:
      'At completion, MINDSTEP maps your observed reasoning to one clear standing—Demonstrated Understanding, Developing, or Getting Started—paired with one next step.',
  },
] as const;

export function LandingView({ onStartLearning }: LandingViewProps) {
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const activeStage = PROGRESSION_STAGES[activeStageIdx];

  const scrollToExperience = () => {
    const el = document.getElementById('explore-experience');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0c0d10] text-[#f4f1ea]">
      {/* Compact Editorial Masthead */}
      <header className="border-b border-[rgba(244,241,234,0.09)] bg-[#0c0d10]/95 sticky top-0 z-20">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <BrandMark />

          <div className="flex items-center gap-6">
            <span className="hidden md:inline text-xs tracking-wide text-[#7c7a74]">
              Understand the why. Own the how.
            </span>
            <button
              type="button"
              onClick={onStartLearning}
              className="text-xs font-medium tracking-wide text-[#f4f1ea] hover:text-[#e2a03f] transition-colors cursor-pointer"
            >
              Open Workspace →
            </button>
          </div>
        </div>
      </header>

      {/* Main Editorial Hero */}
      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-5 sm:px-8 pt-14 pb-16 sm:pt-20 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
            <div className="lg:col-span-7 space-y-7">
              <div className="flex items-center gap-3 text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#b8b3a8]">
                <span className="inline-block w-2 h-2 rounded-xs bg-[#e2a03f]" aria-hidden="true" />
                <span>Socratic Learning Instrument · Binary Search</span>
              </div>

              <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[3.5rem] font-medium tracking-[-0.025em] leading-[1.08] text-[#f4f1ea]">
                Think deeper.
                <br />
                Understand better.
              </h1>

              <p className="text-base sm:text-lg text-[#b8b3a8] leading-[1.65] max-w-xl">
                Learning isn&apos;t about getting the right answer. It&apos;s about
                discovering why it&apos;s right.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={onStartLearning}
                  className="inline-flex items-center gap-2.5 rounded-[6px] bg-[#e2a03f] hover:bg-[#ebb057] active:bg-[#d39234] px-6 py-3 text-sm font-semibold text-[#0c0d10] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e2a03f] cursor-pointer"
                >
                  <span>Start Learning</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={scrollToExperience}
                  className="inline-flex items-center gap-2 rounded-[6px] border border-[rgba(244,241,234,0.18)] hover:border-[rgba(244,241,234,0.36)] bg-transparent px-5 py-3 text-sm font-medium text-[#f4f1ea] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e2a03f] cursor-pointer"
                >
                  <span>Explore the Experience</span>
                  <ArrowDown className="w-3.5 h-3.5 text-[#b8b3a8]" aria-hidden="true" />
                </button>
              </div>

              <p className="text-xs text-[#7c7a74] pt-1">
                No account required · Three structured turns · Grounded strictly in the Concept Card
              </p>
            </div>

            {/* Custom Progressive Learning Visual Plate */}
            <div className="lg:col-span-5">
              <div className="surface-panel p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-[rgba(244,241,234,0.09)] pb-3.5">
                  <div>
                    <p className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#7c7a74]">
                      Progressive Narrowing
                    </p>
                    <p className="text-sm font-medium text-[#f4f1ea] mt-0.5">
                      How reasoning converges
                    </p>
                  </div>
                  <span className="font-mono-tabular text-xs text-[#e2a03f]">
                    Stage {activeStage.step} / 03
                  </span>
                </div>

                {/* Stage selector tabs */}
                <div className="grid grid-cols-3 gap-1.5" role="tablist" aria-label="Progressive learning stages">
                  {PROGRESSION_STAGES.map((stage, idx) => {
                    const selected = idx === activeStageIdx;
                    return (
                      <button
                        key={stage.step}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setActiveStageIdx(idx)}
                        className={`rounded-[5px] border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#e2a03f]/60 bg-[#e2a03f]/10 text-[#f4f1ea]'
                            : 'border-[rgba(244,241,234,0.09)] bg-[#0c0d10]/60 text-[#7c7a74] hover:text-[#b8b3a8] hover:border-[rgba(244,241,234,0.18)]'
                        }`}
                      >
                        <span className="block text-[10px] font-mono-tabular text-[#e2a03f]">
                          {stage.step}
                        </span>
                        <span className="block text-[11px] sm:text-xs font-medium mt-0.5 leading-tight">
                          {stage.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Tactile interval diagram */}
                <div className="space-y-2.5 py-2">
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#7c7a74]">
                    <span>Active span</span>
                    <span className="text-[#f4f1ea]">
                      [{activeStage.rangeStart} … {activeStage.rangeEnd}]
                    </span>
                  </div>

                  <div className="grid grid-cols-9 gap-1">
                    {Array.from({ length: 9 }, (_, index) => {
                      const inSpan =
                        index >= activeStage.rangeStart &&
                        index <= activeStage.rangeEnd;
                      const isFocus = index === activeStage.focusIndex;
                      const isFinal = activeStageIdx === 2 && isFocus;

                      return (
                        <div key={index} className="flex flex-col items-center gap-1.5">
                          <div
                            className={`w-full h-9 rounded-[4px] border flex items-center justify-center font-mono-tabular text-xs transition-all duration-200 ${
                              isFinal
                                ? 'border-[#64a87b] bg-[#64a87b]/15 text-[#f4f1ea] font-semibold'
                                : isFocus
                                  ? 'border-[#e2a03f] bg-[#e2a03f]/15 text-[#e2a03f] font-semibold'
                                  : inSpan
                                    ? 'border-[rgba(244,241,234,0.22)] bg-[#1a1d24] text-[#b8b3a8]'
                                    : 'border-[rgba(244,241,234,0.06)] bg-[#090a0c] text-[#494844]'
                            }`}
                          >
                            {index}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-[rgba(244,241,234,0.09)] pt-3.5 space-y-1">
                  <p className="text-xs font-medium text-[#f4f1ea]">
                    {activeStage.caption}
                  </p>
                  <p className="text-xs text-[#b8b3a8] leading-relaxed">
                    {activeStage.note}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Below-the-fold Experience Specification */}
        <section
          id="explore-experience"
          aria-label="Explore the learning experience"
          className="border-t border-[rgba(244,241,234,0.09)] bg-[#0f1014]"
        >
          <div className="mx-auto max-w-6xl px-5 sm:px-8 py-16 sm:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div className="lg:col-span-4 space-y-3">
                <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#e2a03f]">
                  The Method
                </p>
                <h2 className="font-editorial text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-[#f4f1ea] leading-snug">
                  A study instrument, not an answer machine.
                </h2>
                <p className="text-sm text-[#b8b3a8] leading-relaxed">
                  Every interaction pairs an always-visible sorted array with a
                  disciplined Socratic dialogue.
                </p>
              </div>

              <div className="lg:col-span-8 divide-y divide-[rgba(244,241,234,0.09)] border-y border-[rgba(244,241,234,0.09)]">
                {PEDAGOGY_ROWS.map((row) => (
                  <div
                    key={row.num}
                    className="py-5 sm:py-6 grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6 items-baseline"
                  >
                    <div className="sm:col-span-1 font-mono-tabular text-xs text-[#e2a03f]">
                      {row.num}
                    </div>
                    <h3 className="sm:col-span-4 text-sm font-semibold text-[#f4f1ea]">
                      {row.title}
                    </h3>
                    <p className="sm:col-span-7 text-sm text-[#b8b3a8] leading-relaxed">
                      {row.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-10 flex flex-wrap items-center justify-between gap-4 pt-2">
              <p className="text-xs text-[#7c7a74]">
                Topic 01 · Binary Search on a Sorted Array (9 elements, target 31)
              </p>
              <button
                type="button"
                onClick={onStartLearning}
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#e2a03f] hover:text-[#ebb057] transition-colors cursor-pointer"
              >
                <span>Begin Practice Session</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
