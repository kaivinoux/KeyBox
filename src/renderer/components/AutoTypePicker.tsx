import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AppWindow,
  CheckCircle2,
  CornerDownLeft,
  KeyRound,
  Lock,
  Pin,
  PinOff,
  Search,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from "lucide-react";
import type {
  AutoTypeMode,
  AutoTypePickerPayload,
} from "../../shared/types.js";
import { useI18n } from "../i18n/I18nContext.js";

export function AutoTypePicker() {
  const { t } = useI18n();
  const [payload, setPayload] = useState<AutoTypePickerPayload | null>(null);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [suggestedMode, setSuggestedMode] = useState<AutoTypeMode>("default");
  const [directMode, setDirectMode] = useState(true);
  const [pinned, setPinned] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [pickerFeedback, setPickerFeedback] = useState<string | null>(null);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsub = window.keybox.autotype.onPickerData((next) => {
      setPayload(next);
      setQuery("");
      if (next.preferredEntryId) {
        const prefIdx = next.candidates.findIndex(
          (c) => c.entryId === next.preferredEntryId,
        );
        setSelectedIndex(prefIdx >= 0 ? prefIdx : 0);
      } else {
        setSelectedIndex(0);
      }
      setSuggestedMode("default");
      setDirectMode(next.directSingleMatch);
      setPinned(next.pinned);
      setSubmitting(false);
      setPickerFeedback(null);
      setPickerError(null);
      setTimeout(() => searchRef.current?.focus(), 20);
    });
    return () => unsub();
  }, []);

  const filtered = useMemo(() => {
    if (!payload) return [];
    const q = query.trim().toLowerCase();
    if (!q) return payload.candidates;
    return payload.candidates.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.username.toLowerCase().includes(q) ||
        c.url.toLowerCase().includes(q) ||
        c.appMatch.toLowerCase().includes(q),
    );
  }, [payload, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    const el = document.getElementById(`picker-item-${selectedIndex}`);
    el?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  const selectedCandidate = filtered[selectedIndex] ?? null;

  const executeMode = async (
    actionMode: AutoTypeMode,
    chosenIndex = selectedIndex,
  ) => {
    if (submitting) return;
    const target = filtered[chosenIndex];
    if (!target) return;
    setSubmitting(true);
    setPickerError(null);
    setPickerFeedback(null);
    try {
      const res = await window.keybox.autotype.submitPicker(
        target.entryId,
        actionMode,
      );
      if (!res.ok) {
        setPickerError(res.message || res.reason || "Auto-Type error");
      } else if (actionMode === "username-only") {
        setPinned(true);
        setSuggestedMode("password-only");
        setPickerFeedback(t.autoType.pickerTypedUsername);
      } else if (actionMode === "password-only") {
        setPinned(true);
        setSuggestedMode(target.hasTotp ? "totp-only" : "default");
        setPickerFeedback(t.autoType.pickerTypedPassword);
      } else if (actionMode === "totp-only") {
        setPickerFeedback(t.autoType.pickerTypedTotp);
      }
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        void window.keybox.autotype.cancelPicker();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((i) => Math.min(filtered.length - 1, i + 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((i) => Math.max(0, i - 1));
      } else if (e.key === "PageDown") {
        e.preventDefault();
        setSelectedIndex((i) => Math.min(filtered.length - 1, i + 5));
      } else if (e.key === "PageUp") {
        e.preventDefault();
        setSelectedIndex((i) => Math.max(0, i - 5));
      } else if (e.key === "Tab" && payload?.unlocked) {
        e.preventDefault();
        const modes: AutoTypeMode[] = [
          "default",
          "username-only",
          "password-only",
          "totp-only",
        ];
        setSuggestedMode(
          (cur) => modes[(modes.indexOf(cur) + (e.shiftKey ? 3 : 1)) % modes.length],
        );
      } else if (
        e.key === "Enter" &&
        payload?.unlocked &&
        payload.targetWindow.hwnd !== "0" &&
        filtered.length > 0
      ) {
        e.preventDefault();
        void executeMode(suggestedMode);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  if (!payload) {
    return (
      <div className="h-screen bg-slate-950 text-slate-300 flex items-center justify-center text-xs">
        KeyBox Auto-Type…
      </div>
    );
  }

  const canType =
    !submitting &&
    Boolean(selectedCandidate) &&
    payload.targetWindow.hwnd !== "0";

  return (
    <div className="h-screen bg-slate-950 text-slate-100 border border-emerald-700/70 flex flex-col overflow-hidden">
      {/* Header (draggable) */}
      <div
        style={{ WebkitAppRegion: "drag" } as React.CSSProperties}
        className="px-4 py-3 border-b border-slate-800 bg-slate-900/90 flex items-center justify-between gap-2 select-none cursor-move"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
            <KeyRound className="w-3.5 h-3.5 shrink-0" />
            <span>{t.autoType.pickerTitle}</span>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 truncate mt-0.5">
            <AppWindow className="w-3 h-3 text-sky-400 shrink-0" />
            <span className="font-mono text-sky-300 shrink-0">
              {payload.targetWindow.processName || "—"}
            </span>
            {payload.targetWindow.title && (
              <span className="truncate">— {payload.targetWindow.title}</span>
            )}
          </div>
        </div>

        <div
          style={{ WebkitAppRegion: "no-drag" } as React.CSSProperties}
          className="flex items-center gap-1 shrink-0"
        >
          <button
            type="button"
            title={pinned ? t.autoType.pickerUnpin : t.autoType.pickerPin}
            onClick={() => {
              const next = !pinned;
              setPinned(next);
              void window.keybox.autotype.setPinned(next);
              searchRef.current?.focus();
            }}
            className={`p-1.5 rounded-lg cursor-pointer transition ${
              pinned
                ? "bg-emerald-900/70 text-emerald-300 border border-emerald-700/70"
                : "text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            {pinned ? <Pin className="w-3.5 h-3.5" /> : <PinOff className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => window.keybox.autotype.cancelPicker()}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!payload.unlocked ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
          <div className="p-3 rounded-2xl bg-rose-950/60 border border-rose-800/70 text-rose-300">
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <div className="text-sm font-semibold text-white">
              {t.autoType.pickerLockedTitle}
            </div>
            <p className="text-xs text-slate-400 max-w-xs">
              {t.autoType.pickerLockedBody}
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.keybox.autotype.focusMainFromPicker()}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
          >
            {t.autoType.pickerOpenKeybox}
          </button>
        </div>
      ) : (
        <>
          {/* Search + alerts */}
          <div className="p-3 border-b border-slate-800 space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.autoType.pickerSearchPlaceholder}
                autoFocus
                className="w-full bg-slate-900 border border-slate-700 focus:border-emerald-500 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-100 focus:outline-none"
              />
            </div>

            {payload.targetWindow.hwnd === "0" && (
              <div className="px-3 py-2 rounded-lg bg-amber-950/60 border border-amber-800/70 text-[11px] text-amber-200">
                Aucune fenêtre externe détectée — clique d’abord dans le logiciel où taper, puis appuie sur{" "}
                <span className="font-mono">
                  {payload.shortcut.replace("CommandOrControl", "Ctrl")}
                </span>
                .
              </div>
            )}

            {pickerFeedback && (
              <div className="px-3 py-1.5 rounded-lg bg-emerald-950/60 border border-emerald-800/70 text-[11px] text-emerald-200 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>{pickerFeedback}</span>
              </div>
            )}

            {pickerError && (
              <div className="px-3 py-2 rounded-lg bg-rose-950/60 border border-rose-800/70 text-[11px] text-rose-200">
                {pickerError}
              </div>
            )}
          </div>

          {/* Candidate list */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/70">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {t.autoType.pickerNoMatch}
              </div>
            ) : (
              filtered.map((item, idx) => {
                const isSelected = idx === selectedIndex;
                return (
                  <button
                    key={item.entryId}
                    id={`picker-item-${idx}`}
                    type="button"
                    onClick={() => {
                      setSelectedIndex(idx);
                      searchRef.current?.focus();
                    }}
                    onDoubleClick={() => {
                      setSelectedIndex(idx);
                      void executeMode("default", idx);
                    }}
                    className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition ${
                      isSelected
                        ? "bg-emerald-950/50 border-l-2 border-emerald-400"
                        : "hover:bg-slate-900/80"
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-white truncate">
                          {item.title}
                        </span>
                        {item.matchScore >= 40 && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-950/70 border border-sky-800/70 text-[10px] text-sky-300 shrink-0">
                            <Sparkles className="w-2.5 h-2.5" />
                            {t.autoType.matchReasons[item.matchReason]}
                          </span>
                        )}
                        {item.hasTotp && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-slate-300 shrink-0">
                            2FA
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono truncate">
                        {item.username || item.url || "—"}
                      </div>
                    </div>

                    {isSelected && (
                      <CornerDownLeft className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Direct 1-click action buttons + Footer */}
          <div className="p-3 border-t border-slate-800 bg-slate-900/80 space-y-2.5">
            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                disabled={!canType}
                onClick={() => void executeMode("default")}
                className={`inline-flex items-center justify-center gap-1 py-2 px-2 rounded-xl text-[11px] font-semibold border cursor-pointer disabled:opacity-40 transition ${
                  suggestedMode === "default"
                    ? "bg-emerald-600 hover:bg-emerald-500 border-emerald-400 text-white"
                    : "bg-slate-950 hover:bg-slate-800 border-slate-700 text-slate-200"
                }`}
              >
                <CornerDownLeft className="w-3 h-3 shrink-0" />
                <span>{t.autoType.pickerModeDefault}</span>
              </button>

              <button
                type="button"
                disabled={!canType}
                onClick={() => void executeMode("username-only")}
                className={`inline-flex items-center justify-center gap-1 py-2 px-2 rounded-xl text-[11px] font-semibold border cursor-pointer disabled:opacity-40 transition ${
                  suggestedMode === "username-only"
                    ? "bg-sky-600 hover:bg-sky-500 border-sky-400 text-white"
                    : "bg-slate-950 hover:bg-slate-800 border-slate-700 text-sky-200"
                }`}
              >
                <User className="w-3 h-3 shrink-0" />
                <span>{t.autoType.pickerModeUser}</span>
              </button>

              <button
                type="button"
                disabled={!canType}
                onClick={() => void executeMode("password-only")}
                className={`inline-flex items-center justify-center gap-1 py-2 px-2 rounded-xl text-[11px] font-semibold border cursor-pointer disabled:opacity-40 transition ${
                  suggestedMode === "password-only"
                    ? "bg-emerald-600 hover:bg-emerald-500 border-emerald-400 text-white ring-2 ring-emerald-400/50"
                    : "bg-slate-950 hover:bg-slate-800 border-slate-700 text-emerald-200"
                }`}
              >
                <KeyRound className="w-3 h-3 shrink-0" />
                <span>{t.autoType.pickerModePass}</span>
              </button>

              <button
                type="button"
                disabled={!canType || !selectedCandidate?.hasTotp}
                onClick={() => void executeMode("totp-only")}
                className={`inline-flex items-center justify-center gap-1 py-2 px-2 rounded-xl text-[11px] font-semibold border cursor-pointer disabled:opacity-35 transition ${
                  suggestedMode === "totp-only"
                    ? "bg-sky-600 hover:bg-sky-500 border-sky-400 text-white"
                    : "bg-slate-950 hover:bg-slate-800 border-slate-700 text-sky-300"
                }`}
              >
                <ShieldCheck className="w-3 h-3 shrink-0" />
                <span>{t.autoType.pickerModeTotp}</span>
              </button>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={directMode}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setDirectMode(next);
                    void window.keybox.autotype.setDirectMode(next);
                    searchRef.current?.focus();
                  }}
                  className="accent-emerald-500"
                />
                <span>{t.autoType.pickerDirectToggle}</span>
              </label>

              <span>{t.autoType.pickerCancel}</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
