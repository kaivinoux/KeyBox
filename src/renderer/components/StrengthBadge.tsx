import React from "react";
import { evaluatePasswordStrength } from "../../shared/passwordAudit.js";
import type { StrengthLevel } from "../../shared/types.js";
import { useI18n } from "../i18n/I18nContext.js";

const LEVEL_STYLES: Record<StrengthLevel, string> = {
  empty: "bg-slate-800 text-slate-400 border-slate-700",
  "very-weak": "bg-rose-950/70 text-rose-300 border-rose-800/70",
  weak: "bg-orange-950/70 text-orange-300 border-orange-800/70",
  fair: "bg-amber-950/70 text-amber-300 border-amber-800/70",
  strong: "bg-emerald-950/70 text-emerald-300 border-emerald-800/70",
  "very-strong": "bg-teal-950/70 text-teal-200 border-teal-700/70",
};

const BAR_COLORS: Record<StrengthLevel, string> = {
  empty: "bg-slate-700",
  "very-weak": "bg-rose-500",
  weak: "bg-orange-500",
  fair: "bg-amber-400",
  strong: "bg-emerald-500",
  "very-strong": "bg-teal-400",
};

export function StrengthBadge({
  password,
  showBar = false,
}: {
  password: string;
  showBar?: boolean;
}) {
  const { t } = useI18n();
  const report = evaluatePasswordStrength(password);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${LEVEL_STYLES[report.level]}`}
        >
          {t.strengthLevels[report.level]}
        </span>
        {password && (
          <span className="text-[11px] text-slate-400 tabular-nums">
            {report.score}/100 · {report.entropyBits} bits
          </span>
        )}
      </div>
      {showBar && (
        <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
          <div
            className={`h-full transition-all duration-200 ${BAR_COLORS[report.level]}`}
            style={{ width: `${Math.max(4, report.score)}%` }}
          />
        </div>
      )}
    </div>
  );
}

export function StrengthDot({ level }: { level: StrengthLevel }) {
  return (
    <span
      className={`inline-block w-2 h-2 rounded-full shrink-0 ${BAR_COLORS[level]}`}
    />
  );
}
