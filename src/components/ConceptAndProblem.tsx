'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { CONCEPT_CARD, PRACTICE_PROBLEM } from '@/lib/tutor/concept-card';

export function PracticeProblemCard() {
  return (
    <section
      aria-label="Practice problem"
      className="surface-panel p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(244,241,234,0.09)] pb-3">
        <span className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#e2a03f]">
          01 · Practice Problem
        </span>
        <span className="text-[11px] font-mono-tabular text-[#7c7a74]">
          [{PRACTICE_PROBLEM.array.join(', ')}] · Target {PRACTICE_PROBLEM.target}
        </span>
      </div>

      <h2 className="font-editorial text-xl sm:text-[22px] font-medium text-[#f4f1ea] leading-snug">
        {PRACTICE_PROBLEM.prompt}
      </h2>

      <div className="space-y-2 pt-1">
        <p className="text-xs font-medium text-[#7c7a74] uppercase tracking-wider">
          Criteria for a complete explanation
        </p>
        <ol className="space-y-1.5 text-sm text-[#b8b3a8] leading-relaxed">
          {PRACTICE_PROBLEM.expectedPoints.map((point, index) => (
            <li key={point} className="flex items-baseline gap-3">
              <span className="font-mono-tabular text-xs text-[#e2a03f] shrink-0">
                0{index + 1}
              </span>
              <span>{point}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function ConceptCard() {
  const [expanded, setExpanded] = useState(true);

  return (
    <section
      id="concept-card"
      aria-label="Binary Search Concept Card"
      className="surface-panel p-5 sm:p-6 space-y-5 scroll-mt-20"
    >
      <div className="flex items-center justify-between gap-3 border-b border-[rgba(244,241,234,0.09)] pb-3">
        <span className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#b8b3a8]">
          02 · Concept Card — Binary Search
        </span>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1.5 rounded-[4px] border border-[rgba(244,241,234,0.14)] bg-[#1a1d24] px-2.5 py-1 text-[11px] font-medium text-[#b8b3a8] hover:text-[#f4f1ea] hover:border-[rgba(244,241,234,0.28)] transition-colors cursor-pointer"
        >
          <span>{expanded ? 'Collapse notes' : 'Expand notes'}</span>
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Learning objective stays visible */}
      <div className="border-l-2 border-[#e2a03f] pl-4 py-0.5 space-y-1">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#e2a03f]">
          Learning objective
        </h3>
        <p className="text-sm text-[#f4f1ea] leading-[1.6]">
          {CONCEPT_CARD.learningObjective}
        </p>
      </div>

      {expanded && (
        <div className="space-y-5 text-sm text-[#b8b3a8] leading-[1.65] pt-1">
          <div className="space-y-1.5">
            <h3 className="font-editorial text-base font-medium text-[#f4f1ea]">
              What is Binary Search?
            </h3>
            {CONCEPT_CARD.whatIsBinarySearch.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>

          <div className="space-y-2.5">
            <h3 className="font-editorial text-base font-medium text-[#f4f1ea]">
              How does it work?
            </h3>
            <p className="text-[#7c7a74] text-xs uppercase tracking-wider">
              {CONCEPT_CARD.howItWorksIntro}
            </p>
            <ol className="space-y-2.5 pl-4 list-decimal marker:text-[#e2a03f] marker:font-mono-tabular">
              {CONCEPT_CARD.howItWorksSteps.map((step) => (
                <li key={step.number} className="space-y-1.5 pl-1">
                  <span className="text-[#f4f1ea]/95">{step.text}</span>
                  {'formula' in step && step.formula && (
                    <div className="my-1.5 rounded-[4px] border border-[rgba(244,241,234,0.12)] bg-[#090a0c] px-3 py-2 font-mono-tabular text-xs sm:text-sm text-[#e2a03f]">
                      {step.formula}
                    </div>
                  )}
                  {'subSteps' in step && step.subSteps && (
                    <ul className="list-disc pl-4 space-y-1 text-[#b8b3a8] marker:text-[#7c7a74]">
                      {step.subSteps.map((sub) => (
                        <li key={sub}>{sub}</li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
          </div>

          <div className="space-y-2 pt-3 border-t border-[rgba(244,241,234,0.09)]">
            <h3 className="font-editorial text-base font-medium text-[#f4f1ea]">
              Important concepts
            </h3>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 list-disc pl-4 marker:text-[#7c7a74] text-[13px]">
              {CONCEPT_CARD.importantConcepts.map((concept) => (
                <li key={concept}>{concept}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
