# Privacy Policy — IA For EveryOne — KeyBox

**Last updated:** December 5, 2026

`IA For EveryOne — KeyBox` is an open-source, **100% offline and local** password manager for Windows and Android. **The project and its maintainer do not operate any backend servers, never require an account, never display ads, and never collect, store, track, or transmit any user data.**

## 1. Zero Network Connections

`IA For EveryOne — KeyBox` makes **zero outbound network requests** on both Windows and Android:
- No telemetry, no analytics, no crash reporting, no usage tracking.
- No proprietary cloud servers, no account creation, no advertising SDKs.
- No automatic update checks or password breach API lookups.
- On Android, the app requests **no network permission (`INTERNET`)** and sets `android:allowBackup="false"`.

## 2. Cryptographic & Local Storage Design

- **Encrypted `.keybox` container:** Vault data is encrypted locally with **Argon2id** key derivation (`64 MiB`, 3 passes) and **AES-256-GCM** authenticated encryption (authenticating the file header via AAD). A fresh random salt and IV are generated on every save. Windows (Electron/Node) and Android (Capacitor WebCrypto + `hash-wasm`) use the exact same binary format (`KEYBOX01`).
- **Shared Drive synchronization:** KeyBox never connects directly to Google Drive, OneDrive, Dropbox, or Nextcloud APIs. On Windows, you save your encrypted `.keybox` file inside your own local synced folder. On Android, you open or create the `.keybox` file via Android’s native document picker (Storage Access Framework) and KeyBox refreshes it on open, resume, manual Sync, or before saving using deterministic 3-way entry merging.
- **No master password persistence:** Your master password and vault entries are never written unencrypted to disk or localStorage. On Android 13+ (API 33+), copied secrets are marked sensitive (`ClipDescription.EXTRA_IS_SENSITIVE`).
- **Local backups & settings:** Rotating encrypted pre-save snapshots (`.keybox.bak`, up to 5 per vault) and non-secret metadata (recent vault paths/URIs, UI language, auto-lock timeout) are stored strictly locally in your Electron `userData` folder (Windows) or private app storage `filesDir` (Android).
- **User-triggered actions only:** Plaintext CSV/JSON exports or moving an imported CSV file to the Windows Recycle Bin occur only when you explicitly click and confirm.

## 3. Source Code Transparency

Licensed under MIT ([LICENSE](https://github.com/kaivinoux/KeyBox/blob/main/LICENSE)). Every line of source code can be inspected at:
https://github.com/kaivinoux/KeyBox
