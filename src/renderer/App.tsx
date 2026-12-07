import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Cloud,
  HardDrive,
  Keyboard,
  KeyRound,
  Languages,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import {
  formatMessage,
  SUPPORTED_LANGUAGES,
  type AppLanguage,
} from "../shared/i18n.js";
import type {
  ForegroundWindowInfo,
  RecentVaultInfo,
  SaveVaultOutcome,
  VaultEntryDraft,
  VaultStatePayload,
} from "../shared/types.js";
import { AuditView } from "./components/AuditView.js";
import { GeneratorModal } from "./components/GeneratorModal.js";
import { PrivacyView } from "./components/PrivacyView.js";
import { TransferView } from "./components/TransferView.js";
import { VaultView } from "./components/VaultView.js";
import { WelcomeView } from "./components/WelcomeView.js";
import { useI18n } from "./i18n/I18nContext.js";
import { isAndroidPlatform } from "./platform/androidBridge.js";

type TabId = "vault" | "audit" | "transfer" | "privacy";

export default function App() {
  const { lang, setLang, t } = useI18n();
  const onAndroid = isAndroidPlatform();
  const [recentVaults, setRecentVaults] = useState<RecentVaultInfo[]>([]);
  const [vaultState, setVaultState] = useState<VaultStatePayload | null>(null);
  const [tab, setTab] = useState<TabId>("vault");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [startEditingSignal, setStartEditingSignal] = useState(0);

  const [diskChanged, setDiskChanged] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [bannerNotice, setBannerNotice] = useState<{
    kind: "info" | "warn";
    text: string;
  } | null>(null);
  const [clipboardRemaining, setClipboardRemaining] = useState(0);
  const [lastTarget, setLastTarget] = useState<ForegroundWindowInfo | null>(null);

  const [generatorOpen, setGeneratorOpen] = useState(false);
  const generatorCallbackRef = useRef<((pwd: string) => void) | undefined>(
    undefined,
  );
  const lastTouchRef = useRef(0);

  const refreshRecentVaults = useCallback(() => {
    window.keybox.app
      .getSettings()
      .then((s) => setRecentVaults(s.recentVaults))
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshRecentVaults();

    const unsubLock = window.keybox.vault.onLocked(() => {
      setVaultState(null);
      setSelectedId(null);
      setDiskChanged(false);
      setBannerNotice(null);
      refreshRecentVaults();
    });

    const unsubPrefs = window.keybox.app.onPreferencesUpdated((prefs) => {
      setVaultState((prev) =>
        prev
          ? {
              ...prev,
              session: {
                ...prev.session,
                autoLockMinutes: prefs.autoLockMinutes,
                clipboardClearSeconds: prefs.clipboardClearSeconds,
                autoTypeShortcut: prefs.autoTypeShortcut,
                autoTypeDirectSingleMatch: prefs.autoTypeDirectSingleMatch,
                minimizeToTrayOnClose: prefs.minimizeToTrayOnClose,
                launchAtStartup: prefs.launchAtStartup,
              },
            }
          : null,
      );
    });

    const unsubDisk = window.keybox.vault.onDiskChanged((changed) => {
      setDiskChanged(changed);
    });

    const unsubClip = window.keybox.system.onClipboardTick((sec) => {
      setClipboardRemaining(sec);
    });

    const unsubTarget = window.keybox.autotype.onTargetUpdated((target) => {
      setLastTarget(target);
    });

    const unsubFeedback = window.keybox.autotype.onFeedback((res) => {
      if (res.ok) {
        setBannerNotice({
          kind: "info",
          text: formatMessage(t.autoType.sentSuccess, {
            target: res.targetTitle || "Windows",
          }),
        });
      } else if (res.reason === "uipi-elevated") {
        setBannerNotice({ kind: "warn", text: t.autoType.uipiBlocked });
      } else if (res.reason === "window-lost") {
        setBannerNotice({ kind: "warn", text: t.autoType.windowLost });
      } else if (res.message) {
        setBannerNotice({ kind: "warn", text: res.message });
      }
    });

    window.keybox.autotype.getLastTarget().then(setLastTarget).catch(() => {});

    return () => {
      unsubLock();
      unsubPrefs();
      unsubDisk();
      unsubClip();
      unsubTarget();
      unsubFeedback();
    };
  }, [
    refreshRecentVaults,
    t.autoType.sentSuccess,
    t.autoType.uipiBlocked,
    t.autoType.windowLost,
  ]);

  // Throttled activity heartbeat while unlocked
  useEffect(() => {
    if (!vaultState) return;
    const ping = () => {
      const now = Date.now();
      if (now - lastTouchRef.current > 15000) {
        lastTouchRef.current = now;
        window.keybox.system.touchActivity().catch(() => {});
      }
    };
    window.addEventListener("keydown", ping);
    window.addEventListener("mousedown", ping);
    window.addEventListener("touchstart", ping, { passive: true });
    return () => {
      window.removeEventListener("keydown", ping);
      window.removeEventListener("mousedown", ping);
      window.removeEventListener("touchstart", ping);
    };
  }, [vaultState]);

  const applySaveOutcome = useCallback((outcome: SaveVaultOutcome) => {
    setVaultState((prev) =>
      prev
        ? {
            session: outcome.session,
            entries: outcome.entries,
            backups: prev.backups,
          }
        : null,
    );
    setDiskChanged(outcome.session.diskChanged);

    if (outcome.status === "master-password-changed-remotely") {
      setBannerNotice({ kind: "warn", text: t.header.masterChangedConflict });
    } else if (outcome.mergedRemoteEntries > 0) {
      setBannerNotice({
        kind: "info",
        text: formatMessage(t.header.mergedToast, {
          count: outcome.mergedRemoteEntries,
        }),
      });
    }
  }, [t.header.masterChangedConflict, t.header.mergedToast]);

  const showActionError = useCallback(
    (err: unknown) => {
      const raw = err instanceof Error ? err.message : String(err);
      setBannerNotice({
        kind: "warn",
        text: raw.includes("READ_ONLY_DRIVE_URI")
          ? t.syncInfo.readOnlyWarning
          : raw,
      });
    },
    [t.syncInfo.readOnlyWarning],
  );

  const handleSyncNow = async () => {
    setSyncing(true);
    try {
      const outcome = await window.keybox.vault.syncFromDisk();
      applySaveOutcome(outcome);
      if (
        outcome.status === "saved" &&
        outcome.mergedRemoteEntries === 0
      ) {
        setBannerNotice({
          kind: "info",
          text: formatMessage(t.header.syncedOk, {
            rev: outcome.session.revision,
          }),
        });
      }
    } catch (err) {
      showActionError(err);
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveEntry = async (draft: VaultEntryDraft) => {
    try {
      const outcome = await window.keybox.vault.upsertEntry(draft);
      applySaveOutcome(outcome);
      if (!draft.id) {
        const newest = [...outcome.entries]
          .filter((e) => !e.deletedAt && e.title === draft.title.trim())
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
        if (newest) setSelectedId(newest.id);
      }
    } catch (err) {
      showActionError(err);
    }
  };

  const handleLock = async () => {
    await window.keybox.vault.lock();
    setVaultState(null);
    setSelectedId(null);
    setDiskChanged(false);
    setBannerNotice(null);
    refreshRecentVaults();
  };

  if (!vaultState) {
    return (
      <WelcomeView
        recentVaults={recentVaults}
        onRemoveRecent={async (filePath) => {
          const updated =
            await window.keybox.app.removeRecentVault(filePath);
          setRecentVaults(updated);
        }}
        onUnlocked={(payload) => {
          setVaultState(payload);
          setDiskChanged(payload.session.diskChanged);
          setTab("vault");
          const firstActive = payload.entries.find((e) => !e.deletedAt);
          const isNarrow = onAndroid || window.innerWidth < 1024;
          setSelectedId(isNarrow ? null : (firstActive?.id ?? null));
        }}
      />
    );
  }

  const { session, entries, backups } = vaultState;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top header */}
      <header className="sticky top-0 z-30 bg-slate-950/90 backdrop-blur border-b border-slate-800 px-5 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="./icon.png"
              alt="KeyBox"
              className="w-9 h-9 rounded-xl border border-emerald-700/60"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-white">
                  {session.name}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-[11px] text-slate-300">
                  {session.driveProvider === "local" ? (
                    <HardDrive className="w-3 h-3 text-slate-400" />
                  ) : (
                    <Cloud className="w-3 h-3 text-sky-400" />
                  )}
                  {t.drives[session.driveProvider]}
                </span>
                <span className="text-[11px] text-slate-500 font-mono">
                  {formatMessage(t.header.revision, { rev: session.revision })}
                </span>
                {!onAndroid && (
                  <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-950/50 border border-sky-800/60 text-[10px] font-mono text-sky-300">
                    <Keyboard className="w-3 h-3" />
                    {session.autoTypeShortcut.replace("CommandOrControl", "Ctrl")}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-500 truncate max-w-md">
                {session.filePath}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSyncNow}
              disabled={syncing}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border cursor-pointer ${
                diskChanged
                  ? "bg-sky-600 hover:bg-sky-500 border-sky-400 text-white animate-pulse"
                  : "bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200"
              }`}
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`}
              />
              {syncing
                ? t.header.syncing
                : diskChanged
                  ? t.header.diskChangedBanner
                  : t.header.syncNow}
            </button>

            <button
              type="button"
              onClick={() => {
                generatorCallbackRef.current = undefined;
                setGeneratorOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-emerald-300 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {t.header.generatorButton}
            </button>

            <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-xl px-2 py-1.5">
              <Languages className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as AppLanguage)}
                className="bg-transparent text-xs text-slate-200 focus:outline-none cursor-pointer"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option
                    key={l.code}
                    value={l.code}
                    className="bg-slate-900"
                  >
                    {l.code.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleLock}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 border border-rose-800/70 text-xs font-semibold text-rose-200 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              {t.header.lockButton}
            </button>
          </div>
        </div>
      </header>

      {/* Main container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-5 py-4 space-y-4">
        {/* Notifications / clipboard countdown */}
        {(bannerNotice || clipboardRemaining > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            {bannerNotice ? (
              <div
                className={`flex-1 px-4 py-2.5 rounded-xl text-xs border ${
                  bannerNotice.kind === "warn"
                    ? "bg-amber-950/50 border-amber-800 text-amber-200"
                    : "bg-emerald-950/40 border-emerald-800/70 text-emerald-200"
                }`}
              >
                {bannerNotice.text}
              </div>
            ) : (
              <div />
            )}

            {clipboardRemaining > 0 && (
              <div className="px-3.5 py-2 rounded-xl bg-sky-950/60 border border-sky-800/70 text-xs text-sky-200 flex items-center gap-3">
                <span>
                  {formatMessage(t.header.clipboardBanner, {
                    sec: clipboardRemaining,
                  })}
                </span>
                <button
                  type="button"
                  onClick={() => window.keybox.system.clearClipboardNow()}
                  className="text-sky-300 underline hover:text-white cursor-pointer"
                >
                  {t.header.clearClipboardNow}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Navigation tabs */}
        <nav className="flex flex-wrap items-center gap-2">
          {(
            [
              ["vault", t.tabs.vault, KeyRound],
              ["audit", t.tabs.audit, Stethoscope],
              ["transfer", t.tabs.transfer, ArrowLeftRight],
              ["privacy", t.tabs.privacy, ShieldCheck],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setStartEditingSignal(0);
                setTab(id);
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                tab === id
                  ? "bg-emerald-600 border-emerald-500 text-white"
                  : "bg-slate-900 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </nav>

        {/* Active view */}
        {tab === "vault" && (
          <VaultView
            entries={entries}
            selectedId={selectedId}
            startEditingSignal={startEditingSignal}
            lastTarget={lastTarget}
            onSelect={setSelectedId}
            onSaveEntry={handleSaveEntry}
            onMoveToTrash={async (id) => {
              try {
                const out = await window.keybox.vault.moveToTrash(id);
                applySaveOutcome(out);
              } catch (err) {
                showActionError(err);
              }
            }}
            onRestoreEntry={async (id) => {
              try {
                const out = await window.keybox.vault.restoreEntry(id);
                applySaveOutcome(out);
              } catch (err) {
                showActionError(err);
              }
            }}
            onDeleteForever={async (id) => {
              try {
                const out = await window.keybox.vault.deleteForever(id);
                applySaveOutcome(out);
                setSelectedId(null);
              } catch (err) {
                showActionError(err);
              }
            }}
            onCopySecret={async (secret) => {
              await window.keybox.system.copySecret(secret);
            }}
            onAutoType={async (entryId, mode) => {
              await window.keybox.autotype.runForEntry(entryId, mode);
            }}
            onRequestGeneratedPassword={(apply) => {
              generatorCallbackRef.current = apply;
              setGeneratorOpen(true);
            }}
          />
        )}

        {tab === "audit" && (
          <AuditView
            entries={entries}
            onFixEntry={(entryId) => {
              setSelectedId(entryId);
              setTab("vault");
              setStartEditingSignal((n) => n + 1);
            }}
          />
        )}

        {tab === "transfer" && (
          <TransferView
            session={session}
            backups={backups}
            onSaveOutcome={applySaveOutcome}
            onVaultState={(next) => {
              setVaultState(next);
              setDiskChanged(next.session.diskChanged);
            }}
            onPreferencesUpdated={(prefs) => {
              setVaultState((prev) =>
                prev
                  ? {
                      ...prev,
                      session: {
                        ...prev.session,
                        autoLockMinutes: prefs.autoLockMinutes,
                        clipboardClearSeconds: prefs.clipboardClearSeconds,
                        autoTypeShortcut: prefs.autoTypeShortcut,
                        autoTypeDirectSingleMatch:
                          prefs.autoTypeDirectSingleMatch,
                        minimizeToTrayOnClose: prefs.minimizeToTrayOnClose,
                        launchAtStartup: prefs.launchAtStartup,
                      },
                    }
                  : null,
              );
            }}
          />
        )}

        {tab === "privacy" && <PrivacyView />}
      </main>

      <GeneratorModal
        open={generatorOpen}
        onClose={() => setGeneratorOpen(false)}
        onApply={generatorCallbackRef.current}
      />
    </div>
  );
}
