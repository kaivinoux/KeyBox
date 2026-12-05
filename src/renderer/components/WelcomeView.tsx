import React, { useEffect, useState } from "react";
import {
  Cloud,
  Eye,
  EyeOff,
  FolderOpen,
  HardDrive,
  Info,
  KeyRound,
  Languages,
  Lock,
  Plus,
  Trash2,
} from "lucide-react";
import { SUPPORTED_LANGUAGES, type AppLanguage } from "../../shared/i18n.js";
import type {
  DetectedDriveFolder,
  RecentVaultInfo,
  VaultStatePayload,
} from "../../shared/types.js";
import { useI18n } from "../i18n/I18nContext.js";
import { isAndroidPlatform } from "../platform/androidBridge.js";
import { StrengthBadge } from "./StrengthBadge.js";
import { SyncInfoCard } from "./SyncInfoCard.js";

interface WelcomeViewProps {
  recentVaults: RecentVaultInfo[];
  onRemoveRecent: (filePath: string) => void;
  onUnlocked: (payload: VaultStatePayload) => void;
}

export function WelcomeView({
  recentVaults,
  onRemoveRecent,
  onUnlocked,
}: WelcomeViewProps) {
  const { lang, setLang, t } = useI18n();
  const [mode, setMode] = useState<"open" | "create">(
    recentVaults.length > 0 ? "open" : "create",
  );
  const [drives, setDrives] = useState<DetectedDriveFolder[]>([]);

  // Open state
  const [selectedPath, setSelectedPath] = useState<string>(
    recentVaults.find((v) => v.exists)?.filePath ??
      recentVaults[0]?.filePath ??
      "",
  );
  const [unlockPassword, setUnlockPassword] = useState("");
  const [showUnlockPwd, setShowUnlockPwd] = useState(false);

  // Create state
  const [vaultName, setVaultName] = useState("Coffre Perso");
  const [createPath, setCreatePath] = useState("");
  const [createPassword, setCreatePassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCreatePwd, setShowCreatePwd] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSyncInfo, setShowSyncInfo] = useState(true);
  const onAndroid = isAndroidPlatform();

  useEffect(() => {
    window.keybox.app.detectDrives().then(setDrives).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedPath && recentVaults.length > 0) {
      setSelectedPath(recentVaults[0].filePath);
    }
  }, [recentVaults, selectedPath]);

  const mapUnlockError = (raw: string): string => {
    if (raw.includes("READ_ONLY_DRIVE_URI")) {
      return t.syncInfo.readOnlyWarning;
    }
    if (raw.includes("WRONG_PASSWORD_OR_CORRUPTED")) {
      const byLang: Record<AppLanguage, string> = {
        fr: "Mot de passe maître incorrect ou fichier endommagé.",
        en: "Incorrect master password or corrupted vault file.",
        es: "Contraseña maestra incorrecta o archivo dañado.",
        pt: "Palavra-passe mestra incorreta ou ficheiro corrompido.",
        it: "Password principale errata o file danneggiato.",
        de: "Falsches Master-Passwort oder beschädigte Datei.",
      };
      return byLang[lang];
    }
    if (raw.includes("INVALID_FORMAT") || raw.includes("UNSUPPORTED_HEADER")) {
      const byLang: Record<AppLanguage, string> = {
        fr: "Ce fichier n’est pas un coffre .keybox valide.",
        en: "This file is not a valid .keybox vault.",
        es: "Este archivo no es un baúl .keybox válido.",
        pt: "Este ficheiro não é um cofre .keybox válido.",
        it: "Questo file non è un caveau .keybox valido.",
        de: "Diese Datei ist kein gültiger .keybox-Tresor.",
      };
      return byLang[lang];
    }
    return raw;
  };

  const handleBrowseOpen = async () => {
    setError(null);
    const chosen = await window.keybox.vault.pickOpenFile();
    if (chosen) {
      setSelectedPath(chosen);
      setMode("open");
    }
  };

  const handleBrowseCreate = async (defaultDir?: string) => {
    setError(null);
    const chosen = await window.keybox.vault.pickCreatePath(
      defaultDir,
      vaultName || "Mon-Coffre",
    );
    if (chosen) {
      setCreatePath(chosen);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPath || !unlockPassword) return;
    setBusy(true);
    setError(null);
    try {
      const state = await window.keybox.vault.open(selectedPath, unlockPassword);
      setUnlockPassword("");
      onUnlocked(state);
    } catch (err) {
      setError(mapUnlockError(err instanceof Error ? err.message : String(err)));
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (createPassword.length < 6) {
      setError(t.welcome.passwordTooShort);
      return;
    }
    if (createPassword !== confirmPassword) {
      setError(t.welcome.passwordMismatch);
      return;
    }

    let targetPath = createPath;
    if (!targetPath) {
      const chosen = await window.keybox.vault.pickCreatePath(
        drives[0]?.folderPath,
        vaultName || "Mon-Coffre",
      );
      if (!chosen) return;
      targetPath = chosen;
      setCreatePath(chosen);
    }

    setBusy(true);
    try {
      const state = await window.keybox.vault.create(
        targetPath,
        vaultName,
        createPassword,
      );
      setCreatePassword("");
      setConfirmPassword("");
      onUnlocked(state);
    } catch (err) {
      setError(mapUnlockError(err instanceof Error ? err.message : String(err)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between p-6">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img
            src="./icon.png"
            alt="KeyBox"
            className="w-10 h-10 rounded-xl border border-emerald-700/60"
          />
          <div>
            <div className="text-sm font-bold tracking-tight text-slate-100">
              {t.appTitle}
            </div>
            <div className="text-xs text-slate-400">{t.tagline}</div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5">
          <Languages className="w-3.5 h-3.5 text-slate-400" />
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as AppLanguage)}
            className="bg-transparent text-xs text-slate-200 focus:outline-none cursor-pointer"
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code} className="bg-slate-900">
                {l.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="max-w-5xl w-full mx-auto my-8 space-y-6">
        <div className="space-y-2 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-emerald-950/70 border border-emerald-800/70 text-emerald-300">
            <Lock className="w-3.5 h-3.5" />
            {t.welcome.badge}
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            {t.welcome.title}
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            {t.welcome.subtitle}
          </p>
        </div>

        {showSyncInfo ? (
          <SyncInfoCard compact onDismiss={() => setShowSyncInfo(false)} />
        ) : (
          <div>
            <button
              type="button"
              onClick={() => setShowSyncInfo(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-sky-800/60 text-xs text-sky-300 hover:text-white cursor-pointer"
            >
              <Info className="w-3.5 h-3.5" />
              {t.syncInfo.reopenButton}
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left column: recent vaults */}
          <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {t.welcome.recentTitle}
              </h2>
              <button
                type="button"
                onClick={handleBrowseOpen}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                {t.welcome.chooseOtherFile}
              </button>
            </div>

            {recentVaults.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                {t.welcome.noRecent}
              </p>
            ) : (
              <div className="space-y-2">
                {recentVaults.map((v) => {
                  const isSelected =
                    mode === "open" &&
                    selectedPath.toLowerCase() === v.filePath.toLowerCase();
                  return (
                    <div
                      key={v.filePath}
                      className={`group flex items-start justify-between gap-2 p-3 rounded-xl border transition cursor-pointer ${
                        isSelected
                          ? "bg-emerald-950/30 border-emerald-700/70"
                          : "bg-slate-950 border-slate-800 hover:border-slate-700"
                      }`}
                      onClick={() => {
                        setSelectedPath(v.filePath);
                        setMode("open");
                        setError(null);
                      }}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-slate-100 truncate">
                            {v.name}
                          </span>
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-slate-300 shrink-0">
                            {v.driveProvider === "local" ? (
                              <HardDrive className="w-2.5 h-2.5" />
                            ) : (
                              <Cloud className="w-2.5 h-2.5 text-sky-400" />
                            )}
                            {t.drives[v.driveProvider]}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {v.filePath}
                        </div>
                        {!v.exists && (
                          <div className="text-[11px] text-amber-400">
                            {t.welcome.missingFile}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveRecent(v.filePath);
                        }}
                        title={t.welcome.removeRecent}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="pt-2 border-t border-slate-800 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode("open");
                  setError(null);
                }}
                className={`flex-1 py-2 rounded-xl text-xs font-medium border cursor-pointer ${
                  mode === "open"
                    ? "bg-slate-800 border-slate-600 text-white"
                    : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
                }`}
              >
                {t.welcome.switchToOpen}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("create");
                  setError(null);
                }}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-medium border cursor-pointer ${
                  mode === "create"
                    ? "bg-emerald-600 border-emerald-500 text-white"
                    : "bg-slate-950 border-slate-800 text-slate-300 hover:text-white"
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                {t.welcome.switchToCreate}
              </button>
            </div>
          </div>

          {/* Right column: Unlock or Create */}
          <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5">
            {mode === "open" ? (
              <form onSubmit={handleUnlock} className="space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-emerald-950/60 border border-emerald-800/70 text-emerald-400">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    {t.welcome.unlockTitle}
                  </h2>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="text-[11px] text-slate-400">
                    {t.welcome.selectedFile}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono text-slate-200 truncate">
                      {selectedPath || "—"}
                    </span>
                    <button
                      type="button"
                      onClick={handleBrowseOpen}
                      className="text-xs text-emerald-400 hover:text-emerald-300 shrink-0 cursor-pointer"
                    >
                      {t.welcome.chooseOtherFile}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300">
                    {t.welcome.masterPasswordLabel}
                  </label>
                  <div className="relative">
                    <input
                      type={showUnlockPwd ? "text" : "password"}
                      value={unlockPassword}
                      onChange={(e) => setUnlockPassword(e.target.value)}
                      placeholder={t.welcome.masterPasswordPlaceholder}
                      autoFocus
                      className="w-full bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-xl px-3.5 py-2.5 pr-10 text-sm text-slate-100 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowUnlockPwd((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-200 cursor-pointer"
                    >
                      {showUnlockPwd ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800/70 text-xs text-rose-200">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy || !selectedPath || !unlockPassword}
                  className="w-full py-2.5 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white transition cursor-pointer"
                >
                  {busy ? t.welcome.unlocking : t.welcome.unlockButton}
                </button>
              </form>
            ) : (
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-emerald-950/60 border border-emerald-800/70 text-emerald-400">
                    <Plus className="w-4 h-4" />
                  </div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    {t.welcome.createTitle}
                  </h2>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300">
                    {t.welcome.vaultNameLabel}
                  </label>
                  <input
                    type="text"
                    value={vaultName}
                    onChange={(e) => setVaultName(e.target.value)}
                    placeholder={t.welcome.vaultNamePlaceholder}
                    className="w-full bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-xl px-3.5 py-2 text-sm text-slate-100 focus:outline-none"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-300">
                    {t.welcome.saveLocationLabel}
                  </label>

                  {drives.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] text-slate-400">
                        {t.welcome.detectedDrivesHint}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {drives.map((d) => (
                          <button
                            key={d.folderPath}
                            type="button"
                            onClick={() => handleBrowseCreate(d.folderPath)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 hover:border-sky-500 text-xs text-slate-200 cursor-pointer"
                          >
                            <Cloud className="w-3.5 h-3.5 text-sky-400" />
                            {d.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {onAndroid && (
                    <div className="text-[11px] text-slate-400">
                      {t.welcome.androidDriveHint}
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={createPath}
                      placeholder={
                        onAndroid
                          ? t.welcome.androidDriveHint
                          : drives[0]
                            ? `${drives[0].folderPath}\\${vaultName || "Mon-Coffre"}.keybox`
                            : "Documents\\Mon-Coffre.keybox"
                      }
                      className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-slate-300 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleBrowseCreate(drives[0]?.folderPath)}
                      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 shrink-0 cursor-pointer"
                    >
                      {t.welcome.browseLocation}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-300">
                      {t.welcome.masterPasswordLabel}
                    </label>
                    <div className="relative">
                      <input
                        type={showCreatePwd ? "text" : "password"}
                        value={createPassword}
                        onChange={(e) => setCreatePassword(e.target.value)}
                        placeholder={t.welcome.masterPasswordPlaceholder}
                        className="w-full bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-xl px-3.5 py-2 pr-9 text-sm text-slate-100 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCreatePwd((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-200 cursor-pointer"
                      >
                        {showCreatePwd ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-300">
                      {t.welcome.confirmPasswordLabel}
                    </label>
                    <input
                      type={showCreatePwd ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder={t.welcome.confirmPasswordPlaceholder}
                      className="w-full bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-xl px-3.5 py-2 text-sm text-slate-100 focus:outline-none"
                    />
                  </div>
                </div>

                <StrengthBadge password={createPassword} showBar />

                {error && (
                  <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800/70 text-xs text-rose-200">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy || !createPassword || !confirmPassword}
                  className="w-full py-2.5 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white transition cursor-pointer"
                >
                  {busy ? t.welcome.creating : t.welcome.createButton}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-5xl w-full mx-auto text-[11px] text-slate-500 flex items-center justify-between">
        <span>IA For EveryOne — MIT Open Source</span>
        <span>Argon2id (64 MiB) · AES-256-GCM · 100 % offline</span>
      </div>
    </div>
  );
}
