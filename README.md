<p align="center">
  <img src="build/icon.png" width="120" height="120" alt="IA For EveryOne — KeyBox" />
</p>

<h1 align="center">IA For EveryOne — KeyBox (Windows &amp; Android)</h1>

<p align="center">
  <strong><a href="#français">Français</a></strong> · <strong><a href="#english">English</a></strong>
</p>

<p align="center">
  <strong>Disponible en 6 langues :</strong> Français · English · Español · Português · Italiano · Deutsch
</p>

---

## Français

Gestionnaire de mots de passe **100 % local et hors ligne** reposant sur un seul fichier **`.keybox` chiffré** (`Argon2id` + `AES-256-GCM`) compatible à l’identique entre **Windows** et **Android**. Tu peux placer ton coffre dans **OneDrive, Google Drive, Dropbox ou Nextcloud** pour partager tes identifiants entre tes appareils, sans aucun serveur tiers.

**Aucune publicité · Aucun compte · Aucune télémétrie · Aucune connexion réseau.**

### Fonctionnalités

1. **Coffre `.keybox` chiffré localement (`KEYBOX01`) :**
   - Dérivation **Argon2id** (64 MiB, 3 passes) + chiffrement authentifié **AES-256-GCM** (en-tête authentifié en AAD, sel et IV régénérés à chaque sauvegarde).
   - Verrouillage automatique après inactivité ou mise en veille Windows (`powerMonitor`), effacement automatique du presse-papier (marqué sensible sous Android 13+).
2. **Auto-Type Windows universel (`Ctrl + Alt + P`) :**
   - Raccourci global fonctionnant depuis n’importe quel logiciel Windows (navigateurs, Steam, Discord, terminaux, clients lourds) avec mini-palette flottante de sélection rapide et mode **Direct si 1 seul compte**.
   - Injection clavier Unicode via Win32 `SendInput` (`KEYEVENTF_UNICODE`) indépendante du clavier (AZERTY/QWERTY/symboles/accents) avec attente du relâchement des modificateurs et vérification stricte de la fenêtre cible.
   - Règles par logiciel (`appMatch`), séquences personnalisables (`{USERNAME}`, `{PASSWORD}`, `{TOTP}`, `{TAB}`, `{ENTER}`, `{DELAY ms}`, `{CLEAR}`), icône dans la barre des tâches (Tray), **démarrage automatique avec Windows** (classique + tâche AppX Microsoft Store) et repli presse-papier si la cible est en mode Administrateur (UIPI).
3. **Version Android locale (APK sans permission réseau) :**
   - Ouverture et création de fichiers `.keybox` via le sélecteur système Android (SAF) dans Google Drive, Nextcloud ou stockage local.
   - Rappel intégré à l’ouverture et dans **Paramètres → Infos** : Android ne met pas à jour le Drive en arrière-plan lorsque l’app est fermée (relecture à l’ouverture, à la reprise, avant sauvegarde et sur le bouton **Synchroniser**) ; Google Drive et Nextcloud gèrent lecture + écriture tandis qu’OneDrive Android peut ouvrir en lecture seule (utiliser *Enregistrer une copie* si nécessaire).
4. **Partage sur Drive & fusion 3-voies sans conflit :**
   - Si le fichier `.keybox` a été modifié entre-temps sur un autre appareil, KeyBox relit et **fusionne les entrées une par une** avant d’écrire, tout en conservant **5 sauvegardes locales chiffrées** hors Drive.
5. **Audit, Générateur, 2FA TOTP & Import CSV :**
   - Score de santé global /100 (mots de passe réutilisés, faibles, doublons, comptes sensibles anciens).
   - Générateur aléatoire et **phrases secrètes Diceware (FR/EN)** + codes **2FA TOTP (RFC 6238)**.
   - Import CSV avec aperçu **Dry-Run** (Chrome, Edge, Brave, Firefox, Bitwarden, KeePass) + export CSV/JSON à la demande.

### Commandes de développement & packaging

> Sous PowerShell Windows, utilise `npm.cmd` si l’exécution de scripts `.ps1` est restreinte.

```powershell
npm.cmd install
npm.cmd test
npm.cmd run build
npm.cmd start
npm.cmd run dist:win      # Installeur NSIS (.exe) + ZIP portable
npm.cmd run dist:store    # Paquet Microsoft Store (.appx)
npm.cmd run cap:sync      # Synchronise dist/ vers android/
```

---

## English

A **100% local, offline** password manager for **Windows and Android** built around a single encrypted **`.keybox` file** (`Argon2id` + `AES-256-GCM`) that you can store in **OneDrive, Google Drive, Dropbox, or Nextcloud** to share across devices without any proprietary cloud backend.

**No ads · No account · No telemetry · Zero network connections (no `INTERNET` permission on Android).**

### Features

1. **Identical `.keybox` (`KEYBOX01`) Format Across Windows & Android:** Argon2id (64 MiB, 3 passes) + AES-256-GCM with AAD-authenticated headers, fresh salt & IV on every write, auto-lock on idle/sleep, and timed clipboard clearing (`EXTRA_IS_SENSITIVE` on Android 13+).
2. **Universal Windows Auto-Type (`Ctrl + Alt + P`):** Win32 `SendInput` Unicode typing across browsers and desktop apps, customizable sequences (`{USERNAME}`, `{PASSWORD}`, `{TOTP}`, `{TAB}`, `{ENTER}`, `{DELAY ms}`, `{CLEAR}`), system tray support, **launch on Windows startup** toggle (standard & Store MSIX `StartupTask`), and persistent keep-open mode when filling username then password across two steps.
3. **Android App (Zero Network Permission):** Opens/creates `.keybox` files via Android’s native document picker (SAF) in Google Drive, Nextcloud, or local storage, with clear in-app info at launch and in **Settings → Info** explaining manual/on-open sync and OneDrive read-only behavior.
4. **Conflict-Safe 3-Way Drive Merging:** Detects concurrent edits on disk and deterministically merges entry-by-entry before saving while keeping **5 rotating local encrypted backups**.
5. **100% Offline Security Audit, Generator & TOTP 2FA:** /100 health score, Diceware (FR/EN) + unbiased random password generator, real-time RFC 6238 TOTP codes, and Dry-Run CSV import / backup export.
6. **6 Languages:** Français, English, Español, Português, Italiano, Deutsch.

### Development & Packaging Commands

```powershell
npm.cmd install
npm.cmd test
npm.cmd run build
npm.cmd start
npm.cmd run dist:win      # Windows NSIS installer (.exe) + portable .zip
npm.cmd run dist:store    # Microsoft Store package (.appx)
npm.cmd run cap:sync      # Sync web build into Capacitor Android project
```
