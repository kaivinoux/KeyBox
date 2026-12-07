import type {
  CsvFormatSource,
  DriveProvider,
  EntryCategory,
  StrengthIssueCode,
  StrengthLevel,
} from "./types.js";

export type AppLanguage = "fr" | "en" | "es" | "pt" | "it" | "de";

export const SUPPORTED_LANGUAGES: Array<{ code: AppLanguage; label: string }> = [
  { code: "fr", label: "Français" },
  { code: "en", label: "English" },
  { code: "es", label: "Español" },
  { code: "pt", label: "Português" },
  { code: "it", label: "Italiano" },
  { code: "de", label: "Deutsch" },
];

export const DEFAULT_LANGUAGE: AppLanguage = "fr";

export function normalizeLanguage(raw: string | null | undefined): AppLanguage {
  if (!raw) return DEFAULT_LANGUAGE;
  const lower = raw.toLowerCase();
  if (lower.startsWith("en")) return "en";
  if (lower.startsWith("es")) return "es";
  if (lower.startsWith("pt")) return "pt";
  if (lower.startsWith("it")) return "it";
  if (lower.startsWith("de")) return "de";
  return "fr";
}

export function getLocaleForLanguage(lang: AppLanguage): string {
  switch (lang) {
    case "en":
      return "en-US";
    case "es":
      return "es-ES";
    case "pt":
      return "pt-PT";
    case "it":
      return "it-IT";
    case "de":
      return "de-DE";
    case "fr":
    default:
      return "fr-FR";
  }
}

export function formatMessage(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in vars ? String(vars[key]) : `{${key}}`,
  );
}

export interface TranslationBundle {
  appTitle: string;
  tagline: string;
  tabs: {
    vault: string;
    audit: string;
    transfer: string;
    privacy: string;
  };
  categories: Record<EntryCategory, string>;
  drives: Record<DriveProvider, string>;
  strengthLevels: Record<StrengthLevel, string>;
  strengthIssues: Record<StrengthIssueCode, string>;
  csvFormats: Record<CsvFormatSource, string>;
  syncInfo: {
    title: string;
    subtitle: string;
    pointNoPushTitle: string;
    pointNoPushBody: string;
    pointProvidersTitle: string;
    pointProvidersBody: string;
    dismissButton: string;
    reopenButton: string;
    readOnlyWarning: string;
  };
  welcome: {
    badge: string;
    title: string;
    subtitle: string;
    recentTitle: string;
    noRecent: string;
    missingFile: string;
    removeRecent: string;
    unlockTitle: string;
    selectedFile: string;
    masterPasswordLabel: string;
    masterPasswordPlaceholder: string;
    unlockButton: string;
    unlocking: string;
    chooseOtherFile: string;
    createTitle: string;
    vaultNameLabel: string;
    vaultNamePlaceholder: string;
    confirmPasswordLabel: string;
    confirmPasswordPlaceholder: string;
    passwordMismatch: string;
    passwordTooShort: string;
    saveLocationLabel: string;
    detectedDrivesHint: string;
    androidDriveHint: string;
    browseLocation: string;
    createButton: string;
    creating: string;
    switchToCreate: string;
    switchToOpen: string;
  };
  header: {
    vaultBadge: string;
    revision: string;
    diskChangedBanner: string;
    syncNow: string;
    syncing: string;
    syncedOk: string;
    mergedToast: string;
    masterChangedConflict: string;
    generatorButton: string;
    lockButton: string;
    autoLockLabel: string;
    clipboardBanner: string;
    clearClipboardNow: string;
  };
  vault: {
    searchPlaceholder: string;
    allCategories: string;
    favoritesOnly: string;
    trashView: string;
    addEntry: string;
    backToList: string;
    emptyTitle: string;
    emptyBody: string;
    noSelectionTitle: string;
    noSelectionBody: string;
    titleLabel: string;
    usernameLabel: string;
    passwordLabel: string;
    urlLabel: string;
    categoryLabel: string;
    totpLabel: string;
    totpPlaceholder: string;
    totpInvalid: string;
    totpExpiresIn: string;
    notesLabel: string;
    favoriteToggle: string;
    copyUsername: string;
    copyPassword: string;
    copyTotp: string;
    openUrl: string;
    showPassword: string;
    hidePassword: string;
    generateHere: string;
    saveChanges: string;
    saving: string;
    cancelEdit: string;
    editEntry: string;
    moveToTrash: string;
    restoreEntry: string;
    deleteForever: string;
    confirmDeleteForever: string;
    updatedLabel: string;
    passwordAgeLabel: string;
    daysAgo: string;
    today: string;
  };
  generator: {
    title: string;
    subtitle: string;
    modeRandom: string;
    modePassphrase: string;
    lengthLabel: string;
    uppercase: string;
    lowercase: string;
    digits: string;
    symbols: string;
    excludeAmbiguous: string;
    wordCountLabel: string;
    separatorLabel: string;
    capitalizeWords: string;
    appendDigit: string;
    wordLanguage: string;
    regenerate: string;
    copyPassword: string;
    usePassword: string;
    copied: string;
  };
  audit: {
    scoreTitle: string;
    scoreSubtitle: string;
    totalAccounts: string;
    reusedTitle: string;
    weakTitle: string;
    duplicatesTitle: string;
    oldSensitiveTitle: string;
    missingTotpNote: string;
    allGood: string;
    sharedAcross: string;
    fixEntry: string;
    inspectDuplicates: string;
    noWeak: string;
    noReused: string;
    noDuplicates: string;
    noOldSensitive: string;
  };
  transfer: {
    importTitle: string;
    importSubtitle: string;
    chooseCsvButton: string;
    detectedFormat: string;
    previewSummary: string;
    skipDuplicates: string;
    importNewButton: string;
    importing: string;
    importDone: string;
    trashCsvWarning: string;
    trashCsvButton: string;
    csvTrashedOk: string;
    exportTitle: string;
    exportSubtitle: string;
    exportCsvButton: string;
    exportJsonButton: string;
    exportWarning: string;
    driveSyncTitle: string;
    driveSyncSubtitle: string;
    currentPath: string;
    moveToDriveButton: string;
    changeMasterTitle: string;
    currentMasterLabel: string;
    newMasterLabel: string;
    confirmNewMasterLabel: string;
    changeMasterButton: string;
    masterChangedOk: string;
    backupsTitle: string;
    backupsSubtitle: string;
    noBackups: string;
    openBackupsFolder: string;
    preferencesTitle: string;
    autoLockMinutes: string;
    clipboardSeconds: string;
    savePrefsButton: string;
    prefsSavedOk: string;
    launchAtStartupLabel: string;
    launchAtStartupBlockedHint: string;
    infoSectionTitle: string;
  };
  privacy: {
    title: string;
    subtitle: string;
    points: Array<{ title: string; body: string }>;
  };
  autoType: {
    sectionTitle: string;
    appMatchLabel: string;
    appMatchPlaceholder: string;
    sequenceLabel: string;
    sequenceHint: string;
    autoTypeButton: string;
    pickerTitle: string;
    pickerTargetLabel: string;
    pickerSearchPlaceholder: string;
    pickerNoMatch: string;
    pickerModeDefault: string;
    pickerModeUser: string;
    pickerModePass: string;
    pickerModeTotp: string;
    pickerTypeAction: string;
    pickerCancel: string;
    pickerLockedTitle: string;
    pickerLockedBody: string;
    pickerOpenKeybox: string;
    pickerDirectToggle: string;
    pickerPin: string;
    pickerUnpin: string;
    pickerTypedUsername: string;
    pickerTypedPassword: string;
    pickerTypedTotp: string;
    matchReasons: Record<"app-match" | "domain" | "title" | "other", string>;
    shortcutLabel: string;
    directSingleMatchLabel: string;
    minimizeToTrayLabel: string;
    trayOpen: string;
    trayLock: string;
    trayMinimizeOnClose: string;
    trayLaunchAtStartup: string;
    trayQuit: string;
    uipiBlocked: string;
    windowLost: string;
    shortcutConflict: string;
    sentSuccess: string;
  };
}

const FR: TranslationBundle = {
  appTitle: "IA For EveryOne — KeyBox",
  tagline: "Coffre local chiffré, partage Drive & tri de mots de passe",
  tabs: {
    vault: "Coffre",
    audit: "Audit & Tri",
    transfer: "Paramètres & Drive",
    privacy: "Confidentialité",
  },
  categories: {
    general: "Général",
    web: "Sites Web",
    bank: "Banques",
    admin: "Administratif",
    work: "Travail & Outils",
    shopping: "Achats",
    social: "Réseaux",
    gaming: "Jeux",
  },
  drives: {
    onedrive: "OneDrive",
    gdrive: "Google Drive",
    dropbox: "Dropbox",
    nextcloud: "Nextcloud",
    icloud: "iCloud Drive",
    local: "Stockage local",
  },
  strengthLevels: {
    empty: "Vide",
    "very-weak": "Très faible",
    weak: "Faible",
    fair: "Moyen",
    strong: "Solide",
    "very-strong": "Excellent",
  },
  strengthIssues: {
    empty: "Aucun mot de passe renseigné",
    "too-short": "Moins de 10 caractères",
    "low-variety": "Manque de variété (majuscules, chiffres, symboles)",
    "common-password": "Mot de passe très courant / devinable",
    "keyboard-sequence": "Suite logique ou clavier (azerty, 123456…)",
    "repeated-chars": "Caractères répétés à la suite",
    "date-pattern": "Contient une année ou date évidente",
  },
  csvFormats: {
    "chrome-edge-brave": "Chrome / Edge / Brave",
    firefox: "Firefox",
    bitwarden: "Bitwarden",
    keepass: "KeePass CSV",
    generic: "CSV générique",
    unknown: "Format non reconnu",
  },
  syncInfo: {
    title: "Comment fonctionne la synchronisation Drive sur Android & PC",
    subtitle: "100 % sans serveur propriétaire · Fusion 3-voies locale",
    pointNoPushTitle: "Pas de push « à la seconde » en veille",
    pointNoPushBody:
      "Comme KeyBox ne passe par aucun serveur intermédiaire, le téléphone ne reçoit pas de notification push quand le PC modifie le coffre. La mise à jour se fait automatiquement dès que tu ouvres ou reviens dans l’application, avant chaque sauvegarde, ou via le bouton Synchroniser.",
    pointProvidersTitle: "Comportement des applis Drive sur Android",
    pointProvidersBody:
      "Google Drive et Nextcloud gèrent très bien la lecture et l’écriture directe via le sélecteur Android. Selon les versions, OneDrive Android peut ouvrir certains fichiers tiers en lecture seule : dans ce cas, la lecture fonctionne, mais il faudra utiliser « Enregistrer une copie » pour réécrire, ou privilégier Google Drive / Nextcloud / Syncthing.",
    dismissButton: "J’ai compris",
    reopenButton: "Infos synchro Drive",
    readOnlyWarning:
      "Ce fournisseur Drive a ouvert le fichier en lecture seule sur Android. Utilise « Enregistrer une copie » dans Paramètres & Drive (ou utilise Google Drive / Nextcloud).",
  },
  welcome: {
    badge: "100 % local · Argon2id + AES-256-GCM · Zéro serveur",
    title: "Ton coffre chiffré, chez toi ou sur ton Drive",
    subtitle:
      "Un seul fichier .keybox illisible sans l’application et ton mot de passe maître. Place-le dans Google Drive, OneDrive ou Nextcloud pour retrouver le même coffre entre ton PC et ton téléphone.",
    recentTitle: "Coffres récents",
    noRecent: "Aucun coffre ouvert récemment sur cet appareil.",
    missingFile: "Fichier introuvable ou inaccessible",
    removeRecent: "Retirer de la liste",
    unlockTitle: "Déverrouiller le coffre",
    selectedFile: "Fichier sélectionné",
    masterPasswordLabel: "Mot de passe maître",
    masterPasswordPlaceholder: "Saisis ton mot de passe maître…",
    unlockButton: "Déverrouiller",
    unlocking: "Déchiffrement Argon2id…",
    chooseOtherFile: "Ouvrir un fichier .keybox…",
    createTitle: "Créer un nouveau coffre .keybox",
    vaultNameLabel: "Nom du coffre",
    vaultNamePlaceholder: "Ex. Coffre Perso",
    confirmPasswordLabel: "Confirmer le mot de passe maître",
    confirmPasswordPlaceholder: "Répète le mot de passe maître…",
    passwordMismatch: "Les deux mots de passe ne correspondent pas.",
    passwordTooShort: "Choisis au moins 6 caractères pour le mot de passe maître.",
    saveLocationLabel: "Où enregistrer le fichier ?",
    detectedDrivesHint: "Dossiers Drive détectés sur ce PC :",
    androidDriveHint:
      "Appuie sur « Choisir un dossier… » puis sélectionne Google Drive, Nextcloud ou le stockage du téléphone.",
    browseLocation: "Choisir l’emplacement…",
    createButton: "Créer et ouvrir le coffre",
    creating: "Chiffrement initial…",
    switchToCreate: "Créer un coffre",
    switchToOpen: "Ouvrir un coffre",
  },
  header: {
    vaultBadge: "Chiffré local",
    revision: "Rév. {rev}",
    diskChangedBanner: "Modification détectée sur le fichier Drive",
    syncNow: "Synchroniser",
    syncing: "Fusion…",
    syncedOk: "Coffre à jour (rév. {rev}).",
    mergedToast: "{count} modification(s) récupérée(s) depuis le Drive et fusionnée(s).",
    masterChangedConflict:
      "Le fichier sur le Drive utilise un autre mot de passe maître (modifié ailleurs). Utilise « Enregistrer une copie » dans Paramètres & Drive pour ne rien perdre.",
    generatorButton: "Générateur",
    lockButton: "Verrouiller",
    autoLockLabel: "Verrouillage auto : {min} min",
    clipboardBanner: "Secret copié — effacement du presse-papier dans {sec} s",
    clearClipboardNow: "Effacer maintenant",
  },
  vault: {
    searchPlaceholder: "Rechercher un site, login, URL ou note…",
    allCategories: "Toutes",
    favoritesOnly: "Favoris",
    trashView: "Corbeille ({count})",
    addEntry: "Nouveau compte",
    backToList: "← Retour à la liste",
    emptyTitle: "Ce coffre est encore vide",
    emptyBody:
      "Ajoute ton premier compte manuellement ou importe tes mots de passe Chrome / Edge / Firefox dans l’onglet Paramètres & Drive.",
    noSelectionTitle: "Sélectionne un compte",
    noSelectionBody:
      "Clique sur une entrée pour afficher, copier son mot de passe, voir son code 2FA ou le modifier.",
    titleLabel: "Nom / Service",
    usernameLabel: "Identifiant / Email",
    passwordLabel: "Mot de passe",
    urlLabel: "Adresse web (URL)",
    categoryLabel: "Catégorie",
    totpLabel: "Code 2FA (Secret Base32 ou otpauth://)",
    totpPlaceholder: "Optionnel : JBSWY3DPEHPK3PXP ou otpauth://totp/…",
    totpInvalid: "Secret TOTP invalide",
    totpExpiresIn: "Expire dans {sec} s",
    notesLabel: "Notes privées",
    favoriteToggle: "Favori",
    copyUsername: "Copier l’identifiant",
    copyPassword: "Copier le mot de passe",
    copyTotp: "Copier le code 2FA",
    openUrl: "Ouvrir le site",
    showPassword: "Afficher",
    hidePassword: "Masquer",
    generateHere: "Générer",
    saveChanges: "Enregistrer",
    saving: "Chiffrement…",
    cancelEdit: "Annuler",
    editEntry: "Modifier",
    moveToTrash: "Mettre à la corbeille",
    restoreEntry: "Restaurer",
    deleteForever: "Supprimer définitivement",
    confirmDeleteForever: "Confirmer la suppression définitive ?",
    updatedLabel: "Modifié le",
    passwordAgeLabel: "Mot de passe changé",
    daysAgo: "il y a {days} j",
    today: "aujourd’hui",
  },
  generator: {
    title: "Générateur de mots de passe",
    subtitle: "Génération 100 % locale sans biais statistique.",
    modeRandom: "Aléatoire robuste",
    modePassphrase: "Phrase facile à retenir",
    lengthLabel: "Longueur : {len} caractères",
    uppercase: "Majuscules (A-Z)",
    lowercase: "Minuscules (a-z)",
    digits: "Chiffres (0-9)",
    symbols: "Symboles (!@#…)",
    excludeAmbiguous: "Éviter ambigus (O/0, l/1/I)",
    wordCountLabel: "Nombre de mots : {count}",
    separatorLabel: "Séparateur",
    capitalizeWords: "Majuscule sur chaque mot",
    appendDigit: "Ajouter un nombre",
    wordLanguage: "Dictionnaire",
    regenerate: "Régénérer",
    copyPassword: "Copier",
    usePassword: "Utiliser ce mot de passe",
    copied: "Copié !",
  },
  audit: {
    scoreTitle: "Score de santé du coffre",
    scoreSubtitle:
      "Analyse 100 % locale : aucune fuite, aucune requête réseau.",
    totalAccounts: "{count} comptes actifs",
    reusedTitle: "Mots de passe réutilisés",
    weakTitle: "Mots de passe faibles",
    duplicatesTitle: "Doublons probables (même site + login)",
    oldSensitiveTitle: "Comptes sensibles anciens (> 1 an)",
    missingTotpNote: "{count} compte(s) Banque/Admin/Travail sans code 2FA enregistré.",
    allGood: "Rien à signaler sur ce critère.",
    sharedAcross: "Utilisé sur {count} comptes ({mask})",
    fixEntry: "Corriger",
    inspectDuplicates: "Voir",
    noWeak: "Aucun mot de passe faible détecté.",
    noReused: "Chaque compte a son propre mot de passe unique.",
    noDuplicates: "Aucun doublon détecté.",
    noOldSensitive: "Tous tes comptes sensibles ont été mis à jour récemment.",
  },
  transfer: {
    importTitle: "Importer depuis Chrome, Edge, Firefox, Bitwarden ou KeePass (.csv)",
    importSubtitle:
      "Aperçu avant import (Dry-Run) avec détection automatique des doublons déjà présents dans ton coffre.",
    chooseCsvButton: "Choisir un fichier .csv…",
    detectedFormat: "Format détecté : {format}",
    previewSummary:
      "{total} lignes lues · {newCount} nouveaux · {dupCount} déjà dans le coffre · {weakCount} faibles",
    skipDuplicates: "Ignorer les doublons exacts",
    importNewButton: "Importer {count} compte(s)",
    importing: "Import & chiffrement…",
    importDone: "{count} compte(s) importé(s) et chiffré(s) dans le coffre.",
    trashCsvWarning:
      "Attention sécurité : ce fichier CSV contient tes mots de passe en clair sur l’appareil.",
    trashCsvButton: "Envoyer le fichier CSV à la Corbeille Windows",
    csvTrashedOk: "Le fichier CSV en clair a été envoyé à la Corbeille Windows.",
    exportTitle: "Export de secours (zéro enfermement)",
    exportSubtitle:
      "Exporte une copie lisible de tes comptes si tu veux migrer ou faire une sauvegarde hors-ligne.",
    exportCsvButton: "Exporter en CSV…",
    exportJsonButton: "Exporter en JSON…",
    exportWarning:
      "Un export CSV ou JSON n’est PAS chiffré. Supprime-le ou place-le sur un support sûr après usage.",
    driveSyncTitle: "Partage Drive & emplacement du fichier",
    driveSyncSubtitle:
      "Place ton fichier .keybox dans Google Drive, OneDrive, Dropbox ou Nextcloud. KeyBox fusionne les entrées automatiquement si un autre appareil l’a modifié entre-temps.",
    currentPath: "Fichier actuel",
    moveToDriveButton: "Enregistrer une copie dans un dossier Drive / autre emplacement…",
    changeMasterTitle: "Changer le mot de passe maître",
    currentMasterLabel: "Mot de passe maître actuel",
    newMasterLabel: "Nouveau mot de passe maître",
    confirmNewMasterLabel: "Confirmer le nouveau mot de passe",
    changeMasterButton: "Mettre à jour le chiffrement",
    masterChangedOk: "Mot de passe maître mis à jour et fichier rechiffré.",
    backupsTitle: "Sauvegardes locales automatiques",
    backupsSubtitle:
      "Les 5 dernières versions chiffrées avant modification sont conservées localement sur cet appareil (hors Drive).",
    noBackups: "Aucune sauvegarde antérieure pour ce coffre pour l’instant.",
    openBackupsFolder: "Ouvrir le dossier des sauvegardes",
    preferencesTitle: "Sécurité & paramètres",
    autoLockMinutes: "Verrouillage automatique après inactivité (minutes)",
    clipboardSeconds: "Effacement du presse-papier après copie (secondes)",
    savePrefsButton: "Appliquer",
    prefsSavedOk: "Préférences enregistrées.",
    launchAtStartupLabel: "Ouvrir KeyBox automatiquement au démarrage de Windows",
    launchAtStartupBlockedHint:
      "Le démarrage automatique est bloqué dans les paramètres Windows : réactive KeyBox dans Paramètres → Applications → Démarrage.",
    infoSectionTitle: "Infos dans les paramètres — Synchronisation Drive & limites Android",
  },
  privacy: {
    title: "100 % local, chiffré et vérifiable",
    subtitle:
      "Aucune pub, aucun compte cloud propriétaire, aucune télémétrie et zéro connexion réseau.",
    points: [
      {
        title: "Chiffrement fort Argon2id + AES-256-GCM",
        body: "Ton mot de passe maître n’est jamais écrit sur disque. Chaque sauvegarde génère un nouveau sel Argon2id (64 MiB) et un nouvel IV AES-256-GCM authentifié avec l’en-tête.",
      },
      {
        title: "Partage Drive maîtrisé & fusion 3-voies",
        body: "KeyBox lit directement ton fichier .keybox dans ton dossier Google Drive, OneDrive ou Nextcloud. S’il a changé sur un autre appareil entre-temps, les entrées sont fusionnées avant réécriture.",
      },
      {
        title: "Mémoire & presse-papier protégés",
        body: "Le coffre se verrouille automatiquement après inactivité et les secrets copiés sont effacés du presse-papier après quelques secondes.",
      },
      {
        title: "Zéro enfermement",
        body: "Format simple documenté, sauvegardes chiffrées locales tournantes (5 versions) et export CSV/JSON à la demande.",
      },
    ],
  },
  autoType: {
    sectionTitle: "Auto-Type Windows (logiciels & navigateurs)",
    appMatchLabel: "Logiciel / fenêtre ciblé (optionnel)",
    appMatchPlaceholder: "Ex. steam.exe, Discord, mstsc, FileZilla",
    sequenceLabel: "Séquence de frappe",
    sequenceHint:
      "Variables : {USERNAME}, {PASSWORD}, {TOTP}, {TAB}, {ENTER}, {DELAY 800}, {CLEAR}",
    autoTypeButton: "Auto-Type",
    pickerTitle: "Auto-Type rapide",
    pickerTargetLabel: "Fenêtre cible",
    pickerSearchPlaceholder: "Filtrer un compte (ou Entrée pour taper)…",
    pickerNoMatch: "Aucun compte trouvé pour cette recherche.",
    pickerModeDefault: "Complet",
    pickerModeUser: "Identifiant",
    pickerModePass: "Mot de passe",
    pickerModeTotp: "Code 2FA",
    pickerTypeAction: "Taper maintenant (Entrée)",
    pickerCancel: "Annuler (Échap)",
    pickerLockedTitle: "Coffre verrouillé",
    pickerLockedBody:
      "Déverrouille ton coffre KeyBox pour utiliser l’Auto-Type dans cette fenêtre.",
    pickerOpenKeybox: "Ouvrir KeyBox",
    pickerDirectToggle: "Direct si 1 seul compte",
    pickerPin: "Épingler la fenêtre",
    pickerUnpin: "Désépingler",
    pickerTypedUsername: "Identifiant tapé — clique sur Mot de passe à l’étape suivante.",
    pickerTypedPassword: "Mot de passe tapé — fenêtre gardée ouverte.",
    pickerTypedTotp: "Code 2FA tapé.",
    matchReasons: {
      "app-match": "Logiciel associé",
      domain: "Domaine détecté",
      title: "Nom détecté",
      other: "Autre compte",
    },
    shortcutLabel: "Raccourci global Auto-Type",
    directSingleMatchLabel:
      "Taper directement sans confirmation s’il n’y a qu’un seul compte exact",
    minimizeToTrayLabel:
      "Garder KeyBox dans la barre des tâches (Tray) à la fermeture pour garder le raccourci actif",
    trayOpen: "Ouvrir KeyBox",
    trayLock: "Verrouiller le coffre",
    trayMinimizeOnClose: "Réduire dans le Tray à la fermeture",
    trayLaunchAtStartup: "Ouvrir au démarrage de Windows",
    trayQuit: "Quitter KeyBox",
    uipiBlocked:
      "Windows a bloqué la frappe car ce logiciel tourne en Administrateur (UIPI). Le secret a été copié temporairement dans le presse-papier.",
    windowLost:
      "La fenêtre cible a disparu avant la frappe. Aucune touche n’a été envoyée.",
    shortcutConflict:
      "Impossible d’enregistrer ce raccourci global (déjà utilisé par un autre logiciel).",
    sentSuccess: "Séquence Auto-Type envoyée vers {target}.",
  },
};

const EN: TranslationBundle = {
  appTitle: "IA For EveryOne — KeyBox",
  tagline: "Local encrypted vault, Drive sync & password triage",
  tabs: {
    vault: "Vault",
    audit: "Audit & Triage",
    transfer: "Settings & Drive",
    privacy: "Privacy",
  },
  categories: {
    general: "General",
    web: "Websites",
    bank: "Banking",
    admin: "Government / Admin",
    work: "Work & Tools",
    shopping: "Shopping",
    social: "Social",
    gaming: "Gaming",
  },
  drives: {
    onedrive: "OneDrive",
    gdrive: "Google Drive",
    dropbox: "Dropbox",
    nextcloud: "Nextcloud",
    icloud: "iCloud Drive",
    local: "Local storage",
  },
  strengthLevels: {
    empty: "Empty",
    "very-weak": "Very weak",
    weak: "Weak",
    fair: "Fair",
    strong: "Strong",
    "very-strong": "Very strong",
  },
  strengthIssues: {
    empty: "No password set",
    "too-short": "Fewer than 10 characters",
    "low-variety": "Low character variety (uppercase, digits, symbols)",
    "common-password": "Very common or easily guessed password",
    "keyboard-sequence": "Sequential or keyboard pattern (qwerty, 123456…)",
    "repeated-chars": "Repeated characters in a row",
    "date-pattern": "Contains an obvious year or date",
  },
  csvFormats: {
    "chrome-edge-brave": "Chrome / Edge / Brave",
    firefox: "Firefox",
    bitwarden: "Bitwarden",
    keepass: "KeePass CSV",
    generic: "Generic CSV",
    unknown: "Unrecognized format",
  },
  syncInfo: {
    title: "How Drive sync works on Android & PC",
    subtitle: "100% serverless · Local 3-way merge",
    pointNoPushTitle: "No instant background push while idle",
    pointNoPushBody:
      "Because KeyBox uses no proprietary backend servers, your phone does not receive a push notification the second your PC edits the vault. Updates sync automatically when you open or return to the app, before every save, or via the Sync button.",
    pointProvidersTitle: "How Drive apps behave on Android",
    pointProvidersBody:
      "Google Drive and Nextcloud handle both reading and direct writing cleanly through Android’s file picker. Depending on the version, OneDrive on Android may open third-party files as read-only: reading works, but writing back may require 'Save a copy' or using Google Drive / Nextcloud / Syncthing.",
    dismissButton: "Got it",
    reopenButton: "Drive sync info",
    readOnlyWarning:
      "This Drive provider opened the file as read-only on Android. Use 'Save a copy' in Settings & Drive (or use Google Drive / Nextcloud).",
  },
  welcome: {
    badge: "100% local · Argon2id + AES-256-GCM · Zero servers",
    title: "Your encrypted vault, local or in your Drive",
    subtitle:
      "A single .keybox file unreadable without the app and your master password. Store it in Google Drive, OneDrive, or Nextcloud to share it between your PC and phone.",
    recentTitle: "Recent vaults",
    noRecent: "No recently opened vaults on this device.",
    missingFile: "File not found or inaccessible",
    removeRecent: "Remove from list",
    unlockTitle: "Unlock vault",
    selectedFile: "Selected file",
    masterPasswordLabel: "Master password",
    masterPasswordPlaceholder: "Enter your master password…",
    unlockButton: "Unlock",
    unlocking: "Deriving Argon2id key…",
    chooseOtherFile: "Open a .keybox file…",
    createTitle: "Create a new .keybox vault",
    vaultNameLabel: "Vault name",
    vaultNamePlaceholder: "e.g. Personal Vault",
    confirmPasswordLabel: "Confirm master password",
    confirmPasswordPlaceholder: "Repeat master password…",
    passwordMismatch: "Passwords do not match.",
    passwordTooShort: "Use at least 6 characters for the master password.",
    saveLocationLabel: "Where should the file be saved?",
    detectedDrivesHint: "Drive folders detected on this PC:",
    androidDriveHint:
      "Tap 'Choose location…' and select Google Drive, Nextcloud, or phone storage.",
    browseLocation: "Choose location…",
    createButton: "Create & open vault",
    creating: "Encrypting vault…",
    switchToCreate: "Create a vault",
    switchToOpen: "Open a vault",
  },
  header: {
    vaultBadge: "Encrypted locally",
    revision: "Rev. {rev}",
    diskChangedBanner: "Drive file updated",
    syncNow: "Sync now",
    syncing: "Merging…",
    syncedOk: "Vault up to date (rev. {rev}).",
    mergedToast: "{count} change(s) retrieved from Drive and merged.",
    masterChangedConflict:
      "The file on Drive uses a different master password (changed elsewhere). Use 'Save a copy' in Settings & Drive to avoid data loss.",
    generatorButton: "Generator",
    lockButton: "Lock",
    autoLockLabel: "Auto-lock: {min} min",
    clipboardBanner: "Secret copied — clearing clipboard in {sec}s",
    clearClipboardNow: "Clear now",
  },
  vault: {
    searchPlaceholder: "Search site, username, URL, or notes…",
    allCategories: "All",
    favoritesOnly: "Favorites",
    trashView: "Trash ({count})",
    addEntry: "New account",
    backToList: "← Back to list",
    emptyTitle: "Your vault is empty",
    emptyBody:
      "Add your first account manually or import a CSV export from Chrome / Edge / Firefox in the Settings & Drive tab.",
    noSelectionTitle: "Select an account",
    noSelectionBody:
      "Choose an entry to inspect, copy passwords, view 2FA codes, or edit details.",
    titleLabel: "Title / Service",
    usernameLabel: "Username / Email",
    passwordLabel: "Password",
    urlLabel: "Website URL",
    categoryLabel: "Category",
    totpLabel: "2FA Secret (Base32 or otpauth://)",
    totpPlaceholder: "Optional: JBSWY3DPEHPK3PXP or otpauth://totp/…",
    totpInvalid: "Invalid TOTP secret",
    totpExpiresIn: "Expires in {sec}s",
    notesLabel: "Private notes",
    favoriteToggle: "Favorite",
    copyUsername: "Copy username",
    copyPassword: "Copy password",
    copyTotp: "Copy 2FA code",
    openUrl: "Open URL",
    showPassword: "Show",
    hidePassword: "Hide",
    generateHere: "Generate",
    saveChanges: "Save",
    saving: "Encrypting…",
    cancelEdit: "Cancel",
    editEntry: "Edit",
    moveToTrash: "Move to trash",
    restoreEntry: "Restore",
    deleteForever: "Delete permanently",
    confirmDeleteForever: "Confirm permanent deletion?",
    updatedLabel: "Updated",
    passwordAgeLabel: "Password updated",
    daysAgo: "{days}d ago",
    today: "today",
  },
  generator: {
    title: "Password generator",
    subtitle: "100% local generation without statistical bias.",
    modeRandom: "Strong random",
    modePassphrase: "Memorable passphrase",
    lengthLabel: "Length: {len} characters",
    uppercase: "Uppercase (A-Z)",
    lowercase: "Lowercase (a-z)",
    digits: "Digits (0-9)",
    symbols: "Symbols (!@#…)",
    excludeAmbiguous: "Avoid ambiguous (O/0, l/1/I)",
    wordCountLabel: "Words: {count}",
    separatorLabel: "Separator",
    capitalizeWords: "Capitalize each word",
    appendDigit: "Append a number",
    wordLanguage: "Dictionary",
    regenerate: "Regenerate",
    copyPassword: "Copy",
    usePassword: "Use this password",
    copied: "Copied!",
  },
  audit: {
    scoreTitle: "Vault health score",
    scoreSubtitle:
      "100% local analysis: zero leaks, zero network requests.",
    totalAccounts: "{count} active accounts",
    reusedTitle: "Reused passwords",
    weakTitle: "Weak passwords",
    duplicatesTitle: "Likely duplicate accounts",
    oldSensitiveTitle: "Old sensitive accounts (> 1 year)",
    missingTotpNote: "{count} Banking/Admin/Work account(s) have no 2FA secret stored.",
    allGood: "Everything looks good here.",
    sharedAcross: "Shared across {count} accounts ({mask})",
    fixEntry: "Fix",
    inspectDuplicates: "Inspect",
    noWeak: "No weak passwords detected.",
    noReused: "Every account uses a unique password.",
    noDuplicates: "No duplicate accounts found.",
    noOldSensitive: "All sensitive accounts were updated recently.",
  },
  transfer: {
    importTitle: "Import from Chrome, Edge, Firefox, Bitwarden, or KeePass (.csv)",
    importSubtitle:
      "Dry-Run preview before importing, with automatic detection of entries already in your vault.",
    chooseCsvButton: "Select .csv file…",
    detectedFormat: "Detected format: {format}",
    previewSummary:
      "{total} rows parsed · {newCount} new · {dupCount} already in vault · {weakCount} weak",
    skipDuplicates: "Skip exact duplicates",
    importNewButton: "Import {count} account(s)",
    importing: "Importing & encrypting…",
    importDone: "{count} account(s) imported and encrypted into your vault.",
    trashCsvWarning:
      "Security tip: this CSV file stores your passwords in plain text on the device.",
    trashCsvButton: "Move plaintext CSV to Recycle Bin",
    csvTrashedOk: "The plaintext CSV file was moved to the Windows Recycle Bin.",
    exportTitle: "Emergency backup export (no lock-in)",
    exportSubtitle:
      "Export a readable backup of your accounts whenever you want to migrate or keep an offline copy.",
    exportCsvButton: "Export CSV…",
    exportJsonButton: "Export JSON…",
    exportWarning:
      "CSV and JSON exports are NOT encrypted. Delete them or store them securely after use.",
    driveSyncTitle: "Drive sharing & vault file location",
    driveSyncSubtitle:
      "Store your .keybox file inside Google Drive, OneDrive, Dropbox, or Nextcloud. KeyBox merges changes automatically if another device modified it.",
    currentPath: "Current file",
    moveToDriveButton: "Save a copy to Drive / another location…",
    changeMasterTitle: "Change master password",
    currentMasterLabel: "Current master password",
    newMasterLabel: "New master password",
    confirmNewMasterLabel: "Confirm new master password",
    changeMasterButton: "Re-encrypt vault",
    masterChangedOk: "Master password updated and vault re-encrypted.",
    backupsTitle: "Automatic local backups",
    backupsSubtitle:
      "The last 5 encrypted pre-edit snapshots are stored locally on this device (outside Drive).",
    noBackups: "No prior backups recorded for this vault yet.",
    openBackupsFolder: "Open backups folder",
    preferencesTitle: "Security & settings",
    autoLockMinutes: "Auto-lock after inactivity (minutes)",
    clipboardSeconds: "Clear clipboard after copying secret (seconds)",
    savePrefsButton: "Apply",
    prefsSavedOk: "Preferences saved.",
    launchAtStartupLabel: "Open KeyBox automatically when Windows starts",
    launchAtStartupBlockedHint:
      "Startup is disabled in Windows Settings: re-enable KeyBox under Settings → Apps → Startup.",
    infoSectionTitle: "Settings info — Drive sync & Android notes",
  },
  privacy: {
    title: "100% local, encrypted, and auditable",
    subtitle:
      "Zero ads, zero cloud accounts, zero telemetry, and zero outbound network connections.",
    points: [
      {
        title: "Strong Argon2id + AES-256-GCM encryption",
        body: "Your master password is never stored on disk. Every save generates a fresh Argon2id salt (64 MiB) and a fresh AES-256-GCM IV authenticating the file header.",
      },
      {
        title: "Drive-ready 3-way merge",
        body: "KeyBox reads and writes your .keybox file directly via Google Drive, OneDrive, or Nextcloud, merging entries safely if another device updated it first.",
      },
      {
        title: "Memory & clipboard hygiene",
        body: "Auto-locks after inactivity and automatically clears copied secrets from the system clipboard after a short timeout.",
      },
      {
        title: "Zero vendor lock-in",
        body: "Clean documented binary format, automatic rotating local encrypted backups (last 5), and on-demand CSV/JSON export.",
      },
    ],
  },
  autoType: {
    sectionTitle: "Windows Auto-Type (apps & browsers)",
    appMatchLabel: "Target app / window rule (optional)",
    appMatchPlaceholder: "e.g. steam.exe, Discord, mstsc, FileZilla",
    sequenceLabel: "Keystroke sequence",
    sequenceHint:
      "Tokens: {USERNAME}, {PASSWORD}, {TOTP}, {TAB}, {ENTER}, {DELAY 800}, {CLEAR}",
    autoTypeButton: "Auto-Type",
    pickerTitle: "Quick Auto-Type",
    pickerTargetLabel: "Target window",
    pickerSearchPlaceholder: "Filter account (or press Enter to type)…",
    pickerNoMatch: "No matching accounts found.",
    pickerModeDefault: "Full sequence",
    pickerModeUser: "Username",
    pickerModePass: "Password",
    pickerModeTotp: "2FA code",
    pickerTypeAction: "Type now (Enter)",
    pickerCancel: "Cancel (Esc)",
    pickerLockedTitle: "Vault locked",
    pickerLockedBody:
      "Unlock your KeyBox vault first to Auto-Type into this window.",
    pickerOpenKeybox: "Open KeyBox",
    pickerDirectToggle: "Direct if 1 match",
    pickerPin: "Pin window",
    pickerUnpin: "Unpin window",
    pickerTypedUsername: "Username typed — click Password on the next step.",
    pickerTypedPassword: "Password typed — keeping picker open.",
    pickerTypedTotp: "2FA code typed.",
    matchReasons: {
      "app-match": "App matched",
      domain: "Domain matched",
      title: "Name matched",
      other: "Other account",
    },
    shortcutLabel: "Global Auto-Type shortcut",
    directSingleMatchLabel:
      "Type immediately without picker when exactly one strong match is found",
    minimizeToTrayLabel:
      "Keep KeyBox in the system tray on close so the global shortcut stays active",
    trayOpen: "Open KeyBox",
    trayLock: "Lock vault",
    trayMinimizeOnClose: "Minimize to tray on close",
    trayLaunchAtStartup: "Launch on Windows startup",
    trayQuit: "Quit KeyBox",
    uipiBlocked:
      "Windows blocked keystrokes because the target app runs as Administrator (UIPI). Secret copied to timed clipboard instead.",
    windowLost:
      "Target window closed before typing started. No keystrokes were sent.",
    shortcutConflict:
      "Could not register global shortcut (already claimed by another app).",
    sentSuccess: "Auto-Type sequence sent to {target}.",
  },
};

const ES: TranslationBundle = {
  appTitle: "IA For EveryOne — KeyBox",
  tagline: "Bóveda local cifrada, uso compartido en Drive y auditoría",
  tabs: {
    vault: "Bóveda",
    audit: "Auditoría",
    transfer: "Ajustes y Drive",
    privacy: "Privacidad",
  },
  categories: {
    general: "General",
    web: "Sitios web",
    bank: "Bancos",
    admin: "Administración",
    work: "Trabajo",
    shopping: "Compras",
    social: "Redes",
    gaming: "Juegos",
  },
  drives: {
    onedrive: "OneDrive",
    gdrive: "Google Drive",
    dropbox: "Dropbox",
    nextcloud: "Nextcloud",
    icloud: "iCloud Drive",
    local: "Almacenamiento local",
  },
  strengthLevels: {
    empty: "Vacía",
    "very-weak": "Muy débil",
    weak: "Débil",
    fair: "Media",
    strong: "Fuerte",
    "very-strong": "Excelente",
  },
  strengthIssues: {
    empty: "No hay contraseña",
    "too-short": "Menos de 10 caracteres",
    "low-variety": "Poca variedad (mayúsculas, números, símbolos)",
    "common-password": "Contraseña muy común o predecible",
    "keyboard-sequence": "Secuencia de teclado o numérica (123456…)",
    "repeated-chars": "Caracteres repetidos seguidos",
    "date-pattern": "Contiene un año o fecha obvia",
  },
  csvFormats: {
    "chrome-edge-brave": "Chrome / Edge / Brave",
    firefox: "Firefox",
    bitwarden: "Bitwarden",
    keepass: "KeePass CSV",
    generic: "CSV genérico",
    unknown: "Formato no reconocido",
  },
  syncInfo: {
    title: "Cómo funciona la sincronización Drive en Android y PC",
    subtitle: "100 % sin servidores propios · Fusión local de 3 vías",
    pointNoPushTitle: "Sin notificaciones push instantáneas en segundo plano",
    pointNoPushBody:
      "Como KeyBox no usa ningún servidor intermedio, el teléfono no recibe alertas push al instante cuando el PC modifica la bóveda. Se actualiza automáticamente al abrir o volver a la app, antes de cada guardado o con el botón Sincronizar.",
    pointProvidersTitle: "Comportamiento de las apps de Drive en Android",
    pointProvidersBody:
      "Google Drive y Nextcloud permiten lectura y escritura directa sin problemas desde el selector de Android. Según la versión, OneDrive Android puede abrir archivos de terceros en solo lectura: podrás leerlo, pero para guardar cambios usa «Guardar una copia» o Google Drive / Nextcloud / Syncthing.",
    dismissButton: "Entendido",
    reopenButton: "Info sincro Drive",
    readOnlyWarning:
      "Este proveedor Drive abrió el archivo en solo lectura en Android. Usa «Guardar una copia» en Ajustes y Drive (o Google Drive / Nextcloud).",
  },
  welcome: {
    badge: "100 % local · Argon2id + AES-256-GCM · Cero servidores",
    title: "Tu bóveda cifrada, en local o en tu Drive",
    subtitle:
      "Un único archivo .keybox ilegible sin la app y tu contraseña maestra. Guárdalo en Google Drive, OneDrive o Nextcloud para compartirlo entre PC y móvil.",
    recentTitle: "Bóvedas recientes",
    noRecent: "No hay bóvedas recientes en este dispositivo.",
    missingFile: "Archivo no encontrado o inaccesible",
    removeRecent: "Quitar de la lista",
    unlockTitle: "Desbloquear bóveda",
    selectedFile: "Archivo seleccionado",
    masterPasswordLabel: "Contraseña maestra",
    masterPasswordPlaceholder: "Introduce tu contraseña maestra…",
    unlockButton: "Desbloquear",
    unlocking: "Derivando clave Argon2id…",
    chooseOtherFile: "Abrir archivo .keybox…",
    createTitle: "Crear nueva bóveda .keybox",
    vaultNameLabel: "Nombre de la bóveda",
    vaultNamePlaceholder: "Ej. Bóveda Personal",
    confirmPasswordLabel: "Confirmar contraseña maestra",
    confirmPasswordPlaceholder: "Repite la contraseña maestra…",
    passwordMismatch: "Las contraseñas no coinciden.",
    passwordTooShort: "Usa al menos 6 caracteres para la contraseña maestra.",
    saveLocationLabel: "¿Dónde guardar el archivo?",
    detectedDrivesHint: "Carpetas Drive detectadas en este PC:",
    androidDriveHint:
      "Pulsa «Elegir ubicación…» y selecciona Google Drive, Nextcloud o el almacenamiento del teléfono.",
    browseLocation: "Elegir ubicación…",
    createButton: "Crear y abrir bóveda",
    creating: "Cifrando bóveda…",
    switchToCreate: "Crear bóveda",
    switchToOpen: "Abrir bóveda",
  },
  header: {
    vaultBadge: "Cifrado local",
    revision: "Rev. {rev}",
    diskChangedBanner: "Cambio detectado en Drive",
    syncNow: "Sincronizar",
    syncing: "Fusionando…",
    syncedOk: "Bóveda al día (rev. {rev}).",
    mergedToast: "{count} cambio(s) recuperado(s) desde Drive y fusionado(s).",
    masterChangedConflict:
      "El archivo en Drive usa otra contraseña maestra. Usa «Guardar una copia» en Ajustes y Drive para no perder datos.",
    generatorButton: "Generador",
    lockButton: "Bloquear",
    autoLockLabel: "Bloqueo auto: {min} min",
    clipboardBanner: "Secreto copiado — borrando portapapeles en {sec} s",
    clearClipboardNow: "Borrar ahora",
  },
  vault: {
    searchPlaceholder: "Buscar sitio, usuario, URL o notas…",
    allCategories: "Todas",
    favoritesOnly: "Favoritos",
    trashView: "Papelera ({count})",
    addEntry: "Nueva cuenta",
    backToList: "← Volver a la lista",
    emptyTitle: "Tu bóveda está vacía",
    emptyBody:
      "Añade tu primera cuenta o importa un archivo CSV desde Chrome / Edge / Firefox en Ajustes y Drive.",
    noSelectionTitle: "Selecciona una cuenta",
    noSelectionBody:
      "Elige una entrada para verla, copiar contraseñas, ver su código 2FA o editarla.",
    titleLabel: "Nombre / Servicio",
    usernameLabel: "Usuario / Correo",
    passwordLabel: "Contraseña",
    urlLabel: "Dirección web (URL)",
    categoryLabel: "Categoría",
    totpLabel: "Secreto 2FA (Base32 o otpauth://)",
    totpPlaceholder: "Opcional: JBSWY3DPEHPK3PXP o otpauth://totp/…",
    totpInvalid: "Secreto TOTP no válido",
    totpExpiresIn: "Caduca en {sec} s",
    notesLabel: "Notas privadas",
    favoriteToggle: "Favorito",
    copyUsername: "Copiar usuario",
    copyPassword: "Copiar contraseña",
    copyTotp: "Copiar 2FA",
    openUrl: "Abrir URL",
    showPassword: "Mostrar",
    hidePassword: "Ocultar",
    generateHere: "Generar",
    saveChanges: "Guardar",
    saving: "Cifrando…",
    cancelEdit: "Cancelar",
    editEntry: "Editar",
    moveToTrash: "Mover a la papelera",
    restoreEntry: "Restaurar",
    deleteForever: "Eliminar definitivamente",
    confirmDeleteForever: "¿Confirmar eliminación definitiva?",
    updatedLabel: "Actualizado",
    passwordAgeLabel: "Contraseña cambiada",
    daysAgo: "hace {days} d",
    today: "hoy",
  },
  generator: {
    title: "Generador de contraseñas",
    subtitle: "Generación 100 % local sin sesgo estadístico.",
    modeRandom: "Aleatorio seguro",
    modePassphrase: "Frase memorable",
    lengthLabel: "Longitud: {len} caracteres",
    uppercase: "Mayúsculas (A-Z)",
    lowercase: "Minúsculas (a-z)",
    digits: "Números (0-9)",
    symbols: "Símbolos (!@#…)",
    excludeAmbiguous: "Evitar ambiguos (O/0, l/1/I)",
    wordCountLabel: "Palabras: {count}",
    separatorLabel: "Separador",
    capitalizeWords: "Mayúscula inicial",
    appendDigit: "Añadir número",
    wordLanguage: "Diccionario",
    regenerate: "Regenerar",
    copyPassword: "Copiar",
    usePassword: "Usar esta contraseña",
    copied: "¡Copiado!",
  },
  audit: {
    scoreTitle: "Puntuación de salud",
    scoreSubtitle: "Análisis 100 % local: cero filtraciones, cero peticiones de red.",
    totalAccounts: "{count} cuentas activas",
    reusedTitle: "Contraseñas reutilizadas",
    weakTitle: "Contraseñas débiles",
    duplicatesTitle: "Posibles duplicados",
    oldSensitiveTitle: "Cuentas sensibles antiguas (> 1 año)",
    missingTotpNote: "{count} cuenta(s) de Banco/Admin/Trabajo sin 2FA.",
    allGood: "Todo correcto en este criterio.",
    sharedAcross: "Usada en {count} cuentas ({mask})",
    fixEntry: "Corregir",
    inspectDuplicates: "Ver",
    noWeak: "Sin contraseñas débiles.",
    noReused: "Cada cuenta tiene una contraseña única.",
    noDuplicates: "Sin cuentas duplicadas.",
    noOldSensitive: "Todas tus cuentas sensibles están actualizadas.",
  },
  transfer: {
    importTitle: "Importar desde Chrome, Edge, Firefox, Bitwarden o KeePass (.csv)",
    importSubtitle: "Vista previa antes de importar con detección de duplicados.",
    chooseCsvButton: "Seleccionar .csv…",
    detectedFormat: "Formato detectado: {format}",
    previewSummary:
      "{total} filas · {newCount} nuevas · {dupCount} ya existen · {weakCount} débiles",
    skipDuplicates: "Omitir duplicados exactos",
    importNewButton: "Importar {count} cuenta(s)",
    importing: "Importando y cifrando…",
    importDone: "{count} cuenta(s) importada(s) y cifrada(s).",
    trashCsvWarning: "Aviso: este archivo CSV guarda contraseñas sin cifrar.",
    trashCsvButton: "Enviar CSV a la Papelera de Windows",
    csvTrashedOk: "El archivo CSV sin cifrar se envió a la Papelera.",
    exportTitle: "Exportación de respaldo",
    exportSubtitle: "Exporta una copia legible cuando necesites migrar.",
    exportCsvButton: "Exportar CSV…",
    exportJsonButton: "Exportar JSON…",
    exportWarning: "Los archivos CSV o JSON NO están cifrados. Bórralos tras usarlos.",
    driveSyncTitle: "Ubicación en Drive",
    driveSyncSubtitle:
      "Guarda tu archivo .keybox en Google Drive, OneDrive, Dropbox o Nextcloud. KeyBox fusiona los cambios automáticamente.",
    currentPath: "Archivo actual",
    moveToDriveButton: "Guardar una copia en Drive / otra ubicación…",
    changeMasterTitle: "Cambiar contraseña maestra",
    currentMasterLabel: "Contraseña maestra actual",
    newMasterLabel: "Nueva contraseña maestra",
    confirmNewMasterLabel: "Confirmar nueva contraseña",
    changeMasterButton: "Recifrar bóveda",
    masterChangedOk: "Contraseña maestra actualizada.",
    backupsTitle: "Copias locales automáticas",
    backupsSubtitle: "Se conservan las últimas 5 copias cifradas locales (fuera de Drive).",
    noBackups: "Aún no hay copias anteriores.",
    openBackupsFolder: "Abrir carpeta de copias",
    preferencesTitle: "Seguridad y ajustes",
    autoLockMinutes: "Bloqueo automático por inactividad (minutos)",
    clipboardSeconds: "Limpiar portapapeles tras copiar (segundos)",
    savePrefsButton: "Aplicar",
    prefsSavedOk: "Ajustes guardados.",
    launchAtStartupLabel: "Abrir KeyBox automáticamente al iniciar Windows",
    launchAtStartupBlockedHint:
      "El inicio automático está desactivado en Windows: vuelve a activar KeyBox en Configuración → Aplicaciones → Inicio.",
    infoSectionTitle: "Info de ajustes — Sincro Drive y notas Android",
  },
  privacy: {
    title: "100 % local, cifrado y auditable",
    subtitle: "Cero anuncios, cero cuentas en la nube, cero telemetría y cero red.",
    points: [
      {
        title: "Cifrado fuerte Argon2id + AES-256-GCM",
        body: "Tu contraseña maestra nunca se guarda en disco. Cada guardado genera una nueva sal Argon2id (64 MiB) y un nuevo IV AES-256-GCM.",
      },
      {
        title: "Fusión de 3 vías lista para Drive",
        body: "KeyBox lee y escribe tu .keybox en Google Drive, OneDrive o Nextcloud fusionando los cambios de otros dispositivos.",
      },
      {
        title: "Higiene de memoria y portapapeles",
        body: "Se bloquea por inactividad y limpia el portapapeles automáticamente tras unos segundos.",
      },
      {
        title: "Sin ataduras",
        body: "Copias cifradas locales rotativas (5 versiones) y exportación CSV/JSON bajo demanda.",
      },
    ],
  },
  autoType: { ...EN.autoType },
};

const PT: TranslationBundle = {
  appTitle: "IA For EveryOne — KeyBox",
  tagline: "Cofre local encriptado, partilha no Drive e auditoria",
  tabs: {
    vault: "Cofre",
    audit: "Auditoria",
    transfer: "Definições e Drive",
    privacy: "Privacidade",
  },
  categories: {
    general: "Geral",
    web: "Sites",
    bank: "Bancos",
    admin: "Administração",
    work: "Trabalho",
    shopping: "Compras",
    social: "Redes",
    gaming: "Jogos",
  },
  drives: {
    onedrive: "OneDrive",
    gdrive: "Google Drive",
    dropbox: "Dropbox",
    nextcloud: "Nextcloud",
    icloud: "iCloud Drive",
    local: "Armazenamento local",
  },
  strengthLevels: {
    empty: "Vazia",
    "very-weak": "Muito fraca",
    weak: "Fraca",
    fair: "Média",
    strong: "Forte",
    "very-strong": "Excelente",
  },
  strengthIssues: {
    empty: "Sem palavra-passe",
    "too-short": "Menos de 10 caracteres",
    "low-variety": "Pouca variedade (maiúsculas, números, símbolos)",
    "common-password": "Palavra-passe muito comum",
    "keyboard-sequence": "Sequência de teclado ou numérica (123456…)",
    "repeated-chars": "Caracteres repetidos seguidos",
    "date-pattern": "Contém um ano ou data óbvia",
  },
  csvFormats: {
    "chrome-edge-brave": "Chrome / Edge / Brave",
    firefox: "Firefox",
    bitwarden: "Bitwarden",
    keepass: "KeePass CSV",
    generic: "CSV genérico",
    unknown: "Formato desconhecido",
  },
  syncInfo: {
    title: "Como funciona a sincronização Drive no Android e PC",
    subtitle: "100% sem servidores próprios · Fusão local em 3 vias",
    pointNoPushTitle: "Sem notificações push instantâneas em espera",
    pointNoPushBody:
      "Como o KeyBox não utiliza nenhum servidor intermediário, o telemóvel não recebe notificações push quando o PC altera o cofre. A atualização acontece automaticamente ao abrir ou voltar à app, antes de cada gravação ou através do botão Sincronizar.",
    pointProvidersTitle: "Comportamento das apps Drive no Android",
    pointProvidersBody:
      "O Google Drive e o Nextcloud suportam leitura e escrita direta através do seletor do Android. Consoante a versão, o OneDrive Android pode abrir ficheiros de terceiros apenas para leitura: nesse caso a leitura funciona, mas para gravar usa «Guardar uma cópia» ou prefere Google Drive / Nextcloud / Syncthing.",
    dismissButton: "Compreendi",
    reopenButton: "Info sincro Drive",
    readOnlyWarning:
      "Este fornecedor Drive abriu o ficheiro apenas para leitura no Android. Usa «Guardar uma cópia» em Definições e Drive (ou Google Drive / Nextcloud).",
  },
  welcome: {
    badge: "100% local · Argon2id + AES-256-GCM · Zero servidores",
    title: "O teu cofre encriptado, local ou no teu Drive",
    subtitle:
      "Um único ficheiro .keybox ilegível sem a app e a tua palavra-passe mestra. Guarda-o no Google Drive, OneDrive ou Nextcloud para partilhar entre PC e telemóvel.",
    recentTitle: "Cofres recentes",
    noRecent: "Nenhum cofre aberto recentemente neste dispositivo.",
    missingFile: "Ficheiro não encontrado ou inacessível",
    removeRecent: "Remover da lista",
    unlockTitle: "Desbloquear cofre",
    selectedFile: "Ficheiro selecionado",
    masterPasswordLabel: "Palavra-passe mestra",
    masterPasswordPlaceholder: "Introduz a palavra-passe mestra…",
    unlockButton: "Desbloquear",
    unlocking: "A derivar chave Argon2id…",
    chooseOtherFile: "Abrir ficheiro .keybox…",
    createTitle: "Criar novo cofre .keybox",
    vaultNameLabel: "Nome do cofre",
    vaultNamePlaceholder: "Ex. Cofre Pessoal",
    confirmPasswordLabel: "Confirmar palavra-passe mestra",
    confirmPasswordPlaceholder: "Repete a palavra-passe mestra…",
    passwordMismatch: "As palavras-passe não coincidem.",
    passwordTooShort: "Usa pelo menos 6 caracteres para a palavra-passe mestra.",
    saveLocationLabel: "Onde guardar o ficheiro?",
    detectedDrivesHint: "Pastas Drive detetadas neste PC:",
    androidDriveHint:
      "Toca em «Escolher localização…» e seleciona Google Drive, Nextcloud ou armazenamento do telemóvel.",
    browseLocation: "Escolher localização…",
    createButton: "Criar e abrir cofre",
    creating: "A encriptar cofre…",
    switchToCreate: "Criar cofre",
    switchToOpen: "Abrir cofre",
  },
  header: {
    vaultBadge: "Encriptado local",
    revision: "Rev. {rev}",
    diskChangedBanner: "Alteração detetada no Drive",
    syncNow: "Sincronizar",
    syncing: "A fundir…",
    syncedOk: "Cofre atualizado (rev. {rev}).",
    mergedToast: "{count} alteração(ões) obtida(s) do Drive e fundida(s).",
    masterChangedConflict:
      "O ficheiro no Drive usa outra palavra-passe mestra. Usa «Guardar uma cópia» em Definições e Drive.",
    generatorButton: "Gerador",
    lockButton: "Bloquear",
    autoLockLabel: "Bloqueio auto: {min} min",
    clipboardBanner: "Segredo copiado — a limpar em {sec} s",
    clearClipboardNow: "Limpar agora",
  },
  vault: {
    searchPlaceholder: "Pesquisar site, utilizador, URL ou notas…",
    allCategories: "Todas",
    favoritesOnly: "Favoritos",
    trashView: "Reciclagem ({count})",
    addEntry: "Nova conta",
    backToList: "← Voltar à lista",
    emptyTitle: "O teu cofre está vazio",
    emptyBody:
      "Adiciona a primeira conta ou importa um CSV do Chrome / Edge / Firefox em Definições e Drive.",
    noSelectionTitle: "Seleciona uma conta",
    noSelectionBody:
      "Escolhe uma entrada para consultar, copiar palavras-passe, ver código 2FA ou editar.",
    titleLabel: "Nome / Serviço",
    usernameLabel: "Utilizador / Email",
    passwordLabel: "Palavra-passe",
    urlLabel: "Endereço web (URL)",
    categoryLabel: "Categoria",
    totpLabel: "Segredo 2FA (Base32 ou otpauth://)",
    totpPlaceholder: "Opcional: JBSWY3DPEHPK3PXP ou otpauth://totp/…",
    totpInvalid: "Segredo TOTP inválido",
    totpExpiresIn: "Expira em {sec} s",
    notesLabel: "Notas privadas",
    favoriteToggle: "Favorito",
    copyUsername: "Copiar utilizador",
    copyPassword: "Copiar palavra-passe",
    copyTotp: "Copiar 2FA",
    openUrl: "Abrir URL",
    showPassword: "Mostrar",
    hidePassword: "Ocultar",
    generateHere: "Gerar",
    saveChanges: "Guardar",
    saving: "A encriptar…",
    cancelEdit: "Cancelar",
    editEntry: "Editar",
    moveToTrash: "Enviar para reciclagem",
    restoreEntry: "Restaurar",
    deleteForever: "Eliminar permanentemente",
    confirmDeleteForever: "Confirmar eliminação permanente?",
    updatedLabel: "Atualizado",
    passwordAgeLabel: "Palavra-passe alterada",
    daysAgo: "há {days} d",
    today: "hoje",
  },
  generator: {
    title: "Gerador de palavras-passe",
    subtitle: "Geração 100% local sem viés estatístico.",
    modeRandom: "Aleatória forte",
    modePassphrase: "Frase memorizável",
    lengthLabel: "Comprimento: {len} caracteres",
    uppercase: "Maiúsculas (A-Z)",
    lowercase: "Minúsculas (a-z)",
    digits: "Dígitos (0-9)",
    symbols: "Símbolos (!@#…)",
    excludeAmbiguous: "Evitar ambíguos (O/0, l/1/I)",
    wordCountLabel: "Palavras: {count}",
    separatorLabel: "Separador",
    capitalizeWords: "Capitalizar palavras",
    appendDigit: "Adicionar número",
    wordLanguage: "Dicionário",
    regenerate: "Gerar novamente",
    copyPassword: "Copiar",
    usePassword: "Usar esta palavra-passe",
    copied: "Copiado!",
  },
  audit: {
    scoreTitle: "Pontuação de saúde do cofre",
    scoreSubtitle: "Análise 100% local: sem fugas, sem pedidos de rede.",
    totalAccounts: "{count} contas ativas",
    reusedTitle: "Palavras-passe reutilizadas",
    weakTitle: "Palavras-passe fracas",
    duplicatesTitle: "Possíveis duplicados",
    oldSensitiveTitle: "Contas sensíveis antigas (> 1 ano)",
    missingTotpNote: "{count} conta(s) de Banco/Admin/Trabalho sem 2FA.",
    allGood: "Tudo certo neste critério.",
    sharedAcross: "Partilhada em {count} contas ({mask})",
    fixEntry: "Corrigir",
    inspectDuplicates: "Ver",
    noWeak: "Sem palavras-passe fracas.",
    noReused: "Cada conta usa uma palavra-passe única.",
    noDuplicates: "Sem contas duplicadas.",
    noOldSensitive: "Todas as contas sensíveis estão atualizadas.",
  },
  transfer: {
    importTitle: "Importar de Chrome, Edge, Firefox, Bitwarden ou KeePass (.csv)",
    importSubtitle: "Pré-visualização antes de importar com deteção de duplicados.",
    chooseCsvButton: "Selecionar .csv…",
    detectedFormat: "Formato detetado: {format}",
    previewSummary:
      "{total} linhas · {newCount} novas · {dupCount} já existem · {weakCount} fracas",
    skipDuplicates: "Ignorar duplicados exatos",
    importNewButton: "Importar {count} conta(s)",
    importing: "A importar e encriptar…",
    importDone: "{count} conta(s) importada(s) e encriptada(s).",
    trashCsvWarning: "Aviso: este CSV contém palavras-passe em texto simples.",
    trashCsvButton: "Enviar CSV para a Reciclagem",
    csvTrashedOk: "O ficheiro CSV foi enviado para a Reciclagem.",
    exportTitle: "Exportação de segurança",
    exportSubtitle: "Exporta uma cópia legível para migrar ou guardar offline.",
    exportCsvButton: "Exportar CSV…",
    exportJsonButton: "Exportar JSON…",
    exportWarning: "Os ficheiros CSV ou JSON NÃO são encriptados. Apaga-os após usar.",
    driveSyncTitle: "Partilha Drive e localização",
    driveSyncSubtitle:
      "Guarda o teu .keybox no Google Drive, OneDrive, Dropbox ou Nextcloud. O KeyBox funde alterações automaticamente.",
    currentPath: "Ficheiro atual",
    moveToDriveButton: "Guardar uma cópia no Drive / outra pasta…",
    changeMasterTitle: "Alterar palavra-passe mestra",
    currentMasterLabel: "Palavra-passe mestra atual",
    newMasterLabel: "Nova palavra-passe mestra",
    confirmNewMasterLabel: "Confirmar nova palavra-passe",
    changeMasterButton: "Re-encriptar cofre",
    masterChangedOk: "Palavra-passe mestra atualizada.",
    backupsTitle: "Cópias locais automáticas",
    backupsSubtitle: "As últimas 5 versões encriptadas ficam guardadas localmente (fora do Drive).",
    noBackups: "Ainda sem cópias anteriores.",
    openBackupsFolder: "Abrir pasta de cópias",
    preferencesTitle: "Segurança e definições",
    autoLockMinutes: "Bloqueio automático por inatividade (minutos)",
    clipboardSeconds: "Limpar área de transferência após copiar (segundos)",
    savePrefsButton: "Aplicar",
    prefsSavedOk: "Definições guardadas.",
    launchAtStartupLabel: "Abrir o KeyBox automaticamente ao iniciar o Windows",
    launchAtStartupBlockedHint:
      "O arranque automático está bloqueado no Windows: reative o KeyBox em Definições → Aplicações → Arranque.",
    infoSectionTitle: "Info nas definições — Sincro Drive e notas Android",
  },
  privacy: {
    title: "100% local, encriptado e auditável",
    subtitle: "Sem anúncios, sem contas na nuvem, sem telemetria e sem rede.",
    points: [
      {
        title: "Encriptação forte Argon2id + AES-256-GCM",
        body: "A palavra-passe mestra nunca é gravada em disco. Cada gravação gera novo sal Argon2id (64 MiB) e novo IV AES-256-GCM.",
      },
      {
        title: "Fusão em 3 vias pronta para Drive",
        body: "O KeyBox lê e escreve o .keybox diretamente no Google Drive, OneDrive ou Nextcloud, fundindo alterações de outros dispositivos.",
      },
      {
        title: "Higiene de memória e área de transferência",
        body: "Bloqueia por inatividade e limpa segredos copiados após alguns segundos.",
      },
      {
        title: "Sem aprisionamento",
        body: "Formato documentado, 5 cópias encriptadas locais e exportação CSV/JSON.",
      },
    ],
  },
  autoType: { ...EN.autoType },
};

const IT: TranslationBundle = {
  appTitle: "IA For EveryOne — KeyBox",
  tagline: "Cassaforte locale cifrata, condivisione Drive e audit",
  tabs: {
    vault: "Cassaforte",
    audit: "Audit",
    transfer: "Impostazioni e Drive",
    privacy: "Privacy",
  },
  categories: {
    general: "Generale",
    web: "Siti web",
    bank: "Banche",
    admin: "Amministrazione",
    work: "Lavoro",
    shopping: "Acquisti",
    social: "Social",
    gaming: "Giochi",
  },
  drives: {
    onedrive: "OneDrive",
    gdrive: "Google Drive",
    dropbox: "Dropbox",
    nextcloud: "Nextcloud",
    icloud: "iCloud Drive",
    local: "Memoria locale",
  },
  strengthLevels: {
    empty: "Vuota",
    "very-weak": "Molto debole",
    weak: "Debole",
    fair: "Media",
    strong: "Forte",
    "very-strong": "Ottima",
  },
  strengthIssues: {
    empty: "Nessuna password impostata",
    "too-short": "Meno di 10 caratteri",
    "low-variety": "Poca varietà (maiuscole, cifre, simboli)",
    "common-password": "Password molto comune o prevedibile",
    "keyboard-sequence": "Sequenza da tastiera o numerica (123456…)",
    "repeated-chars": "Caratteri ripetuti di seguito",
    "date-pattern": "Contiene un anno o una data ovvia",
  },
  csvFormats: {
    "chrome-edge-brave": "Chrome / Edge / Brave",
    firefox: "Firefox",
    bitwarden: "Bitwarden",
    keepass: "KeePass CSV",
    generic: "CSV generico",
    unknown: "Formato non riconosciuto",
  },
  syncInfo: {
    title: "Come funziona la sincronizzazione Drive su Android e PC",
    subtitle: "100% senza server propri · Unione locale a 3 vie",
    pointNoPushTitle: "Nessun push istantaneo in background",
    pointNoPushBody:
      "Poiché KeyBox non usa server intermedi, il telefono non riceve notifiche push quando il PC modifica la cassaforte. L’aggiornamento avviene automaticamente all’apertura o al ritorno nell’app, prima di ogni salvataggio o tramite il pulsante Sincronizza.",
    pointProvidersTitle: "Comportamento delle app Drive su Android",
    pointProvidersBody:
      "Google Drive e Nextcloud gestiscono bene sia la lettura sia la scrittura diretta tramite il selettore Android. A seconda della versione, OneDrive Android può aprire file di terze parti in sola lettura: in quel caso la lettura funziona, ma per salvare usa «Salva una copia» oppure Google Drive / Nextcloud / Syncthing.",
    dismissButton: "Ho capito",
    reopenButton: "Info sincro Drive",
    readOnlyWarning:
      "Questo provider Drive ha aperto il file in sola lettura su Android. Usa «Salva una copia» in Impostazioni e Drive (oppure Google Drive / Nextcloud).",
  },
  welcome: {
    badge: "100% locale · Argon2id + AES-256-GCM · Zero server",
    title: "La tua cassaforte cifrata, locale o su Drive",
    subtitle:
      "Un singolo file .keybox illeggibile senza l’app e la tua password principale. Salvalo su Google Drive, OneDrive o Nextcloud per condividerlo tra PC e telefono.",
    recentTitle: "Casseforti recenti",
    noRecent: "Nessuna cassaforte aperta di recente su questo dispositivo.",
    missingFile: "File non trovato o inaccessibile",
    removeRecent: "Rimuovi dall’elenco",
    unlockTitle: "Sblocca cassaforte",
    selectedFile: "File selezionato",
    masterPasswordLabel: "Password principale",
    masterPasswordPlaceholder: "Inserisci la password principale…",
    unlockButton: "Sblocca",
    unlocking: "Derivazione Argon2id…",
    chooseOtherFile: "Apri file .keybox…",
    createTitle: "Crea nuova cassaforte .keybox",
    vaultNameLabel: "Nome cassaforte",
    vaultNamePlaceholder: "Es. Cassaforte Personale",
    confirmPasswordLabel: "Conferma password principale",
    confirmPasswordPlaceholder: "Ripeti la password principale…",
    passwordMismatch: "Le password non corrispondono.",
    passwordTooShort: "Usa almeno 6 caratteri per la password principale.",
    saveLocationLabel: "Dove salvare il file?",
    detectedDrivesHint: "Cartelle Drive rilevate su questo PC:",
    androidDriveHint:
      "Tocca «Scegli posizione…» e seleziona Google Drive, Nextcloud o memoria locale.",
    browseLocation: "Scegli posizione…",
    createButton: "Crea e apri cassaforte",
    creating: "Cifratura iniziale…",
    switchToCreate: "Crea cassaforte",
    switchToOpen: "Apri cassaforte",
  },
  header: {
    vaultBadge: "Cifrato localmente",
    revision: "Rev. {rev}",
    diskChangedBanner: "Modifica rilevata su Drive",
    syncNow: "Sincronizza",
    syncing: "Unione…",
    syncedOk: "Cassaforte aggiornata (rev. {rev}).",
    mergedToast: "{count} modifica/e recuperata/e da Drive e unita/e.",
    masterChangedConflict:
      "Il file su Drive usa un’altra password principale. Usa «Salva una copia» in Impostazioni e Drive.",
    generatorButton: "Generatore",
    lockButton: "Blocca",
    autoLockLabel: "Blocco auto: {min} min",
    clipboardBanner: "Segreto copiato — cancellazione tra {sec} s",
    clearClipboardNow: "Cancella ora",
  },
  vault: {
    searchPlaceholder: "Cerca sito, utente, URL o note…",
    allCategories: "Tutte",
    favoritesOnly: "Preferiti",
    trashView: "Cestino ({count})",
    addEntry: "Nuovo account",
    backToList: "← Torna alla lista",
    emptyTitle: "La cassaforte è vuota",
    emptyBody:
      "Aggiungi il primo account o importa un file CSV da Chrome / Edge / Firefox in Impostazioni e Drive.",
    noSelectionTitle: "Seleziona un account",
    noSelectionBody:
      "Scegli una voce per consultare, copiare la password, vedere il codice 2FA o modificare.",
    titleLabel: "Nome / Servizio",
    usernameLabel: "Utente / Email",
    passwordLabel: "Password",
    urlLabel: "Indirizzo web (URL)",
    categoryLabel: "Categoria",
    totpLabel: "Segreto 2FA (Base32 o otpauth://)",
    totpPlaceholder: "Opzionale: JBSWY3DPEHPK3PXP o otpauth://totp/…",
    totpInvalid: "Segreto TOTP non valido",
    totpExpiresIn: "Scade tra {sec} s",
    notesLabel: "Note private",
    favoriteToggle: "Preferito",
    copyUsername: "Copia utente",
    copyPassword: "Copia password",
    copyTotp: "Copia 2FA",
    openUrl: "Apri URL",
    showPassword: "Mostra",
    hidePassword: "Nascondi",
    generateHere: "Genera",
    saveChanges: "Salva",
    saving: "Cifratura…",
    cancelEdit: "Annulla",
    editEntry: "Modifica",
    moveToTrash: "Sposta nel cestino",
    restoreEntry: "Ripristina",
    deleteForever: "Elimina definitivamente",
    confirmDeleteForever: "Confermare eliminazione definitiva?",
    updatedLabel: "Aggiornato",
    passwordAgeLabel: "Password cambiata",
    daysAgo: "{days} g fa",
    today: "oggi",
  },
  generator: {
    title: "Generatore password",
    subtitle: "Generazione 100% locale senza bias statistici.",
    modeRandom: "Casuale robusta",
    modePassphrase: "Frase memorizzabile",
    lengthLabel: "Lunghezza: {len} caratteri",
    uppercase: "Maiuscole (A-Z)",
    lowercase: "Minuscole (a-z)",
    digits: "Cifre (0-9)",
    symbols: "Simboli (!@#…)",
    excludeAmbiguous: "Evita ambigui (O/0, l/1/I)",
    wordCountLabel: "Parole: {count}",
    separatorLabel: "Separatore",
    capitalizeWords: "Iniziale maiuscola",
    appendDigit: "Aggiungi numero",
    wordLanguage: "Dizionario",
    regenerate: "Rigenera",
    copyPassword: "Copia",
    usePassword: "Usa questa password",
    copied: "Copiato!",
  },
  audit: {
    scoreTitle: "Punteggio sicurezza cassaforte",
    scoreSubtitle: "Analisi 100% locale: nessuna fuga di dati, nessuna rete.",
    totalAccounts: "{count} account attivi",
    reusedTitle: "Password riutilizzate",
    weakTitle: "Password deboli",
    duplicatesTitle: "Possibili duplicati",
    oldSensitiveTitle: "Account sensibili datati (> 1 anno)",
    missingTotpNote: "{count} account Banca/Admin/Lavoro senza codice 2FA.",
    allGood: "Tutto regolare su questo criterio.",
    sharedAcross: "Usata su {count} account ({mask})",
    fixEntry: "Correggi",
    inspectDuplicates: "Vedi",
    noWeak: "Nessuna password debole rilevata.",
    noReused: "Ogni account usa una password unica.",
    noDuplicates: "Nessun duplicato rilevato.",
    noOldSensitive: "Tutti gli account sensibili sono aggiornati.",
  },
  transfer: {
    importTitle: "Importa da Chrome, Edge, Firefox, Bitwarden o KeePass (.csv)",
    importSubtitle: "Anteprima prima dell’importazione con rilevamento duplicati.",
    chooseCsvButton: "Seleziona .csv…",
    detectedFormat: "Formato rilevato: {format}",
    previewSummary:
      "{total} righe · {newCount} nuovi · {dupCount} già presenti · {weakCount} deboli",
    skipDuplicates: "Salta duplicati esatti",
    importNewButton: "Importa {count} account",
    importing: "Importazione e cifratura…",
    importDone: "{count} account importati e cifrati.",
    trashCsvWarning: "Attenzione: questo CSV contiene le password in chiaro.",
    trashCsvButton: "Sposta CSV nel Cestino",
    csvTrashedOk: "File CSV spostato nel Cestino.",
    exportTitle: "Esportazione di backup",
    exportSubtitle: "Esporta una copia leggibile per migrare o conservare offline.",
    exportCsvButton: "Esporta CSV…",
    exportJsonButton: "Esporta JSON…",
    exportWarning: "I file CSV o JSON NON sono cifrati. Eliminali dopo l’uso.",
    driveSyncTitle: "Condivisione Drive e posizione",
    driveSyncSubtitle:
      "Salva il tuo .keybox su Google Drive, OneDrive, Dropbox o Nextcloud. KeyBox unisce le modifiche automaticamente.",
    currentPath: "File attuale",
    moveToDriveButton: "Salva una copia su Drive / altra cartella…",
    changeMasterTitle: "Cambia password principale",
    currentMasterLabel: "Password principale attuale",
    newMasterLabel: "Nuova password principale",
    confirmNewMasterLabel: "Conferma nuova password",
    changeMasterButton: "Ricifra cassaforte",
    masterChangedOk: "Password principale aggiornata.",
    backupsTitle: "Backup locali automatici",
    backupsSubtitle: "Le ultime 5 copie cifrate restano salvate localmente (fuori da Drive).",
    noBackups: "Nessun backup precedente registrato.",
    openBackupsFolder: "Apri cartella backup",
    preferencesTitle: "Sicurezza e impostazioni",
    autoLockMinutes: "Blocco automatico per inattività (minuti)",
    clipboardSeconds: "Pulisci appunti dopo la copia (secondi)",
    savePrefsButton: "Applica",
    prefsSavedOk: "Impostazioni salvate.",
    launchAtStartupLabel: "Apri KeyBox automaticamente all’avvio di Windows",
    launchAtStartupBlockedHint:
      "L’avvio automatico è disattivato in Windows: riattiva KeyBox in Impostazioni → App → Avvio.",
    infoSectionTitle: "Info nelle impostazioni — Sincro Drive e note Android",
  },
  privacy: {
    title: "100% locale, cifrato e verificabile",
    subtitle: "Zero pubblicità, zero account cloud, zero telemetria e zero rete.",
    points: [
      {
        title: "Cifratura forte Argon2id + AES-256-GCM",
        body: "La password principale non è mai salvata su disco. Ogni salvataggio genera nuovo sale Argon2id (64 MiB) e nuovo IV AES-256-GCM.",
      },
      {
        title: "Unione a 3 vie pronta per Drive",
        body: "KeyBox legge e scrive il file .keybox su Google Drive, OneDrive o Nextcloud unendo le modifiche degli altri dispositivi.",
      },
      {
        title: "Igiene di memoria e appunti",
        body: "Si blocca automaticamente per inattività e cancella i segreti copiati dopo pochi secondi.",
      },
      {
        title: "Nessun vincolo",
        body: "Formato documentato, 5 backup cifrati locali ed esportazione CSV/JSON.",
      },
    ],
  },
  autoType: { ...EN.autoType },
};

const DE: TranslationBundle = {
  appTitle: "IA For EveryOne — KeyBox",
  tagline: "Lokaler verschlüsselter Tresor, Drive-Sync & Passwort-Check",
  tabs: {
    vault: "Tresor",
    audit: "Audit",
    transfer: "Einstellungen & Drive",
    privacy: "Datenschutz",
  },
  categories: {
    general: "Allgemein",
    web: "Webseiten",
    bank: "Banken",
    admin: "Behörden",
    work: "Arbeit",
    shopping: "Einkaufen",
    social: "Soziales",
    gaming: "Spiele",
  },
  drives: {
    onedrive: "OneDrive",
    gdrive: "Google Drive",
    dropbox: "Dropbox",
    nextcloud: "Nextcloud",
    icloud: "iCloud Drive",
    local: "Lokaler Speicher",
  },
  strengthLevels: {
    empty: "Leer",
    "very-weak": "Sehr schwach",
    weak: "Schwach",
    fair: "Mittel",
    strong: "Stark",
    "very-strong": "Sehr stark",
  },
  strengthIssues: {
    empty: "Kein Passwort gesetzt",
    "too-short": "Weniger als 10 Zeichen",
    "low-variety": "Geringe Vielfalt (Großbuchstaben, Ziffern, Symbole)",
    "common-password": "Sehr häufiges oder leicht erratbares Passwort",
    "keyboard-sequence": "Tastatur- oder Zahlenfolge (123456…)",
    "repeated-chars": "Wiederholte Zeichen hintereinander",
    "date-pattern": "Enthält ein offensichtliches Jahr oder Datum",
  },
  csvFormats: {
    "chrome-edge-brave": "Chrome / Edge / Brave",
    firefox: "Firefox",
    bitwarden: "Bitwarden",
    keepass: "KeePass CSV",
    generic: "Allgemeines CSV",
    unknown: "Unbekanntes Format",
  },
  syncInfo: {
    title: "So funktioniert die Drive-Synchronisation auf Android & PC",
    subtitle: "100 % ohne eigene Server · Lokaler 3-Wege-Merge",
    pointNoPushTitle: "Kein sekundenschneller Push im Hintergrund",
    pointNoPushBody:
      "Da KeyBox keinen Zwischenserver nutzt, erhält das Handy keine Push-Meldung, wenn der PC den Tresor ändert. Die Aktualisierung erfolgt automatisch beim Öffnen oder Zurückkehren in die App, vor jedem Speichern oder über die Schaltfläche Synchronisieren.",
    pointProvidersTitle: "Verhalten der Drive-Apps unter Android",
    pointProvidersBody:
      "Google Drive und Nextcloud unterstützen Lesen und direktes Schreiben über die Android-Dateiauswahl zuverlässig. Je nach Version öffnet OneDrive Android Drittanbieter-Dateien manchmal nur schreibgeschützt: Lesen klappt, zum Speichern nutze dann «Kopie speichern» oder Google Drive / Nextcloud / Syncthing.",
    dismissButton: "Verstanden",
    reopenButton: "Drive-Sync-Info",
    readOnlyWarning:
      "Dieser Drive-Anbieter hat die Datei unter Android schreibgeschützt geöffnet. Nutze «Kopie speichern» unter Einstellungen & Drive (oder Google Drive / Nextcloud).",
  },
  welcome: {
    badge: "100 % lokal · Argon2id + AES-256-GCM · Keine Server",
    title: "Dein verschlüsselter Tresor, lokal oder in deinem Drive",
    subtitle:
      "Eine einzelne .keybox-Datei, unlesbar ohne App und Master-Passwort. Speichere sie in Google Drive, OneDrive oder Nextcloud, um sie zwischen PC und Handy zu teilen.",
    recentTitle: "Zuletzt geöffnete Tresore",
    noRecent: "Keine kürzlich geöffneten Tresore auf diesem Gerät.",
    missingFile: "Datei nicht gefunden oder nicht erreichbar",
    removeRecent: "Aus Liste entfernen",
    unlockTitle: "Tresor entsperren",
    selectedFile: "Ausgewählte Datei",
    masterPasswordLabel: "Master-Passwort",
    masterPasswordPlaceholder: "Master-Passwort eingeben…",
    unlockButton: "Entsperren",
    unlocking: "Argon2id-Schlüsselableitung…",
    chooseOtherFile: ".keybox-Datei öffnen…",
    createTitle: "Neuen .keybox-Tresor erstellen",
    vaultNameLabel: "Tresorname",
    vaultNamePlaceholder: "z. B. Persönlicher Tresor",
    confirmPasswordLabel: "Master-Passwort bestätigen",
    confirmPasswordPlaceholder: "Master-Passwort wiederholen…",
    passwordMismatch: "Die Passwörter stimmen nicht überein.",
    passwordTooShort: "Mindestens 6 Zeichen für das Master-Passwort verwenden.",
    saveLocationLabel: "Wo soll die Datei gespeichert werden?",
    detectedDrivesHint: "Erkannte Drive-Ordner auf diesem PC:",
    androidDriveHint:
      "Tippe auf «Speicherort wählen…» und wähle Google Drive, Nextcloud oder den Telefonspeicher.",
    browseLocation: "Speicherort wählen…",
    createButton: "Tresor erstellen & öffnen",
    creating: "Wird verschlüsselt…",
    switchToCreate: "Tresor erstellen",
    switchToOpen: "Tresor öffnen",
  },
  header: {
    vaultBadge: "Lokal verschlüsselt",
    revision: "Rev. {rev}",
    diskChangedBanner: "Änderung auf Drive erkannt",
    syncNow: "Synchronisieren",
    syncing: "Zusammenführen…",
    syncedOk: "Tresor aktuell (Rev. {rev}).",
    mergedToast: "{count} Änderung(en) aus Drive geladen und zusammengeführt.",
    masterChangedConflict:
      "Die Drive-Datei nutzt ein anderes Master-Passwort. Nutze «Kopie speichern» unter Einstellungen & Drive.",
    generatorButton: "Generator",
    lockButton: "Sperren",
    autoLockLabel: "Auto-Sperre: {min} Min.",
    clipboardBanner: "Geheimnis kopiert — Löschung in {sec} s",
    clearClipboardNow: "Jetzt löschen",
  },
  vault: {
    searchPlaceholder: "Seite, Benutzer, URL oder Notizen suchen…",
    allCategories: "Alle",
    favoritesOnly: "Favoriten",
    trashView: "Papierkorb ({count})",
    addEntry: "Neues Konto",
    backToList: "← Zurück zur Liste",
    emptyTitle: "Dein Tresor ist leer",
    emptyBody:
      "Füge dein erstes Konto hinzu oder importiere eine CSV-Datei von Chrome / Edge / Firefox unter Einstellungen & Drive.",
    noSelectionTitle: "Konto auswählen",
    noSelectionBody:
      "Wähle einen Eintrag, um Passwörter zu kopieren, 2FA-Codes anzuzeigen oder zu bearbeiten.",
    titleLabel: "Name / Dienst",
    usernameLabel: "Benutzername / E-Mail",
    passwordLabel: "Passwort",
    urlLabel: "Webadresse (URL)",
    categoryLabel: "Kategorie",
    totpLabel: "2FA-Secret (Base32 oder otpauth://)",
    totpPlaceholder: "Optional: JBSWY3DPEHPK3PXP oder otpauth://totp/…",
    totpInvalid: "Ungültiges TOTP-Secret",
    totpExpiresIn: "Läuft ab in {sec} s",
    notesLabel: "Private Notizen",
    favoriteToggle: "Favorit",
    copyUsername: "Benutzer kopieren",
    copyPassword: "Passwort kopieren",
    copyTotp: "2FA kopieren",
    openUrl: "URL öffnen",
    showPassword: "Anzeigen",
    hidePassword: "Verbergen",
    generateHere: "Generieren",
    saveChanges: "Speichern",
    saving: "Verschlüsseln…",
    cancelEdit: "Abbrechen",
    editEntry: "Bearbeiten",
    moveToTrash: "In Papierkorb",
    restoreEntry: "Wiederherstellen",
    deleteForever: "Endgültig löschen",
    confirmDeleteForever: "Endgültiges Löschen bestätigen?",
    updatedLabel: "Aktualisiert",
    passwordAgeLabel: "Passwort geändert",
    daysAgo: "vor {days} T.",
    today: "heute",
  },
  generator: {
    title: "Passwort-Generator",
    subtitle: "100 % lokale Erzeugung ohne statistische Verzerrung.",
    modeRandom: "Stark zufällig",
    modePassphrase: "Merkbare Passphrase",
    lengthLabel: "Länge: {len} Zeichen",
    uppercase: "Großbuchstaben (A-Z)",
    lowercase: "Kleinbuchstaben (a-z)",
    digits: "Ziffern (0-9)",
    symbols: "Symbole (!@#…)",
    excludeAmbiguous: "Verwechselbare meiden (O/0, l/1/I)",
    wordCountLabel: "Wörter: {count}",
    separatorLabel: "Trennzeichen",
    capitalizeWords: "Wörter großschreiben",
    appendDigit: "Zahl anhängen",
    wordLanguage: "Wörterbuch",
    regenerate: "Neu erzeugen",
    copyPassword: "Kopieren",
    usePassword: "Passwort übernehmen",
    copied: "Kopiert!",
  },
  audit: {
    scoreTitle: "Tresor-Gesundheitswert",
    scoreSubtitle: "100 % lokale Analyse: keine Leaks, keine Netzwerkanfragen.",
    totalAccounts: "{count} aktive Konten",
    reusedTitle: "Mehrfach verwendete Passwörter",
    weakTitle: "Schwache Passwörter",
    duplicatesTitle: "Wahrscheinliche Duplikate",
    oldSensitiveTitle: "Alte sensible Konten (> 1 Jahr)",
    missingTotpNote: "{count} Bank-/Admin-/Arbeitskonto ohne 2FA-Secret.",
    allGood: "Alles in Ordnung.",
    sharedAcross: "Verwendet in {count} Konten ({mask})",
    fixEntry: "Beheben",
    inspectDuplicates: "Ansehen",
    noWeak: "Keine schwachen Passwörter erkannt.",
    noReused: "Jedes Konto hat ein eigenes Passwort.",
    noDuplicates: "Keine Duplikate gefunden.",
    noOldSensitive: "Alle sensiblen Konten sind aktuell.",
  },
  transfer: {
    importTitle: "Aus Chrome, Edge, Firefox, Bitwarden oder KeePass importieren (.csv)",
    importSubtitle: "Vorschau vor dem Import inkl. Duplikat-Erkennung.",
    chooseCsvButton: ".csv auswählen…",
    detectedFormat: "Erkanntes Format: {format}",
    previewSummary:
      "{total} Zeilen · {newCount} neu · {dupCount} bereits vorhanden · {weakCount} schwach",
    skipDuplicates: "Exakte Duplikate überspringen",
    importNewButton: "{count} Konto/Konten importieren",
    importing: "Importieren & verschlüsseln…",
    importDone: "{count} Konto/Konten importiert und verschlüsselt.",
    trashCsvWarning: "Hinweis: Diese CSV-Datei enthält Passwörter im Klartext.",
    trashCsvButton: "CSV in den Papierkorb verschieben",
    csvTrashedOk: "Die CSV-Datei wurde in den Papierkorb verschoben.",
    exportTitle: "Notfall-Export",
    exportSubtitle: "Lesbare Sicherungskopie für Migration oder Offline-Archiv.",
    exportCsvButton: "CSV exportieren…",
    exportJsonButton: "JSON exportieren…",
    exportWarning: "CSV- oder JSON-Exporte sind NICHT verschlüsselt. Danach sicher löschen.",
    driveSyncTitle: "Drive-Freigabe & Speicherort",
    driveSyncSubtitle:
      "Speichere deine .keybox-Datei in Google Drive, OneDrive, Dropbox oder Nextcloud. Änderungen anderer Geräte werden automatisch zusammengeführt.",
    currentPath: "Aktuelle Datei",
    moveToDriveButton: "Kopie in Drive / anderen Ordner speichern…",
    changeMasterTitle: "Master-Passwort ändern",
    currentMasterLabel: "Aktuelles Master-Passwort",
    newMasterLabel: "Neues Master-Passwort",
    confirmNewMasterLabel: "Neues Passwort bestätigen",
    changeMasterButton: "Tresor neu verschlüsseln",
    masterChangedOk: "Master-Passwort aktualisiert.",
    backupsTitle: "Automatische lokale Backups",
    backupsSubtitle: "Die letzten 5 verschlüsselten Sicherungen bleiben lokal (außerhalb von Drive).",
    noBackups: "Noch keine früheren Backups vorhanden.",
    openBackupsFolder: "Backup-Ordner öffnen",
    preferencesTitle: "Sicherheit & Einstellungen",
    autoLockMinutes: "Automatische Sperre bei Inaktivität (Minuten)",
    clipboardSeconds: "Zwischenablage nach Kopieren löschen (Sekunden)",
    savePrefsButton: "Übernehmen",
    prefsSavedOk: "Einstellungen gespeichert.",
    launchAtStartupLabel: "KeyBox automatisch beim Windows-Start öffnen",
    launchAtStartupBlockedHint:
      "Der Autostart wurde in Windows deaktiviert: Aktiviere KeyBox unter Einstellungen → Apps → Autostart.",
    infoSectionTitle: "Einstellungs-Info — Drive-Sync & Android-Hinweise",
  },
  privacy: {
    title: "100 % lokal, verschlüsselt und prüfbar",
    subtitle: "Keine Werbung, keine Cloud-Konten, keine Telemetrie, kein Netzwerk.",
    points: [
      {
        title: "Starke Argon2id + AES-256-GCM-Verschlüsselung",
        body: "Dein Master-Passwort wird nie gespeichert. Jedes Speichern erzeugt ein neues Argon2id-Salt (64 MiB) und einen neuen AES-256-GCM-IV.",
      },
      {
        title: "3-Wege-Merge für Drive",
        body: "KeyBox liest und schreibt deine .keybox-Datei direkt über Google Drive, OneDrive oder Nextcloud und führt Änderungen sicher zusammen.",
      },
      {
        title: "Speicher- & Zwischenablage-Hygiene",
        body: "Automatische Sperre bei Inaktivität und Löschung kopierter Geheimnisse nach wenigen Sekunden.",
      },
      {
        title: "Kein Lock-in",
        body: "Dokumentiertes Format, 5 lokale verschlüsselte Backups und CSV/JSON-Export auf Wunsch.",
      },
    ],
  },
  autoType: { ...EN.autoType },
};

const BUNDLES: Record<AppLanguage, TranslationBundle> = {
  fr: FR,
  en: EN,
  es: ES,
  pt: PT,
  it: IT,
  de: DE,
};

export function getMessages(lang: AppLanguage): TranslationBundle {
  return BUNDLES[lang] ?? FR;
}
