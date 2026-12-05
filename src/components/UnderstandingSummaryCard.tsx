"use client";

import {
  ArrowRight,
  Award,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  TableProperties,
} from "lucide-react";
import { REFERENCE_ITERATIONS, REFERENCE_SUMMARY } from "@/lib/conceptCard";
import type { UnderstandingLabel, UnderstandingSummary } from "@/lib/types";

interface UnderstandingSummaryCardProps {
  summary: UnderstandingSummary;
  showSolutionTable: boolean;
  onReset: () => void;
}

function getLabelStyle(label: UnderstandingLabel) {
  switch (label) {
    case "Demonstrated Understanding":
      return {
        badge: "border-zinc-950 bg-lime-300 text-zinc-950",
        banner: "bg-lime-50",
        Icon: Award,
      };
    case "Developing":
      return {
        badge: "border-zinc-950 bg-violet-200 text-zinc-950",
        banner: "bg-violet-50",
        Icon: Sparkles,
      };
    case "Getting Started":
    default:
      return {
        badge: "border-zinc-950 bg-amber-200 text-zinc-950",
        banner: "bg-amber-50",
        Icon: CheckCircle2,
      };
  }
}

export function UnderstandingSummaryCard({
  summary,
  showSolutionTable,
  onReset,
}: UnderstandingSummaryCardProps) {
  const style = getLabelStyle(summary.label);
  const LabelIcon = style.Icon;

  return (
    <section
      aria-label="Understanding Summary"
      className={`rounded-3xl border-2 border-zinc-950 p-5 shadow-[5px_5px_0px_#09090b] ${style.banner}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-zinc-950/10 pb-4">
        <div>
          <p className="text-[11px] font-black uppercase tracking-wider text-zinc-600">
            End-of-Run Understanding Summary
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border-2 px-4 py-1 text-sm font-black shadow-[2px_2px_0px_#09090b] ${style.badge}`}
            >
              <LabelIcon className="h-4 w-4" aria-hidden="true" />
              {summary.label}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-2 rounded-2xl border-2 border-zinc-950 bg-zinc-950 px-4 py-2.5 text-sm font-extrabold text-lime-300 shadow-[3px_3px_0px_#7c3aed] transition-transform hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus:ring-2 focus:ring-zinc-950 focus:ring-offset-2"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Start New Run
        </button>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border-2 border-zinc-950 bg-white p-4">
          <h3 className="text-[11px] font-black uppercase tracking-wider text-zinc-500">
            Evidence-Based Assessment
          </h3>
          <p className="mt-2 text-sm font-medium leading-relaxed text-zinc-900">
            {summary.evidenceExplanation}
          </p>
        </div>

        <div className="rounded-2xl border-2 border-zinc-950 bg-violet-100 p-4">
          <h3 className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-violet-950">
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            Personalized Next Step
          </h3>
          <p className="mt-2 text-sm font-semibold leading-relaxed text-zinc-950">
            {summary.nextStepRecommendation}
          </p>
        </div>
      </div>

      {showSolutionTable && (
        <div className="mt-5 rounded-2xl border-2 border-zinc-950 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
            <h3 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-zinc-950">
              <TableProperties className="h-4 w-4 text-violet-600" aria-hidden="true" />
              Worked Reference Trace (Target: {REFERENCE_SUMMARY.target})
            </h3>
            <div className="flex flex-wrap gap-2 text-xs font-bold text-zinc-900">
              <span className="rounded-full border border-zinc-950 bg-lime-200 px-2.5 py-0.5 font-mono">
                Found Index: {REFERENCE_SUMMARY.foundIndex}
              </span>
              <span className="rounded-full border border-zinc-950 bg-zinc-100 px-2.5 py-0.5 font-mono">
                Inspected: {REFERENCE_SUMMARY.elementsInspected} (23, 38, 31)
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b-2 border-zinc-950 bg-zinc-100 text-zinc-900">
                  <th className="px-3 py-2 font-black">Iter</th>
                  <th className="px-3 py-2 font-black">Low</th>
                  <th className="px-3 py-2 font-black">High</th>
                  <th className="px-3 py-2 font-black">Mid</th>
                  <th className="px-3 py-2 font-black">Array[Mid]</th>
                  <th className="px-3 py-2 font-black">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 font-mono">
                {REFERENCE_ITERATIONS.map((row) => (
                  <tr key={row.iteration} className="hover:bg-lime-50/70">
                    <td className="px-3 py-2 font-black text-zinc-950">
                      {row.iteration}
                    </td>
                    <td className="px-3 py-2 font-semibold text-zinc-700">
                      {row.low}
                    </td>
                    <td className="px-3 py-2 font-semibold text-zinc-700">
                      {row.high}
                    </td>
                    <td className="px-3 py-2 font-black text-violet-700">
                      {row.mid}
                    </td>
                    <td className="px-3 py-2 font-black text-zinc-950">
                      {row.arrayMid}
                    </td>
                    <td className="px-3 py-2 font-sans font-medium text-zinc-800">
                      {row.decision}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
