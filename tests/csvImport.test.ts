import { describe, expect, it } from "vitest";
import {
  buildCsvImportPreview,
  exportEntriesToCsv,
} from "../src/shared/csvImport.js";
import type { VaultEntry } from "../src/shared/types.js";

describe("CSV import & export", () => {
  it("detects Chrome/Edge CSV, infers categories, and flags duplicates", () => {
    const csv = [
      "name,url,username,password,note",
      'Impots,https://www.impots.gouv.fr,alice@mail.fr,"Pass,WithComma!1",Num fiscal',
      "GitHub,https://github.com,dev@mail.fr,StrongPass#2026,",
    ].join("\n");

    const existing: VaultEntry[] = [
      {
        id: "e1",
        title: "GitHub",
        username: "dev@mail.fr",
        password: "StrongPass#2026",
        url: "https://github.com",
        category: "work",
        totpSecret: "",
        notes: "",
        favorite: false,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        passwordUpdatedAt: "2026-01-01T00:00:00.000Z",
        deletedAt: null,
      },
    ];

    const preview = buildCsvImportPreview(csv, "C:\\temp\\chrome.csv", existing);
    expect(preview.detectedFormat).toBe("chrome-edge-brave");
    expect(preview.totalRows).toBe(2);
    expect(preview.newCount).toBe(1);
    expect(preview.duplicateCount).toBe(1);
    expect(preview.candidates[0].category).toBe("admin");
    expect(preview.candidates[0].password).toBe("Pass,WithComma!1");
    expect(preview.candidates[1].duplicateOfId).toBe("e1");
  });

  it("round-trips exported CSV cleanly", () => {
    const entries: VaultEntry[] = [
      {
        id: "1",
        title: "Boursorama",
        username: "bob",
        password: 'P@ss"quote,1',
        url: "https://boursobank.com",
        category: "bank",
        totpSecret: "JBSWY3DPEHPK3PXP",
        notes: "Line1\nLine2",
        favorite: true,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        passwordUpdatedAt: "2026-01-01T00:00:00.000Z",
        deletedAt: null,
      },
    ];

    const exported = exportEntriesToCsv(entries);
    const reimported = buildCsvImportPreview(exported, "export.csv", []);
    expect(reimported.candidates).toHaveLength(1);
    expect(reimported.candidates[0].password).toBe('P@ss"quote,1');
    expect(reimported.candidates[0].totpSecret).toBe("JBSWY3DPEHPK3PXP");
    expect(reimported.candidates[0].notes).toBe("Line1\nLine2");
  });
});
