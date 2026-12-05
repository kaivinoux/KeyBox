import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { DetectedDriveFolder, DriveProvider } from "../../shared/types.js";

export function classifyDriveProvider(filePath: string): DriveProvider {
  const normalized = filePath.toLowerCase().replace(/\//g, "\\");
  if (normalized.includes("onedrive")) return "onedrive";
  if (
    normalized.includes("google drive") ||
    normalized.includes("googledrive") ||
    normalized.includes("\\my drive") ||
    normalized.includes("\\mon drive")
  ) {
    return "gdrive";
  }
  if (normalized.includes("dropbox")) return "dropbox";
  if (normalized.includes("nextcloud") || normalized.includes("owncloud")) {
    return "nextcloud";
  }
  if (normalized.includes("iclouddrive") || normalized.includes("icloud drive")) {
    return "icloud";
  }
  return "local";
}

export function detectDriveFolders(): DetectedDriveFolder[] {
  const home = os.homedir();
  const candidates: Array<{
    provider: DriveProvider;
    label: string;
    folderPath: string;
  }> = [];

  const envVars: Array<[string | undefined, DriveProvider, string]> = [
    [process.env.OneDrive, "onedrive", "OneDrive"],
    [process.env.OneDriveCommercial, "onedrive", "OneDrive Pro"],
    [process.env.OneDriveConsumer, "onedrive", "OneDrive Perso"],
  ];

  for (const [dir, provider, label] of envVars) {
    if (dir) {
      candidates.push({ provider, label, folderPath: dir });
    }
  }

  const staticPaths: Array<[string, DriveProvider, string]> = [
    [path.join(home, "OneDrive"), "onedrive", "OneDrive"],
    [path.join(home, "Google Drive", "Mon Drive"), "gdrive", "Google Drive"],
    [path.join(home, "Google Drive", "My Drive"), "gdrive", "Google Drive"],
    [path.join(home, "Mon Drive"), "gdrive", "Google Drive"],
    [path.join(home, "My Drive"), "gdrive", "Google Drive"],
    [path.join(home, "Dropbox"), "dropbox", "Dropbox"],
    [path.join(home, "Nextcloud"), "nextcloud", "Nextcloud"],
    [path.join(home, "iCloudDrive"), "icloud", "iCloud Drive"],
  ];

  // Google Drive for Desktop often mounts virtual drives like G:\Mon Drive or G:\My Drive
  for (const driveLetter of ["G", "H", "I", "D", "E"]) {
    staticPaths.push(
      [`${driveLetter}:\\Mon Drive`, "gdrive", `Google Drive (${driveLetter}:)`],
      [`${driveLetter}:\\My Drive`, "gdrive", `Google Drive (${driveLetter}:)`],
    );
  }

  for (const [folderPath, provider, label] of staticPaths) {
    candidates.push({ provider, label, folderPath });
  }

  const seen = new Set<string>();
  const detected: DetectedDriveFolder[] = [];

  for (const item of candidates) {
    const resolved = path.resolve(item.folderPath);
    const key = resolved.toLowerCase();
    if (seen.has(key)) continue;
    try {
      if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
        seen.add(key);
        detected.push({
          provider: item.provider,
          label: item.label,
          folderPath: resolved,
        });
      }
    } catch {
      // Ignore inaccessible mount points
    }
  }

  return detected;
}
