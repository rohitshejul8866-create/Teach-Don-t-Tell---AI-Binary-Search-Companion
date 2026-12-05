'use client';

import React, { useState } from 'react';
import { Check, Copy, RotateCcw } from 'lucide-react';
import type { SolutionPayload, UnderstandingLabel } from '@/lib/tutor/schemas';

interface UnderstandingSummaryProps {
  understandingLabel: UnderstandingLabel;
  summaryReason: string;
  nextStep: string;
  solutionPayload: SolutionPayload | null;
  solutionRevealed: boolean;
  onStartNewRun: () => void;
}

function getLabelStyle(label: UnderstandingLabel) {
  switch (label) {
    case 'Demonstrated Understanding':
      return {
        badge:
          'border-[#64a87b]/50 bg-[#64a87b]/15 text-[#98d3ab]',
        panel: 'border-[#64a87b]/35 bg-[#121714]',
      };
    case 'Developing':
      return {
        badge:
          'border-[rgba(244,241,234,0.3)] bg-[#1f222a] text-[#f4f1ea]',
        panel: 'border-[rgba(244,241,234,0.18)] bg-[#15171d]',
      };
    case 'Getting Started':
      return {
        badge:
          'border-[#e2a03f]/50 bg-[#e2a03f]/15 text-[#e2a03f]',
        panel: 'border-[#e2a03f]/35 bg-[#181511]',
      };
  }
}

export function UnderstandingSummary({
  understandingLabel,
  summaryReason,
  nextStep,
  solutionPayload,
  solutionRevealed,
  onStartNewRun,
}: UnderstandingSummaryProps) {
  const [copied, setCopied] = useState(false);
  const style = getLabelStyle(understandingLabel);

  const handleCopyTrace = async () => {
    if (!solutionPayload) return;
    const rows = solutionPayload.trace
      .map(
        (r) =>
          `| ${r.iteration} | ${r.low} | ${r.high} | ${r.mid} | ${r.arrayMid} | ${r.decision} |`
      )
      .join('\n');
    const text = [
      'MINDSTEP — Binary Search Trace (Array: [3, 8, 12, 17, 23, 31, 38, 42, 56], Target: 31)',
      '| Iteration | Low | High | Mid | Array[Mid] | Decision |',
      '|---|---:|---:|---:|---:|---|',
      rows,
      '',
      `Final Result: Target = ${solutionPayload.finalResult.target}, Index = ${solutionPayload.finalResult.index}, Middle elements inspected = ${solutionPayload.finalResult.middleElementsInspected}, Search successful = Yes`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }
  };

  return (
    <section
      aria-label="Understanding summary"
      className={`animate-appear rounded-[6px] border p-4 sm:p-5 space-y-4 ${style.panel}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#7c7a74]">
            Understanding Summary
          </p>
          <div
            className={`inline-flex items-center rounded-[4px] border px-2.5 py-1 text-xs font-semibold tracking-wide ${style.badge}`}
          >
            {understandingLabel}
          </div>
        </div>

        <button
          type="button"
          onClick={onStartNewRun}
          className="inline-flex items-center gap-1.5 rounded-[5px] bg-[#e2a03f] hover:bg-[#ebb057] px-3 py-1.5 text-xs font-semibold text-[#0c0d10] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e2a03f] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Start New Run</span>
        </button>
      </div>

      <p className="text-sm text-[#f4f1ea]/95 leading-[1.6]">{summaryReason}</p>

      <div className="border-l-2 border-[#e2a03f] bg-[#0c0d10]/60 pl-3.5 py-2 pr-3 space-y-1">
        <p className="text-[11px] font-mono-tabular uppercase tracking-[0.12em] text-[#e2a03f]">
          Recommended Next Step
        </p>
        <p className="text-xs sm:text-sm text-[#f4f1ea] leading-relaxed">
          {nextStep}
        </p>
      </div>

      {solutionPayload &&
        (solutionRevealed || understandingLabel !== 'Getting Started') && (
          <div className="rounded-[5px] border border-[rgba(244,241,234,0.12)] bg-[#090a0c] p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#b8b3a8]">
                {solutionRevealed
                  ? 'Worked Binary Search Solution'
                  : 'Verified Reference Trace'}
              </h3>
              <button
                type="button"
                onClick={handleCopyTrace}
                className="inline-flex items-center gap-1.5 rounded-[4px] border border-[rgba(244,241,234,0.14)] bg-[#13151a] px-2.5 py-1 text-[11px] font-medium text-[#b8b3a8] hover:text-[#f4f1ea] hover:border-[rgba(244,241,234,0.28)] transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3 text-[#86cb9d]" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" aria-hidden="true" />
                    <span>Copy Trace</span>
                  </>
                )}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[rgba(244,241,234,0.12)] text-[#7c7a74] font-mono-tabular">
                    <th className="py-1.5 pr-3">Iter</th>
                    <th className="py-1.5 pr-3">Low</th>
                    <th className="py-1.5 pr-3">High</th>
                    <th className="py-1.5 pr-3">Mid</th>
                    <th className="py-1.5 pr-3">Arr[Mid]</th>
                    <th className="py-1.5">Decision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(244,241,234,0.07)] font-mono-tabular text-[#f4f1ea]">
                  {solutionPayload.trace.map((row) => (
                    <tr key={row.iteration}>
                      <td className="py-1.5 pr-3 text-[#7c7a74]">{row.iteration}</td>
                      <td className="py-1.5 pr-3">{row.low}</td>
                      <td className="py-1.5 pr-3">{row.high}</td>
                      <td className="py-1.5 pr-3 text-[#e2a03f] font-semibold">
                        {row.mid}
                      </td>
                      <td className="py-1.5 pr-3 text-[#f4f1ea] font-semibold">
                        {row.arrayMid}
                      </td>
                      <td className="py-1.5 font-sans text-[#b8b3a8]">
                        {row.decision}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
              <div className="rounded-[4px] border border-[rgba(244,241,234,0.09)] bg-[#13151a] px-2.5 py-1.5">
                <span className="text-[#7c7a74] block text-[10px]">Target</span>
                <span className="font-mono-tabular font-semibold text-[#f4f1ea]">
                  {solutionPayload.finalResult.target}
                </span>
              </div>
              <div className="rounded-[4px] border border-[rgba(244,241,234,0.09)] bg-[#13151a] px-2.5 py-1.5">
                <span className="text-[#7c7a74] block text-[10px]">Final Index</span>
                <span className="font-mono-tabular font-semibold text-[#86cb9d]">
                  {solutionPayload.finalResult.index}
                </span>
              </div>
              <div className="rounded-[4px] border border-[rgba(244,241,234,0.09)] bg-[#13151a] px-2.5 py-1.5">
                <span className="text-[#7c7a74] block text-[10px]">Inspected</span>
                <span className="font-mono-tabular font-semibold text-[#f4f1ea]">
                  {solutionPayload.finalResult.middleElementsInspected}
                </span>
              </div>
              <div className="rounded-[4px] border border-[rgba(244,241,234,0.09)] bg-[#13151a] px-2.5 py-1.5">
                <span className="text-[#7c7a74] block text-[10px]">Found</span>
                <span className="font-mono-tabular font-semibold text-[#86cb9d]">
                  {solutionPayload.finalResult.searchSuccessful ? 'Yes' : 'No'}
                </span>
              </div>
            </div>

            {solutionRevealed && (
              <p className="text-xs text-[#b8b3a8] leading-relaxed pt-1">
                {solutionPayload.explanation}
              </p>
            )}
          </div>
        )}
    </section>
  );
}
