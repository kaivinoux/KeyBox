import React from "react";
import { Cloud, Info, Smartphone, X } from "lucide-react";
import { useI18n } from "../i18n/I18nContext.js";

interface SyncInfoCardProps {
  compact?: boolean;
  onDismiss?: () => void;
}

export function SyncInfoCard({ compact = false, onDismiss }: SyncInfoCardProps) {
  const { t } = useI18n();

  return (
    <div className="bg-slate-900 border border-sky-800/60 rounded-2xl p-4 sm:p-5 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-sky-950/70 border border-sky-800/70 text-sky-300 shrink-0">
            <Info className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-semibold text-slate-100">
              {t.syncInfo.title}
            </h3>
            <p className="text-[11px] text-sky-300/90 mt-0.5">
              {t.syncInfo.subtitle}
            </p>
          </div>
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 shrink-0 cursor-pointer"
          >
            <X className="w-3 h-3" />
            <span className="hidden sm:inline">{t.syncInfo.dismissButton}</span>
          </button>
        )}
      </div>

      <div
        className={`grid grid-cols-1 ${compact ? "md:grid-cols-2" : "md:grid-cols-2"} gap-3`}
      >
        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-300">
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
            <span>{t.syncInfo.pointNoPushTitle}</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            {t.syncInfo.pointNoPushBody}
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
            <Cloud className="w-3.5 h-3.5 shrink-0" />
            <span>{t.syncInfo.pointProvidersTitle}</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            {t.syncInfo.pointProvidersBody}
          </p>
        </div>
      </div>
    </div>
  );
}
