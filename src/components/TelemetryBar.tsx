"use client";

import { Activity, HelpCircle, Lightbulb, MessageSquare } from "lucide-react";
import { MAX_HINTS, MAX_TURNS } from "@/lib/conceptCard";

interface TelemetryBarProps {
  turnCount: number;
  hintsUsed: number;
  clarificationUsed: boolean;
  status: "ACTIVE" | "COMPLETED";
}

export function TelemetryBar({
  turnCount,
  hintsUsed,
  clarificationUsed,
  status,
}: TelemetryBarProps) {
  return (
    <div
      aria-label="Session Guardrail Status"
      className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border-2 border-zinc-950 bg-white px-4 py-3 shadow-[4px_4px_0px_#09090b]"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border-2 border-zinc-950 px-3 py-1 text-xs font-extrabold ${
            turnCount >= MAX_TURNS
              ? "bg-amber-300 text-zinc-950"
              : "bg-violet-100 text-zinc-950"
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5 text-zinc-950" aria-hidden="true" />
          Turn: {turnCount} / {MAX_TURNS}
        </span>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border-2 border-zinc-950 px-3 py-1 text-xs font-extrabold ${
            hintsUsed >= MAX_HINTS
              ? "bg-orange-300 text-zinc-950"
              : "bg-amber-100 text-zinc-950"
          }`}
        >
          <Lightbulb className="h-3.5 w-3.5 text-zinc-950" aria-hidden="true" />
          Hints Used: {hintsUsed} / {MAX_HINTS}
        </span>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border-2 border-zinc-950 px-3 py-1 text-xs font-extrabold ${
            clarificationUsed
              ? "bg-sky-200 text-zinc-950"
              : "bg-zinc-100 text-zinc-900"
          }`}
        >
          <HelpCircle className="h-3.5 w-3.5 text-zinc-950" aria-hidden="true" />
          Clarification: {clarificationUsed ? "Used" : "Available"}
        </span>
      </div>

      <span
        className={`inline-flex items-center gap-1.5 rounded-full border-2 border-zinc-950 px-3 py-1 text-xs font-extrabold ${
          status === "COMPLETED"
            ? "bg-zinc-950 text-lime-300"
            : "bg-lime-300 text-zinc-950"
        }`}
      >
        <Activity className="h-3.5 w-3.5" aria-hidden="true" />
        {status === "COMPLETED" ? "Run Completed" : "Active Run"}
      </span>
    </div>
  );
}
