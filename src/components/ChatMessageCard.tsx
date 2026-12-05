"use client";

import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Compass,
  HelpCircle,
  Lightbulb,
  ShieldAlert,
  Sparkles,
  User,
} from "lucide-react";
import type { TutorAction, UIMessage } from "@/lib/types";

function getActionBadge(action?: TutorAction) {
  switch (action) {
    case "ASK_CLARIFICATION":
      return {
        label: "Neutral Clarification",
        classes: "border-zinc-950 bg-sky-200 text-zinc-950",
        Icon: HelpCircle,
      };
    case "GIVE_HINT_1":
      return {
        label: "Progressive Hint 1",
        classes: "border-zinc-950 bg-amber-200 text-zinc-950",
        Icon: Lightbulb,
      };
    case "GIVE_HINT_2":
      return {
        label: "Progressive Hint 2",
        classes: "border-zinc-950 bg-orange-300 text-zinc-950",
        Icon: Lightbulb,
      };
    case "REDIRECT":
      return {
        label: "Redirect (0 Hints Used)",
        classes: "border-zinc-950 bg-rose-200 text-zinc-950",
        Icon: ShieldAlert,
      };
    case "COMPLETE_SUCCESS":
      return {
        label: "Verified Complete",
        classes: "border-zinc-950 bg-lime-300 text-zinc-950",
        Icon: CheckCircle2,
      };
    case "REVEAL_SOLUTION":
      return {
        label: "Worked Solution",
        classes: "border-zinc-950 bg-violet-200 text-zinc-950",
        Icon: Compass,
      };
    default:
      return {
        label: "AI Tutor",
        classes: "border-zinc-950 bg-zinc-100 text-zinc-950",
        Icon: Sparkles,
      };
  }
}

export function ChatMessageCard({ message }: { message: UIMessage }) {
  const isUser = message.role === "user";

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-3xl rounded-tr-md border-2 border-zinc-950 bg-zinc-950 px-4 py-3.5 text-sm text-white shadow-[4px_4px_0px_#a3e635]">
          <div className="mb-1.5 flex items-center justify-between gap-3 text-[11px] font-bold text-zinc-300">
            <span className="inline-flex items-center gap-1.5 text-lime-300">
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              Your Attempt
            </span>
            <span className="rounded-full bg-zinc-800 px-2 py-0.5 font-mono text-[10px] text-lime-300">
              Turn {message.turnNumber}
            </span>
          </div>
          <p className="whitespace-pre-wrap leading-relaxed text-zinc-50">
            {message.content.trim().length > 0
              ? message.content
              : "(Submitted empty message)"}
          </p>
        </div>
      </div>
    );
  }

  const badge = getActionBadge(message.tutorAction);
  const BadgeIcon = badge.Icon;

  const showMisconception =
    message.detectedMisconception &&
    message.detectedMisconception !== "None" &&
    message.tutorAction !== "COMPLETE_SUCCESS" &&
    message.tutorAction !== "REDIRECT";

  return (
    <div className="flex justify-start">
      <div className="w-full max-w-[92%] rounded-3xl rounded-tl-md border-2 border-zinc-950 bg-white p-4 shadow-[4px_4px_0px_#09090b]">
        <div className="flex flex-wrap items-center gap-2 border-b-2 border-zinc-100 pb-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-black text-zinc-950">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-zinc-950 bg-violet-600 text-white">
              <Bot className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            Socratic Tutor
          </span>

          <span
            className={`inline-flex items-center gap-1 rounded-full border-2 px-2.5 py-0.5 text-[11px] font-extrabold ${badge.classes}`}
          >
            <BadgeIcon className="h-3 w-3" aria-hidden="true" />
            {badge.label}
          </span>

          {message.isFallback && (
            <span className="inline-flex items-center gap-1 rounded-full border-2 border-zinc-950 bg-amber-300 px-2.5 py-0.5 text-[11px] font-extrabold text-zinc-950">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              Rule-Based Fallback Mode
            </span>
          )}

          {showMisconception && (
            <span className="inline-flex items-center rounded-full border-2 border-zinc-950 bg-fuchsia-200 px-2.5 py-0.5 text-[11px] font-extrabold text-zinc-950">
              Gap: {message.detectedMisconception}
            </span>
          )}
        </div>

        <div className="mt-3 whitespace-pre-wrap text-sm font-medium leading-relaxed text-zinc-800">
          {message.content}
        </div>

        {message.diagnosticQuestionAsked &&
          message.tutorAction !== "COMPLETE_SUCCESS" &&
          message.tutorAction !== "REVEAL_SOLUTION" &&
          message.tutorAction !== "REDIRECT" && (
            <div className="mt-3.5 rounded-2xl border-2 border-zinc-950 bg-violet-100 px-3.5 py-2.5">
              <p className="text-[10px] font-black uppercase tracking-wider text-violet-900">
                Diagnostic Check-in Question
              </p>
              <p className="mt-1 text-xs font-bold leading-relaxed text-zinc-950">
                {message.diagnosticQuestionAsked}
              </p>
            </div>
          )}
      </div>
    </div>
  );
}
