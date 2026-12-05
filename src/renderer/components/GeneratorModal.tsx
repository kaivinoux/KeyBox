import React, { useCallback, useEffect, useState } from "react";
import { Check, Copy, RefreshCw, Sparkles, X } from "lucide-react";
import {
  generatePassphrase,
  generateRandomPassword,
} from "../../shared/passwordGenerator.js";
import type {
  PassphraseOptions,
  RandomPasswordOptions,
} from "../../shared/types.js";
import { formatMessage } from "../../shared/i18n.js";
import { useI18n } from "../i18n/I18nContext.js";
import { StrengthBadge } from "./StrengthBadge.js";

interface GeneratorModalProps {
  open: boolean;
  onClose: () => void;
  onApply?: (password: string) => void;
}

export function GeneratorModal({
  open,
  onClose,
  onApply,
}: GeneratorModalProps) {
  const { lang, t } = useI18n();
  const [mode, setMode] = useState<"random" | "passphrase">("random");
  const [randomOpts, setRandomOpts] = useState<RandomPasswordOptions>({
    length: 20,
    uppercase: true,
    lowercase: true,
    digits: true,
    symbols: true,
    excludeAmbiguous: true,
  });
  const [phraseOpts, setPhraseOpts] = useState<PassphraseOptions>({
    wordCount: 4,
    separator: "-",
    capitalize: true,
    appendDigit: true,
    language: lang === "fr" ? "fr" : "en",
  });
  const [generated, setGenerated] = useState("");
  const [copiedNotice, setCopiedNotice] = useState(false);

  const regenerate = useCallback(() => {
    const next =
      mode === "random"
        ? generateRandomPassword(randomOpts)
        : generatePassphrase(phraseOpts);
    setGenerated(next);
    setCopiedNotice(false);
  }, [mode, randomOpts, phraseOpts]);

  useEffect(() => {
    if (open) {
      regenerate();
    }
  }, [open, regenerate]);

  if (!open) return null;

  const handleCopy = async () => {
    await window.keybox.system.copySecret(generated);
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-950/70 border border-emerald-800/70 text-emerald-300">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                {t.generator.title}
              </h3>
              <p className="text-xs text-slate-400">{t.generator.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => setMode("random")}
              className={`py-2 px-3 rounded-lg text-xs font-medium transition cursor-pointer ${
                mode === "random"
                  ? "bg-emerald-600 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {t.generator.modeRandom}
            </button>
            <button
              type="button"
              onClick={() => setMode("passphrase")}
              className={`py-2 px-3 rounded-lg text-xs font-medium transition cursor-pointer ${
                mode === "passphrase"
                  ? "bg-emerald-600 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {t.generator.modePassphrase}
            </button>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="flex items-center gap-2">
              <code className="flex-1 font-mono text-sm text-emerald-300 break-all select-all">
                {generated}
              </code>
              <button
                type="button"
                onClick={regenerate}
                title={t.generator.regenerate}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer shrink-0"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleCopy}
                title={t.generator.copyPassword}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer shrink-0"
              >
                {copiedNotice ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
            <StrengthBadge password={generated} showBar />
          </div>

          {mode === "random" ? (
            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>
                    {formatMessage(t.generator.lengthLabel, {
                      len: randomOpts.length,
                    })}
                  </span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={48}
                  value={randomOpts.length}
                  onChange={(e) =>
                    setRandomOpts((prev) => ({
                      ...prev,
                      length: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ["uppercase", t.generator.uppercase],
                    ["lowercase", t.generator.lowercase],
                    ["digits", t.generator.digits],
                    ["symbols", t.generator.symbols],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={randomOpts[key]}
                      onChange={(e) =>
                        setRandomOpts((prev) => ({
                          ...prev,
                          [key]: e.target.checked,
                        }))
                      }
                      className="accent-emerald-500"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>

              <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={randomOpts.excludeAmbiguous}
                  onChange={(e) =>
                    setRandomOpts((prev) => ({
                      ...prev,
                      excludeAmbiguous: e.target.checked,
                    }))
                  }
                  className="accent-emerald-500"
                />
                <span>{t.generator.excludeAmbiguous}</span>
              </label>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>
                    {formatMessage(t.generator.wordCountLabel, {
                      count: phraseOpts.wordCount,
                    })}
                  </span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={8}
                  value={phraseOpts.wordCount}
                  onChange={(e) =>
                    setPhraseOpts((prev) => ({
                      ...prev,
                      wordCount: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-slate-400 mb-1">
                    {t.generator.separatorLabel}
                  </div>
                  <select
                    value={phraseOpts.separator}
                    onChange={(e) =>
                      setPhraseOpts((prev) => ({
                        ...prev,
                        separator: e.target.value as "-" | "." | "_" | " ",
                      }))
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-slate-100"
                  >
                    <option value="-">Tiret (-)</option>
                    <option value=".">Point (.)</option>
                    <option value="_">Underscore (_)</option>
                    <option value=" ">Espace</option>
                  </select>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-slate-400 mb-1">
                    {t.generator.wordLanguage}
                  </div>
                  <select
                    value={phraseOpts.language}
                    onChange={(e) =>
                      setPhraseOpts((prev) => ({
                        ...prev,
                        language: e.target.value as "fr" | "en",
                      }))
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-slate-100"
                  >
                    <option value="fr">Français</option>
                    <option value="en">English</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={phraseOpts.capitalize}
                    onChange={(e) =>
                      setPhraseOpts((prev) => ({
                        ...prev,
                        capitalize: e.target.checked,
                      }))
                    }
                    className="accent-emerald-500"
                  />
                  <span>{t.generator.capitalizeWords}</span>
                </label>
                <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={phraseOpts.appendDigit}
                    onChange={(e) =>
                      setPhraseOpts((prev) => ({
                        ...prev,
                        appendDigit: e.target.checked,
                      }))
                    }
                    className="accent-emerald-500"
                  />
                  <span>{t.generator.appendDigit}</span>
                </label>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-800 bg-slate-950/60">
          <button
            type="button"
            onClick={handleCopy}
            className="px-3.5 py-2 rounded-xl text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 cursor-pointer"
          >
            {copiedNotice ? t.generator.copied : t.generator.copyPassword}
          </button>
          {onApply && (
            <button
              type="button"
              onClick={() => {
                onApply(generated);
                onClose();
              }}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
            >
              {t.generator.usePassword}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
