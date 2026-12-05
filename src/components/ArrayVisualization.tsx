'use client';

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PRACTICE_PROBLEM } from '@/lib/tutor/concept-card';
import type { SolutionPayload, VisualState } from '@/lib/tutor/schemas';

interface ArrayVisualizationProps {
  visualState: VisualState;
  completed: boolean;
  solutionPayload: SolutionPayload | null;
}

interface PlaybackStep {
  label: string;
  low: number;
  high: number;
  mid: number | null;
  eliminatedIndices: number[];
  foundIndex: number | null;
  caption: string;
}

function buildPlaybackSteps(solution: SolutionPayload): PlaybackStep[] {
  const steps: PlaybackStep[] = [
    {
      label: 'Initial',
      low: 0,
      high: 8,
      mid: null,
      eliminatedIndices: [],
      foundIndex: null,
      caption: 'Initial search range: low = 0, high = 8.',
    },
  ];

  const eliminated = new Set<number>();
  for (const row of solution.trace) {
    const isFound = row.arrayMid === solution.finalResult.target;
    steps.push({
      label: `Iter ${row.iteration}`,
      low: row.low,
      high: row.high,
      mid: row.mid,
      eliminatedIndices: [...eliminated],
      foundIndex: isFound ? row.mid : null,
      caption: `Iteration ${row.iteration}: low = ${row.low}, high = ${row.high}, mid = ${row.mid} (array[${row.mid}] = ${row.arrayMid}). ${row.decision}.`,
    });

    if (!isFound) {
      if (row.arrayMid < solution.finalResult.target) {
        for (let i = row.low; i <= row.mid; i++) eliminated.add(i);
      } else {
        for (let i = row.mid; i <= row.high; i++) eliminated.add(i);
      }
    }
  }

  return steps;
}

export function ArrayVisualization({
  visualState,
  completed,
  solutionPayload,
}: ArrayVisualizationProps) {
  const [selectedStepIdx, setSelectedStepIdx] = useState<number | null>(null);

  const playbackSteps =
    completed && solutionPayload ? buildPlaybackSteps(solutionPayload) : null;

  const activePlayback =
    playbackSteps && selectedStepIdx !== null
      ? playbackSteps[Math.min(selectedStepIdx, playbackSteps.length - 1)]
      : null;

  const displayLow = activePlayback ? activePlayback.low : visualState.low;
  const displayHigh = activePlayback ? activePlayback.high : visualState.high;
  const displayMid = activePlayback ? activePlayback.mid : visualState.mid;
  const displayEliminated = new Set(
    activePlayback ? activePlayback.eliminatedIndices : visualState.eliminatedIndices
  );
  const displayFound = activePlayback
    ? activePlayback.foundIndex
    : visualState.foundIndex;
  const displayCaption = activePlayback ? activePlayback.caption : visualState.caption;

  return (
    <section
      aria-label="Sorted array visualization"
      className="surface-panel p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[rgba(244,241,234,0.09)] pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#7c7a74]">
              Array Instrument · 9 Elements · Zero-Indexed
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#f4f1ea] leading-snug">
            {displayCaption}
          </p>
        </div>

        <div className="inline-flex items-center gap-2.5 rounded-[5px] border border-[#e2a03f]/40 bg-[#e2a03f]/10 px-3 py-1.5 shrink-0">
          <span className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#b8b3a8]">
            Target
          </span>
          <span className="text-base font-bold font-mono-tabular text-[#e2a03f]">
            {PRACTICE_PROBLEM.target}
          </span>
        </div>
      </div>

      {/* Centerpiece 9-element array grid */}
      <div className="grid grid-cols-9 gap-1 sm:gap-2 pt-1">
        {PRACTICE_PROBLEM.array.map((value, index) => {
          const isFound = displayFound === index;
          const isMid = displayMid === index && !isFound;
          const isEliminated = displayEliminated.has(index) && !isFound && !isMid;
          const inRange = index >= displayLow && index <= displayHigh && !isEliminated;

          const isLow = displayLow === index;
          const isHigh = displayHigh === index;

          let cellClasses =
            'border-[rgba(244,241,234,0.18)] bg-[#1a1d24] text-[#f4f1ea]';
          if (isFound) {
            cellClasses =
              'border-[#64a87b] bg-[#64a87b]/15 text-[#f4f1ea] shadow-[0_0_0_1px_rgba(100,168,123,0.35)]';
          } else if (isMid) {
            cellClasses =
              'border-[#e2a03f] bg-[#e2a03f]/12 text-[#f4f1ea] shadow-[0_0_0_1px_rgba(226,160,63,0.3)]';
          } else if (isEliminated) {
            cellClasses =
              'border-[rgba(244,241,234,0.06)] bg-[#090a0c] text-[#494844]';
          } else if (inRange) {
            cellClasses =
              'border-[rgba(244,241,234,0.22)] bg-[#1a1d24] text-[#f4f1ea]';
          }

          return (
            <div key={index} className="flex flex-col items-center gap-1.5 min-w-0">
              {/* Top role pointer */}
              <div className="h-4 flex items-center justify-center">
                {isFound ? (
                  <span className="rounded-[3px] px-1 py-0.5 text-[9px] font-mono-tabular font-semibold uppercase tracking-wider bg-[#64a87b]/20 text-[#86cb9d] border border-[#64a87b]/40">
                    Found
                  </span>
                ) : isMid ? (
                  <span className="rounded-[3px] px-1 py-0.5 text-[9px] font-mono-tabular font-semibold uppercase tracking-wider bg-[#e2a03f]/15 text-[#e2a03f] border border-[#e2a03f]/40">
                    Mid
                  </span>
                ) : (
                  <span className="sr-only">
                    {inRange ? 'In range' : 'Eliminated'}
                  </span>
                )}
              </div>

              {/* Array cell block */}
              <div
                className={`w-full h-11 sm:h-14 lg:h-15 rounded-[5px] border flex items-center justify-center font-mono-tabular text-xs sm:text-base font-semibold transition-all duration-200 ${cellClasses}`}
                aria-label={`Index ${index}, value ${value}${
                  isFound
                    ? ', target found'
                    : isMid
                      ? ', current middle'
                      : isEliminated
                        ? ', eliminated'
                        : ', in current search range'
                }`}
              >
                <span className={isEliminated ? 'line-through decoration-[#494844]' : ''}>
                  {value}
                </span>
              </div>

              {/* Zero-based index label */}
              <span
                className={`text-[10px] sm:text-xs font-mono-tabular ${
                  isFound
                    ? 'text-[#86cb9d] font-semibold'
                    : isMid
                      ? 'text-[#e2a03f] font-semibold'
                      : isEliminated
                        ? 'text-[#494844]'
                        : 'text-[#7c7a74]'
                }`}
              >
                {index}
              </span>

              {/* Bottom boundary markers */}
              <div className="h-4 flex items-center justify-center">
                {isLow && isHigh ? (
                  <span className="text-[9px] sm:text-[10px] font-mono-tabular text-[#e2a03f] font-semibold">
                    L,H
                  </span>
                ) : isLow ? (
                  <span className="text-[9px] sm:text-[10px] font-mono-tabular text-[#f4f1ea] font-medium">
                    low
                  </span>
                ) : isHigh ? (
                  <span className="text-[9px] sm:text-[10px] font-mono-tabular text-[#f4f1ea] font-medium">
                    high
                  </span>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {/* State Legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 border-t border-[rgba(244,241,234,0.09)] text-[11px] text-[#7c7a74]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-[2px] border border-[rgba(244,241,234,0.28)] bg-[#1a1d24]" />
          Active range
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-[2px] border border-[#e2a03f] bg-[#e2a03f]/20" />
          Middle (mid)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-[2px] border border-[rgba(244,241,234,0.08)] bg-[#090a0c]" />
          Eliminated
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-[2px] border border-[#64a87b] bg-[#64a87b]/25" />
          Target found
        </span>
      </div>

      {/* Permitted post-completion trace stepper */}
      {playbackSteps && (
        <div className="pt-3 border-t border-[rgba(244,241,234,0.09)] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#e2a03f]">
              Step-by-Step Trace Playback
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  const curr = selectedStepIdx ?? playbackSteps.length - 1;
                  setSelectedStepIdx(Math.max(0, curr - 1));
                }}
                disabled={(selectedStepIdx ?? playbackSteps.length - 1) <= 0}
                className="rounded-[4px] border border-[rgba(244,241,234,0.14)] bg-[#1a1d24] p-1 text-[#b8b3a8] hover:text-[#f4f1ea] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                aria-label="Previous trace step"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const curr = selectedStepIdx ?? playbackSteps.length - 1;
                  setSelectedStepIdx(Math.min(playbackSteps.length - 1, curr + 1));
                }}
                disabled={
                  (selectedStepIdx ?? playbackSteps.length - 1) >=
                  playbackSteps.length - 1
                }
                className="rounded-[4px] border border-[rgba(244,241,234,0.14)] bg-[#1a1d24] p-1 text-[#b8b3a8] hover:text-[#f4f1ea] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                aria-label="Next trace step"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {playbackSteps.map((step, idx) => {
              const currentIdx = selectedStepIdx ?? playbackSteps.length - 1;
              const isSelected = idx === currentIdx;
              return (
                <button
                  key={step.label}
                  type="button"
                  onClick={() => setSelectedStepIdx(idx)}
                  className={`rounded-[4px] px-2.5 py-1 text-xs font-mono-tabular transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#e2a03f] text-[#0c0d10] font-semibold border border-[#e2a03f]'
                      : 'bg-[#1a1d24] text-[#b8b3a8] border border-[rgba(244,241,234,0.12)] hover:text-[#f4f1ea] hover:border-[rgba(244,241,234,0.25)]'
                  }`}
                >
                  {step.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
