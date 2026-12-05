import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FolderOpen,
  Keyboard,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { DEFAULT_AUTO_TYPE_SEQUENCE } from "../../shared/autoTypeMatcher.js";
import { formatMessage } from "../../shared/i18n.js";
import { evaluatePasswordStrength } from "../../shared/passwordAudit.js";
import { generateTotpCode } from "../../shared/totp.js";
import type {
  AutoTypeMode,
  EntryCategory,
  ForegroundWindowInfo,
  VaultEntry,
  VaultEntryDraft,
} from "../../shared/types.js";
import { useI18n } from "../i18n/I18nContext.js";
import { isAndroidPlatform } from "../platform/androidBridge.js";
import { StrengthBadge, StrengthDot } from "./StrengthBadge.js";

const ALL_CATEGORIES: EntryCategory[] = [
  "general",
  "web",
  "bank",
  "admin",
  "work",
  "shopping",
  "social",
  "gaming",
];

interface VaultViewProps {
  entries: VaultEntry[];
  selectedId: string | null;
  startEditingSignal: number;
  lastTarget: ForegroundWindowInfo | null;
  onSelect: (id: string | null) => void;
  onSaveEntry: (draft: VaultEntryDraft) => Promise<void>;
  onMoveToTrash: (id: string) => Promise<void>;
  onRestoreEntry: (id: string) => Promise<void>;
  onDeleteForever: (id: string) => Promise<void>;
  onCopySecret: (secret: string) => Promise<void>;
  onAutoType: (entryId: string, mode: AutoTypeMode) => Promise<void>;
  onRequestGeneratedPassword: (apply: (pwd: string) => void) => void;
}

function emptyDraft(): VaultEntryDraft {
  return {
    title: "",
    username: "",
    password: "",
    url: "",
    category: "web",
    totpSecret: "",
    notes: "",
    favorite: false,
    appMatch: "",
    autoTypeSequence: "",
  };
}

export function VaultView({
  entries,
  selectedId,
  startEditingSignal,
  lastTarget,
  onSelect,
  onSaveEntry,
  onMoveToTrash,
  onRestoreEntry,
  onDeleteForever,
  onCopySecret,
  onAutoType,
  onRequestGeneratedPassword,
}: VaultViewProps) {
  const { locale, t } = useI18n();
  const onAndroid = isAndroidPlatform();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<
    EntryCategory | "all" | "favorites" | "trash"
  >("all");
  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<VaultEntryDraft>(emptyDraft);
  const [revealPassword, setRevealPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmPermanent, setConfirmPermanent] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const activeEntries = useMemo(
    () => entries.filter((e) => !e.deletedAt),
    [entries],
  );
  const trashedEntries = useMemo(
    () => entries.filter((e) => Boolean(e.deletedAt)),
    [entries],
  );

  const selectedEntry = useMemo(
    () => entries.find((e) => e.id === selectedId) ?? null,
    [entries, selectedId],
  );

  useEffect(() => {
    setRevealPassword(false);
    setConfirmPermanent(false);
    if (!creating) {
      setEditing(false);
    }
  }, [selectedId, creating]);

  useEffect(() => {
    if (startEditingSignal > 0 && selectedEntry && !selectedEntry.deletedAt) {
      setCreating(false);
      setDraft({
        id: selectedEntry.id,
        title: selectedEntry.title,
        username: selectedEntry.username,
        password: selectedEntry.password,
        url: selectedEntry.url,
        category: selectedEntry.category,
        totpSecret: selectedEntry.totpSecret,
        notes: selectedEntry.notes,
        favorite: selectedEntry.favorite,
        appMatch: selectedEntry.appMatch ?? "",
        autoTypeSequence: selectedEntry.autoTypeSequence ?? "",
      });
      setEditing(true);
    }
  }, [startEditingSignal, selectedEntry]);

  // Live TOTP refresh every second only when an entry with TOTP is displayed
  useEffect(() => {
    if (!selectedEntry?.totpSecret.trim() && !draft.totpSecret.trim()) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [selectedEntry?.totpSecret, draft.totpSecret]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base =
      categoryFilter === "trash" ? trashedEntries : activeEntries;

    return base
      .filter((e) => {
        if (categoryFilter === "favorites" && !e.favorite) return false;
        if (
          categoryFilter !== "all" &&
          categoryFilter !== "favorites" &&
          categoryFilter !== "trash" &&
          e.category !== categoryFilter
        ) {
          return false;
        }
        if (!q) return true;
        return (
          e.title.toLowerCase().includes(q) ||
          e.username.toLowerCase().includes(q) ||
          e.url.toLowerCase().includes(q) ||
          e.notes.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
        return a.title.localeCompare(b.title);
      });
  }, [activeEntries, trashedEntries, categoryFilter, search]);

  const beginCreate = () => {
    setCreating(true);
    setEditing(true);
    setDraft(emptyDraft());
    setRevealPassword(true);
    onSelect(null);
  };

  const beginEdit = (entry: VaultEntry) => {
    setCreating(false);
    setDraft({
      id: entry.id,
      title: entry.title,
      username: entry.username,
      password: entry.password,
      url: entry.url,
      category: entry.category,
      totpSecret: entry.totpSecret,
      notes: entry.notes,
      favorite: entry.favorite,
      appMatch: entry.appMatch ?? "",
      autoTypeSequence: entry.autoTypeSequence ?? "",
    });
    setEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim()) return;
    setSaving(true);
    try {
      await onSaveEntry(draft);
      setCreating(false);
      setEditing(false);
      setRevealPassword(false);
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async (field: string, value: string) => {
    if (!value) return;
    await onCopySecret(value);
    setCopiedField(field);
    setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 1500);
  };

  const toggleFavoriteQuick = async (entry: VaultEntry) => {
    await onSaveEntry({
      id: entry.id,
      title: entry.title,
      username: entry.username,
      password: entry.password,
      url: entry.url,
      category: entry.category,
      totpSecret: entry.totpSecret,
      notes: entry.notes,
      favorite: !entry.favorite,
      appMatch: entry.appMatch ?? "",
      autoTypeSequence: entry.autoTypeSequence ?? "",
    });
  };

  const totpState = useMemo(() => {
    const raw = editing ? draft.totpSecret : selectedEntry?.totpSecret ?? "";
    if (!raw.trim()) return null;
    return generateTotpCode(raw, nowMs);
  }, [editing, draft.totpSecret, selectedEntry?.totpSecret, nowMs]);

  const strengthReport = useMemo(
    () =>
      selectedEntry ? evaluatePasswordStrength(selectedEntry.password) : null,
    [selectedEntry],
  );

  const hasMobileDetail = Boolean(editing || selectedEntry);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Left pane: search + filters + list */}
      <div
        className={`lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden flex-col max-h-[calc(100vh-170px)] ${
          hasMobileDetail ? "hidden lg:flex" : "flex"
        }`}
      >
        <div className="p-3.5 border-b border-slate-800 space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.vault.searchPlaceholder}
                className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-100 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={beginCreate}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {t.vault.addEntry}
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter("all")}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                categoryFilter === "all"
                  ? "bg-slate-700 text-white"
                  : "bg-slate-950 text-slate-400 hover:text-slate-200"
              }`}
            >
              {t.vault.allCategories} ({activeEntries.length})
            </button>
            <button
              type="button"
              onClick={() => setCategoryFilter("favorites")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                categoryFilter === "favorites"
                  ? "bg-amber-900/60 text-amber-200"
                  : "bg-slate-950 text-slate-400 hover:text-slate-200"
              }`}
            >
              <Star className="w-3 h-3" />
              {t.vault.favoritesOnly}
            </button>
            <select
              value={
                categoryFilter !== "all" &&
                categoryFilter !== "favorites" &&
                categoryFilter !== "trash"
                  ? categoryFilter
                  : ""
              }
              onChange={(e) =>
                setCategoryFilter(
                  (e.target.value as EntryCategory) || "all",
                )
              }
              className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-[11px] text-slate-300 focus:outline-none cursor-pointer"
            >
              <option value="">{t.vault.categoryLabel}…</option>
              {ALL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t.categories[c]}
                </option>
              ))}
            </select>
            {trashedEntries.length > 0 && (
              <button
                type="button"
                onClick={() => setCategoryFilter("trash")}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                  categoryFilter === "trash"
                    ? "bg-rose-950/70 text-rose-200 border border-rose-800/70"
                    : "bg-slate-950 text-slate-400 hover:text-rose-300"
                }`}
              >
                <Trash2 className="w-3 h-3" />
                {formatMessage(t.vault.trashView, {
                  count: trashedEntries.length,
                })}
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-800/70">
          {filteredEntries.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <FolderOpen className="w-7 h-7 text-slate-600 mx-auto" />
              <div className="text-xs font-medium text-slate-300">
                {t.vault.emptyTitle}
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                {t.vault.emptyBody}
              </p>
            </div>
          ) : (
            filteredEntries.map((entry) => {
              const isSelected = !creating && selectedId === entry.id;
              const strength = evaluatePasswordStrength(entry.password);
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    setCreating(false);
                    onSelect(entry.id);
                  }}
                  className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition cursor-pointer ${
                    isSelected
                      ? "bg-emerald-950/35 border-l-2 border-emerald-400"
                      : "hover:bg-slate-800/40"
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <StrengthDot level={strength.level} />
                      <span className="text-xs font-semibold text-slate-100 truncate">
                        {entry.title}
                      </span>
                      {entry.favorite && (
                        <Star className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />
                      )}
                      {entry.totpSecret && (
                        <span className="px-1.5 py-0.2 rounded bg-sky-950/70 border border-sky-800/70 text-[10px] text-sky-300 shrink-0">
                          2FA
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate pl-4">
                      {entry.username || entry.url || "—"}
                    </div>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-slate-400 shrink-0">
                    {t.categories[entry.category]}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right pane: detail / edit form */}
      <div
        className={`lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 ${
          hasMobileDetail ? "block" : "hidden lg:block"
        }`}
      >
        {editing ? (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-sm font-semibold text-slate-100">
                {creating ? t.vault.addEntry : t.vault.editEntry}
              </h2>
              <label className="inline-flex items-center gap-1.5 text-xs text-amber-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.favorite}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      favorite: e.target.checked,
                    }))
                  }
                  className="accent-amber-400"
                />
                {t.vault.favoriteToggle}
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs text-slate-300">
                  {t.vault.titleLabel} *
                </label>
                <input
                  type="text"
                  required
                  value={draft.title}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="Ex. GitHub, Impôts, Orange…"
                  className="w-full bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs text-slate-300">
                  {t.vault.categoryLabel}
                </label>
                <select
                  value={draft.category}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      category: e.target.value as EntryCategory,
                    }))
                  }
                  className="w-full bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none"
                >
                  {ALL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {t.categories[c]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs text-slate-300">
                  {t.vault.usernameLabel}
                </label>
                <input
                  type="text"
                  value={draft.username}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, username: e.target.value }))
                  }
                  placeholder="email@exemple.fr"
                  className="w-full bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs text-slate-300">
                  {t.vault.urlLabel}
                </label>
                <input
                  type="text"
                  value={draft.url}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, url: e.target.value }))
                  }
                  placeholder="https://..."
                  className="w-full bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs text-slate-300">
                  {t.vault.passwordLabel}
                </label>
                <button
                  type="button"
                  onClick={() =>
                    onRequestGeneratedPassword((pwd) =>
                      setDraft((prev) => ({ ...prev, password: pwd })),
                    )
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {t.vault.generateHere}
                </button>
              </div>
              <div className="relative">
                <input
                  type={revealPassword ? "text" : "password"}
                  value={draft.password}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, password: e.target.value }))
                  }
                  className="w-full bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-xl px-3 py-2 pr-10 font-mono text-xs text-slate-100 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setRevealPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  {revealPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              <StrengthBadge password={draft.password} showBar />
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-slate-300">
                {t.vault.totpLabel}
              </label>
              <input
                type="text"
                value={draft.totpSecret}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, totpSecret: e.target.value }))
                }
                placeholder={t.vault.totpPlaceholder}
                className="w-full bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-xl px-3 py-2 font-mono text-xs text-slate-100 focus:outline-none"
              />
              {draft.totpSecret.trim() && totpState && (
                <div className="text-[11px] pt-0.5">
                  {totpState.valid ? (
                    <span className="text-sky-300 font-mono">
                      2FA : {totpState.code} (
                      {formatMessage(t.vault.totpExpiresIn, {
                        sec: totpState.remainingSeconds,
                      })}
                      )
                    </span>
                  ) : (
                    <span className="text-rose-400">{t.vault.totpInvalid}</span>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-slate-300">
                {t.vault.notesLabel}
              </label>
              <textarea
                rows={3}
                value={draft.notes}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, notes: e.target.value }))
                }
                className="w-full bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none resize-y"
              />
            </div>

            {!onAndroid && (
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
                  <Keyboard className="w-3.5 h-3.5" />
                  {t.autoType.sectionTitle}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[11px] text-slate-400">
                      {t.autoType.appMatchLabel}
                    </label>
                    <input
                      type="text"
                      value={draft.appMatch ?? ""}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          appMatch: e.target.value,
                        }))
                      }
                      placeholder={t.autoType.appMatchPlaceholder}
                      className="w-full bg-slate-900 border border-slate-700 focus:border-sky-500 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] text-slate-400">
                      {t.autoType.sequenceLabel}
                    </label>
                    <input
                      type="text"
                      value={draft.autoTypeSequence ?? ""}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          autoTypeSequence: e.target.value,
                        }))
                      }
                      placeholder={DEFAULT_AUTO_TYPE_SEQUENCE}
                      className="w-full bg-slate-900 border border-slate-700 focus:border-sky-500 rounded-xl px-3 py-2 font-mono text-xs text-slate-100 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500">
                    {t.autoType.sequenceHint}
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {[
                      ["Standard", "{USERNAME}{TAB}{PASSWORD}{ENTER}"],
                      [
                        "2 étapes",
                        "{USERNAME}{ENTER}{DELAY 900}{PASSWORD}{ENTER}",
                      ],
                      ["Mdp seul", "{PASSWORD}{ENTER}"],
                    ].map(([lbl, seq]) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            autoTypeSequence: seq,
                          }))
                        }
                        className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 hover:border-sky-500 text-[10px] text-slate-300 cursor-pointer"
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setCreating(false);
                  setEditing(false);
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
              >
                {t.vault.cancelEdit}
              </button>
              <button
                type="submit"
                disabled={saving || !draft.title.trim()}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
              >
                {saving ? t.vault.saving : t.vault.saveChanges}
              </button>
            </div>
          </form>
        ) : selectedEntry ? (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => onSelect(null)}
              className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {t.vault.backToList}
            </button>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-white truncate">
                    {selectedEntry.title}
                  </h2>
                  <span className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-[11px] text-slate-300">
                    {t.categories[selectedEntry.category]}
                  </span>
                </div>
                {selectedEntry.url && (
                  <button
                    type="button"
                    onClick={() =>
                      window.keybox.system.openExternalUrl(selectedEntry.url)
                    }
                    className="inline-flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300 cursor-pointer"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span className="truncate max-w-md">{selectedEntry.url}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {!selectedEntry.deletedAt ? (
                  <>
                    <button
                      type="button"
                      onClick={() => toggleFavoriteQuick(selectedEntry)}
                      title={t.vault.favoriteToggle}
                      className="p-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-600/60 text-slate-300 cursor-pointer"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          selectedEntry.favorite
                            ? "text-amber-400 fill-amber-400"
                            : "text-slate-500"
                        }`}
                      />
                    </button>
                    {!onAndroid && lastTarget && (
                      <button
                        type="button"
                        onClick={() =>
                          void onAutoType(selectedEntry.id, "default")
                        }
                        title={`${t.autoType.autoTypeButton} → ${lastTarget.processName || lastTarget.title}`}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-700 hover:bg-sky-600 text-xs font-semibold text-white cursor-pointer"
                      >
                        <Keyboard className="w-3.5 h-3.5" />
                        <span className="max-w-[120px] truncate">
                          {lastTarget.processName || t.autoType.autoTypeButton}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => beginEdit(selectedEntry)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      {t.vault.editEntry}
                    </button>
                    <button
                      type="button"
                      onClick={() => onMoveToTrash(selectedEntry.id)}
                      title={t.vault.moveToTrash}
                      className="p-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-rose-700 text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onRestoreEntry(selectedEntry.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-xs font-medium text-white cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {t.vault.restoreEntry}
                    </button>
                    {!confirmPermanent ? (
                      <button
                        type="button"
                        onClick={() => setConfirmPermanent(true)}
                        className="px-3 py-2 rounded-xl bg-rose-950/70 border border-rose-800 text-xs font-medium text-rose-200 cursor-pointer"
                      >
                        {t.vault.deleteForever}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onDeleteForever(selectedEntry.id)}
                        className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
                      >
                        {t.vault.confirmDeleteForever}
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Username */}
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] text-slate-400">
                  {t.vault.usernameLabel}
                </div>
                <div className="text-sm text-slate-100 font-mono truncate">
                  {selectedEntry.username || "—"}
                </div>
              </div>
              {selectedEntry.username && (
                <button
                  type="button"
                  onClick={() => handleCopy("user", selectedEntry.username)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 shrink-0 cursor-pointer"
                >
                  {copiedField === "user" ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {t.vault.copyUsername}
                </button>
              )}
            </div>

            {/* Password */}
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] text-slate-400">
                    {t.vault.passwordLabel}
                  </div>
                  <div className="text-sm font-mono text-emerald-300 break-all">
                    {selectedEntry.password
                      ? revealPassword
                        ? selectedEntry.password
                        : "•".repeat(Math.min(18, selectedEntry.password.length))
                      : "—"}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {selectedEntry.password && (
                    <>
                      <button
                        type="button"
                        onClick={() => setRevealPassword((v) => !v)}
                        className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                        title={
                          revealPassword
                            ? t.vault.hidePassword
                            : t.vault.showPassword
                        }
                      >
                        {revealPassword ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy("password", selectedEntry.password)
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
                      >
                        {copiedField === "password" ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {t.vault.copyPassword}
                      </button>
                    </>
                  )}
                </div>
              </div>

              <StrengthBadge password={selectedEntry.password} showBar />

              {strengthReport && strengthReport.issues.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {strengthReport.issues.map((issue) => (
                    <span
                      key={issue}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-950/50 border border-amber-800/60 text-[11px] text-amber-300"
                    >
                      <ShieldAlert className="w-3 h-3" />
                      {t.strengthIssues[issue]}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* 2FA TOTP */}
            {selectedEntry.totpSecret.trim() && totpState && (
              <div className="p-3.5 rounded-xl bg-slate-950 border border-sky-900/60 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] text-sky-300">2FA (TOTP)</div>
                    {totpState.valid ? (
                      <div className="flex items-baseline gap-3">
                        <span className="text-xl font-bold font-mono tracking-widest text-white">
                          {totpState.code.slice(0, 3)} {totpState.code.slice(3)}
                        </span>
                        <span className="text-xs text-slate-400 inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatMessage(t.vault.totpExpiresIn, {
                            sec: totpState.remainingSeconds,
                          })}
                        </span>
                      </div>
                    ) : (
                      <div className="text-xs text-rose-400">
                        {t.vault.totpInvalid}
                      </div>
                    )}
                  </div>

                  {totpState.valid && (
                    <button
                      type="button"
                      onClick={() => handleCopy("totp", totpState.code)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-600 text-xs font-semibold text-white cursor-pointer"
                    >
                      {copiedField === "totp" ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {t.vault.copyTotp}
                    </button>
                  )}
                </div>
                {totpState.valid && (
                  <div className="h-1 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-sky-400 transition-all duration-500"
                      style={{
                        width: `${Math.round((totpState.remainingSeconds / totpState.period) * 100)}%`,
                      }}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Notes */}
            {selectedEntry.notes && (
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                <div className="text-[11px] text-slate-400">
                  {t.vault.notesLabel}
                </div>
                <p className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {selectedEntry.notes}
                </p>
              </div>
            )}

            {/* Timestamps */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1">
              <span>
                {t.vault.updatedLabel}{" "}
                {new Date(selectedEntry.updatedAt).toLocaleString(locale)}
              </span>
              <span>
                {t.vault.passwordAgeLabel} :{" "}
                {(() => {
                  const days = Math.max(
                    0,
                    Math.floor(
                      (nowMs -
                        (Date.parse(selectedEntry.passwordUpdatedAt) ||
                          nowMs)) /
                        (24 * 60 * 60 * 1000),
                    ),
                  );
                  return days === 0
                    ? t.vault.today
                    : formatMessage(t.vault.daysAgo, { days });
                })()}
              </span>
            </div>
          </div>
        ) : (
          <div className="py-16 text-center space-y-2">
            <div className="text-sm font-medium text-slate-300">
              {t.vault.noSelectionTitle}
            </div>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {t.vault.noSelectionBody}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
