import React, { useMemo } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CopyCheck,
  Clock,
  ShieldAlert,
  Wrench,
} from "lucide-react";
import { formatMessage } from "../../shared/i18n.js";
import { auditVaultEntries } from "../../shared/passwordAudit.js";
import type { VaultEntry } from "../../shared/types.js";
import { useI18n } from "../i18n/I18nContext.js";

interface AuditViewProps {
  entries: VaultEntry[];
  onFixEntry: (entryId: string) => void;
}

export function AuditView({ entries, onFixEntry }: AuditViewProps) {
  const { t } = useI18n();
  const report = useMemo(() => auditVaultEntries(entries), [entries]);

  const scoreColor =
    report.overallScore >= 80
      ? "text-emerald-400"
      : report.overallScore >= 55
        ? "text-amber-400"
        : "text-rose-400";

  return (
    <div className="space-y-4">
      {/* Top score card */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-slate-100">
            {t.audit.scoreTitle}
          </h2>
          <p className="text-xs text-slate-400">{t.audit.scoreSubtitle}</p>
          {report.missingTotpSensitiveCount > 0 && (
            <p className="text-xs text-sky-300 pt-1">
              {formatMessage(t.audit.missingTotpNote, {
                count: report.missingTotpSensitiveCount,
              })}
            </p>
          )}
        </div>

        <div className="flex items-center gap-6">
          <div className="text-right">
            <div className="text-xs text-slate-400">
              {formatMessage(t.audit.totalAccounts, {
                count: report.totalActive,
              })}
            </div>
            <div className={`text-3xl font-bold tabular-nums ${scoreColor}`}>
              {report.overallScore}
              <span className="text-sm text-slate-500 font-normal">/100</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4 triage panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Reused passwords */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-rose-300">
              <CopyCheck className="w-4 h-4" />
              {t.audit.reusedTitle}
            </div>
            <span className="text-xs font-mono text-slate-400">
              {report.reusedGroups.length}
            </span>
          </div>

          {report.reusedGroups.length === 0 ? (
            <div className="flex items-center gap-2 text-xs text-emerald-400 py-3">
              <CheckCircle2 className="w-4 h-4" />
              {t.audit.noReused}
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {report.reusedGroups.map((group, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2"
                >
                  <div className="text-xs font-medium text-slate-200">
                    {formatMessage(t.audit.sharedAcross, {
                      count: group.count,
                      mask: group.passwordMask,
                    })}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {group.entryIds.map((id, i) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onFixEntry(id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-emerald-700 text-[11px] text-slate-200 cursor-pointer"
                      >
                        <Wrench className="w-3 h-3" />
                        {group.titles[i]}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Weak passwords */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-orange-300">
              <ShieldAlert className="w-4 h-4" />
              {t.audit.weakTitle}
            </div>
            <span className="text-xs font-mono text-slate-400">
              {report.weakEntries.length}
            </span>
          </div>

          {report.weakEntries.length === 0 ? (
            <div className="flex items-center gap-2 text-xs text-emerald-400 py-3">
              <CheckCircle2 className="w-4 h-4" />
              {t.audit.noWeak}
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {report.weakEntries.map((item) => (
                <div
                  key={item.entryId}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-100 truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {item.username || "—"} · {t.strengthLevels[item.level]} (
                      {item.score}/100)
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onFixEntry(item.entryId)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-[11px] font-medium text-white shrink-0 cursor-pointer"
                  >
                    <Wrench className="w-3 h-3" />
                    {t.audit.fixEntry}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Duplicate accounts */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <AlertTriangle className="w-4 h-4" />
              {t.audit.duplicatesTitle}
            </div>
            <span className="text-xs font-mono text-slate-400">
              {report.duplicateAccounts.length}
            </span>
          </div>

          {report.duplicateAccounts.length === 0 ? (
            <div className="flex items-center gap-2 text-xs text-emerald-400 py-3">
              <CheckCircle2 className="w-4 h-4" />
              {t.audit.noDuplicates}
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {report.duplicateAccounts.map((dup, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2"
                >
                  <div className="text-xs text-slate-200">
                    <span className="font-semibold">{dup.domain}</span> ·{" "}
                    <span className="font-mono text-slate-400">
                      {dup.username}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {dup.entryIds.map((id, i) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onFixEntry(id)}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 cursor-pointer"
                      >
                        {dup.titles[i]}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Old sensitive accounts */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
              <Clock className="w-4 h-4" />
              {t.audit.oldSensitiveTitle}
            </div>
            <span className="text-xs font-mono text-slate-400">
              {report.oldSensitiveEntries.length}
            </span>
          </div>

          {report.oldSensitiveEntries.length === 0 ? (
            <div className="flex items-center gap-2 text-xs text-emerald-400 py-3">
              <CheckCircle2 className="w-4 h-4" />
              {t.audit.noOldSensitive}
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {report.oldSensitiveEntries.map((item) => (
                <div
                  key={item.entryId}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-100 truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {t.categories[item.category]} ·{" "}
                      {formatMessage(t.vault.daysAgo, { days: item.ageDays })}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onFixEntry(item.entryId)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-emerald-700 text-[11px] font-medium text-slate-100 shrink-0 cursor-pointer"
                  >
                    <Wrench className="w-3 h-3" />
                    {t.audit.fixEntry}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
