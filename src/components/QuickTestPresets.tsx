"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, FlaskConical } from "lucide-react";
import { QUICK_TEST_PRESETS } from "@/lib/conceptCard";

interface QuickTestPresetsProps {
  disabled: boolean;
  onSelectPreset: (text: string) => void;
}

export function QuickTestPresets({
  disabled,
  onSelectPreset,
}: QuickTestPresetsProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-2xl border-2 border-zinc-950 bg-zinc-50">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-left text-xs font-extrabold text-zinc-800 transition-colors hover:bg-lime-100/70"
      >
        <span className="inline-flex items-center gap-1.5">
          <FlaskConical className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" />
          Quick Test Scenarios (Demo &amp; Verification Presets)
        </span>
        {open ? (
          <ChevronUp className="h-4 w-4" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="grid gap-2 border-t-2 border-zinc-200 p-3 sm:grid-cols-2">
          {QUICK_TEST_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectPreset(preset.text)}
              className="flex flex-col items-start rounded-xl border-2 border-zinc-950 bg-white p-2.5 text-left shadow-[2px_2px_0px_#09090b] transition-all hover:-translate-y-0.5 hover:bg-lime-50 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-xs font-black text-zinc-950">
                  {preset.label}
                </span>
                <span className="rounded-full border border-zinc-950 bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-zinc-950">
                  {preset.badge}
                </span>
              </div>
              <p className="mt-1 text-[11px] font-medium leading-snug text-zinc-600">
                {preset.description}
              </p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
