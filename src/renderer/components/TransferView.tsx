import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Archive,
  Cloud,
  Download,
  FolderOpen,
  Info,
  KeyRound,
  Power,
  Settings,
  Trash2,
  Upload,
} from "lucide-react";
import { formatMessage } from "../../shared/i18n.js";
import type {
  AppSettings,
  BackupInfo,
  CsvImportPreview,
  SaveVaultOutcome,
  VaultSessionInfo,
  VaultStatePayload,
} from "../../shared/types.js";
import { useI18n } from "../i18n/I18nContext.js";
import { isAndroidPlatform } from "../platform/androidBridge.js";
import { SyncInfoCard } from "./SyncInfoCard.js";

interface TransferViewProps {
  session: VaultSessionInfo;
  backups: BackupInfo[];
  onSaveOutcome: (outcome: SaveVaultOutcome) => void;
  onVaultState: (state: VaultStatePayload) => void;
  onPreferencesUpdated?: (settings: AppSettings) => void;
}

export function TransferView({
  session,
  backups,
  onSaveOutcome,
  onVaultState,
  onPreferencesUpdated,
}: TransferViewProps) {
  const { locale, t } = useI18n();
  const onAndroid = isAndroidPlatform();
  const [driveError, setDriveError] = useState<string | null>(null);
  const [preview, setPreview] = useState<CsvImportPreview | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [importing, setImporting] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [csvStillOnDisk, setCsvStillOnDisk] = useState(false);

  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const [curMaster, setCurMaster] = useState("");
  const [newMaster, setNewMaster] = useState("");
  const [confirmMaster, setConfirmMaster] = useState("");
  const [masterMsg, setMasterMsg] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const [autoLockMin, setAutoLockMin] = useState(session.autoLockMinutes);
  const [clipSec, setClipSec] = useState(session.clipboardClearSeconds);
  const [shortcut, setShortcut] = useState(session.autoTypeShortcut);
  const [directSingleMatch, setDirectSingleMatch] = useState(
    session.autoTypeDirectSingleMatch,
  );
  const [minimizeToTray, setMinimizeToTray] = useState(
    session.minimizeToTrayOnClose,
  );
  const [launchAtStartup, setLaunchAtStartup] = useState(
    session.launchAtStartup,
  );
  const [startupBusy, setStartupBusy] = useState(false);
  useEffect(() => {
    setMinimizeToTray(session.minimizeToTrayOnClose);
  }, [session.minimizeToTrayOnClose]);
  useEffect(() => {
    setLaunchAtStartup(session.launchAtStartup);
  }, [session.launchAtStartup]);
  const [prefsNotice, setPrefsNotice] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const handlePickCsv = async () => {
    setImportNotice(null);
    const res = await window.keybox.transfer.pickCsvAndPreview();
    if (res) {
      setPreview(res);
      setCsvStillOnDisk(true);
    }
  };

  const handleApplyImport = async () => {
    if (!preview) return;
    const count = skipDuplicates ? preview.newCount : preview.candidates.length;
    if (count === 0) return;

    setImporting(true);
    try {
      const outcome =
        await window.keybox.transfer.applyCsvImport(skipDuplicates);
      onSaveOutcome(outcome);
      setImportNotice(formatMessage(t.transfer.importDone, { count }));
    } finally {
      setImporting(false);
    }
  };

  const handleTrashCsv = async () => {
    const ok = await window.keybox.transfer.trashLastCsv();
    if (ok) {
      setCsvStillOnDisk(false);
      setImportNotice(t.transfer.csvTrashedOk);
    }
  };

  const handleExport = async (format: "csv" | "json") => {
    const saved = await window.keybox.transfer.exportPlaintext(format);
    if (saved) {
      setExportNotice(saved);
    }
  };

  const handleMoveToDrive = async () => {
    setDriveError(null);
    try {
      const drives = await window.keybox.app.detectDrives();
      const target = await window.keybox.vault.pickCreatePath(
        drives[0]?.folderPath,
        session.name,
      );
      if (!target) return;
      const nextState = await window.keybox.vault.saveCopyTo(target);
      onVaultState(nextState);
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      setDriveError(
        raw.includes("READ_ONLY_DRIVE_URI") ? t.syncInfo.readOnlyWarning : raw,
      );
    }
  };

  const handleChangeMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    setMasterMsg(null);
    if (newMaster.length < 6) {
      setMasterMsg({ ok: false, text: t.welcome.passwordTooShort });
      return;
    }
    if (newMaster !== confirmMaster) {
      setMasterMsg({ ok: false, text: t.welcome.passwordMismatch });
      return;
    }

    try {
      const outcome = await window.keybox.vault.changeMasterPassword(
        curMaster,
        newMaster,
      );
      onSaveOutcome(outcome);
      setCurMaster("");
      setNewMaster("");
      setConfirmMaster("");
      setMasterMsg({ ok: true, text: t.transfer.masterChangedOk });
    } catch (err) {
      setMasterMsg({
        ok: false,
        text: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const handleToggleStartup = async () => {
    if (startupBusy || onAndroid) return;
    const next = !launchAtStartup;
    setStartupBusy(true);
    try {
      const res = await window.keybox.app.updatePreferences({
        launchAtStartup: next,
      });
      setLaunchAtStartup(res.launchAtStartup);
      onPreferencesUpdated?.(res);
      if (res.startupBlockedByUser) {
        setPrefsNotice({
          ok: false,
          text: t.transfer.launchAtStartupBlockedHint,
        });
      } else {
        setPrefsNotice({ ok: true, text: t.transfer.prefsSavedOk });
      }
      setTimeout(() => setPrefsNotice(null), 4500);
    } finally {
      setStartupBusy(false);
    }
  };

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await window.keybox.app.updatePreferences({
      autoLockMinutes: autoLockMin,
      clipboardClearSeconds: clipSec,
      autoTypeShortcut: shortcut,
      autoTypeDirectSingleMatch: directSingleMatch,
      minimizeToTrayOnClose: minimizeToTray,
      launchAtStartup,
    });
    setShortcut(res.autoTypeShortcut);
    setLaunchAtStartup(res.launchAtStartup);
    onPreferencesUpdated?.(res);
    if (!res.shortcutOk) {
      setPrefsNotice({ ok: false, text: t.autoType.shortcutConflict });
    } else if (res.startupBlockedByUser) {
      setPrefsNotice({
        ok: false,
        text: t.transfer.launchAtStartupBlockedHint,
      });
    } else {
      setPrefsNotice({ ok: true, text: t.transfer.prefsSavedOk });
    }
    setTimeout(() => setPrefsNotice(null), 4000);
  };

  const importCount = preview
    ? skipDuplicates
      ? preview.newCount
      : preview.candidates.length
    : 0;

  return (
    <div className="space-y-4">
      {/* CSV Import */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-950/60 border border-emerald-800/70 text-emerald-400">
              <Upload className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                {t.transfer.importTitle}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {t.transfer.importSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handlePickCsv}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white shrink-0 cursor-pointer"
          >
            {t.transfer.chooseCsvButton}
          </button>
        </div>

        {preview && (
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-200 font-medium">
                {formatMessage(t.transfer.detectedFormat, {
                  format: t.csvFormats[preview.detectedFormat],
                })}
              </div>
              <div className="text-xs text-slate-400">
                {formatMessage(t.transfer.previewSummary, {
                  total: preview.totalRows,
                  newCount: preview.newCount,
                  dupCount: preview.duplicateCount,
                  weakCount: preview.weakCount,
                })}
              </div>
            </div>

            {preview.candidates.length > 0 && (
              <div className="max-h-48 overflow-y-auto border border-slate-800 rounded-xl divide-y divide-slate-800/70">
                {preview.candidates.slice(0, 50).map((c, idx) => (
                  <div
                    key={idx}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-slate-200">
                        {c.title}
                      </span>{" "}
                      <span className="text-slate-400 font-mono">
                        {c.username}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {c.duplicateOfId && (
                        <span className="px-2 py-0.5 rounded bg-amber-950/70 text-amber-300 text-[10px]">
                          Doublon
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400 text-[10px]">
                        {t.strengthLevels[c.strengthLevel]}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipDuplicates}
                  onChange={(e) => setSkipDuplicates(e.target.checked)}
                  className="accent-emerald-500"
                />
                <span>{t.transfer.skipDuplicates}</span>
              </label>

              <button
                type="button"
                disabled={importing || importCount === 0}
                onClick={handleApplyImport}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
              >
                {importing
                  ? t.transfer.importing
                  : formatMessage(t.transfer.importNewButton, {
                      count: importCount,
                    })}
              </button>
            </div>

            {csvStillOnDisk && !onAndroid && (
              <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs text-amber-200 inline-flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  {t.transfer.trashCsvWarning}
                </span>
                <button
                  type="button"
                  onClick={handleTrashCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-600 text-xs font-medium text-white shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {t.transfer.trashCsvButton}
                </button>
              </div>
            )}
          </div>
        )}

        {importNotice && (
          <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-800/70 text-xs text-emerald-200">
            {importNotice}
          </div>
        )}
      </div>

      {/* Drive Sync + Export */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-sky-950/60 border border-sky-800/70 text-sky-400">
              <Cloud className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                {t.transfer.driveSyncTitle}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {t.transfer.driveSyncSubtitle}
              </p>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
            <div className="text-[11px] text-slate-400">
              {t.transfer.currentPath} ({t.drives[session.driveProvider]})
            </div>
            <div className="text-xs font-mono text-slate-200 break-all">
              {session.filePath}
            </div>
          </div>

          {driveError && (
            <div className="p-2.5 rounded-xl bg-amber-950/50 border border-amber-800/70 text-xs text-amber-200">
              {driveError}
            </div>
          )}

          <button
            type="button"
            onClick={handleMoveToDrive}
            className="w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 cursor-pointer"
          >
            {t.transfer.moveToDriveButton}
          </button>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-300">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                {t.transfer.exportTitle}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {t.transfer.exportSubtitle}
              </p>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-amber-950/35 border border-amber-800/60 text-xs text-amber-200">
            {t.transfer.exportWarning}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleExport("csv")}
              className="flex-1 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 cursor-pointer"
            >
              {t.transfer.exportCsvButton}
            </button>
            <button
              type="button"
              onClick={() => handleExport("json")}
              className="flex-1 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 cursor-pointer"
            >
              {t.transfer.exportJsonButton}
            </button>
          </div>

          {exportNotice && (
            <div className="text-[11px] font-mono text-emerald-300 break-all">
              ✓ {exportNotice}
            </div>
          )}
        </div>
      </div>

      {/* Change master password + Backups + Preferences */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <form
          onSubmit={handleChangeMaster}
          className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
            <KeyRound className="w-4 h-4 text-emerald-400" />
            {t.transfer.changeMasterTitle}
          </div>

          <input
            type="password"
            value={curMaster}
            onChange={(e) => setCurMaster(e.target.value)}
            placeholder={t.transfer.currentMasterLabel}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none"
          />
          <input
            type="password"
            value={newMaster}
            onChange={(e) => setNewMaster(e.target.value)}
            placeholder={t.transfer.newMasterLabel}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none"
          />
          <input
            type="password"
            value={confirmMaster}
            onChange={(e) => setConfirmMaster(e.target.value)}
            placeholder={t.transfer.confirmNewMasterLabel}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none"
          />

          {masterMsg && (
            <div
              className={`text-xs ${masterMsg.ok ? "text-emerald-300" : "text-rose-300"}`}
            >
              {masterMsg.text}
            </div>
          )}

          <button
            type="submit"
            disabled={!curMaster || !newMaster || !confirmMaster}
            className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
          >
            {t.transfer.changeMasterButton}
          </button>
        </form>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
              <Archive className="w-4 h-4 text-emerald-400" />
              {t.transfer.backupsTitle}
            </div>
            <p className="text-xs text-slate-400">
              {t.transfer.backupsSubtitle}
            </p>
            {backups.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                {t.transfer.noBackups}
              </p>
            ) : (
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {backups.map((b) => (
                  <div
                    key={b.filePath}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between text-[11px] text-slate-300"
                  >
                    <span className="truncate font-mono">{b.fileName}</span>
                    <span className="text-slate-500 shrink-0 ml-2">
                      {new Date(b.createdAt).toLocaleDateString(locale)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {!onAndroid && (
            <button
              type="button"
              onClick={() => window.keybox.transfer.openBackupsFolder()}
              className="inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              {t.transfer.openBackupsFolder}
            </button>
          )}
        </div>

        <form
          onSubmit={handleSavePrefs}
          className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 flex flex-col justify-between"
        >
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
              <Settings className="w-4 h-4 text-emerald-400" />
              {t.transfer.preferencesTitle}
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] text-slate-400">
                {t.transfer.autoLockMinutes}
              </label>
              <input
                type="number"
                min={1}
                max={120}
                value={autoLockMin}
                onChange={(e) => setAutoLockMin(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] text-slate-400">
                {t.transfer.clipboardSeconds}
              </label>
              <input
                type="number"
                min={5}
                max={120}
                value={clipSec}
                onChange={(e) => setClipSec(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none"
              />
            </div>

            {!onAndroid && (
              <>
                <div className="space-y-1">
                  <label className="block text-[11px] text-slate-400">
                    {t.autoType.shortcutLabel}
                  </label>
                  <select
                    value={shortcut}
                    onChange={(e) => setShortcut(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none cursor-pointer"
                  >
                    <option value="CommandOrControl+Alt+P">Ctrl + Alt + P</option>
                    <option value="CommandOrControl+Shift+P">
                      Ctrl + Shift + P
                    </option>
                    <option value="CommandOrControl+Alt+K">Ctrl + Alt + K</option>
                    <option value="CommandOrControl+Shift+L">
                      Ctrl + Shift + L
                    </option>
                  </select>
                </div>

                <label className="flex items-start gap-2 text-[11px] text-slate-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={directSingleMatch}
                    onChange={(e) => setDirectSingleMatch(e.target.checked)}
                    className="mt-0.5 accent-emerald-500"
                  />
                  <span>{t.autoType.directSingleMatchLabel}</span>
                </label>

                <label className="flex items-start gap-2 text-[11px] text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={minimizeToTray}
                    onChange={(e) => setMinimizeToTray(e.target.checked)}
                    className="mt-0.5 accent-emerald-500"
                  />
                  <span>{t.autoType.minimizeToTrayLabel}</span>
                </label>

                <button
                  type="button"
                  role="switch"
                  aria-checked={launchAtStartup}
                  disabled={startupBusy}
                  onClick={handleToggleStartup}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                    launchAtStartup
                      ? "bg-emerald-950/50 border-emerald-700/70 text-emerald-100"
                      : "bg-slate-950 border-slate-800 hover:border-slate-700 text-slate-300"
                  }`}
                >
                  <span className="flex items-center gap-2 text-[11px] leading-snug">
                    <Power
                      className={`w-3.5 h-3.5 shrink-0 ${
                        launchAtStartup ? "text-emerald-400" : "text-slate-400"
                      }`}
                    />
                    <span>{t.transfer.launchAtStartupLabel}</span>
                  </span>
                  <span
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      launchAtStartup ? "bg-emerald-500" : "bg-slate-700"
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                        launchAtStartup ? "translate-x-4" : "translate-x-1"
                      }`}
                    />
                  </span>
                </button>
              </>
            )}

            {prefsNotice && (
              <div
                className={`text-xs ${prefsNotice.ok ? "text-emerald-300" : "text-rose-300"}`}
              >
                {prefsNotice.text}
              </div>
            )}
          </div>

          <button
            type="submit"
            className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 cursor-pointer"
          >
            {t.transfer.savePrefsButton}
          </button>
        </form>
      </div>

      {/* Infos Synchronisation & Drive */}
      <section className="space-y-2 pt-1">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-300 px-1">
          <Info className="w-3.5 h-3.5" />
          {t.transfer.infoSectionTitle}
        </div>
        <SyncInfoCard />
      </section>
    </div>
  );
}
