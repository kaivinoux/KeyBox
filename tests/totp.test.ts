import { describe, expect, it } from "vitest";
import { generateTotpCode } from "../src/shared/totp.js";

describe("RFC 6238 TOTP generator", () => {
  // Official RFC 6238 SHA-1 test vector secret: "12345678901234567890" -> Base32 "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
  it("matches official RFC 6238 test vector at t = 59s", () => {
    const res = generateTotpCode("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 59_000);
    expect(res.valid).toBe(true);
    expect(res.code).toBe("287082");
    expect(res.remainingSeconds).toBe(1);
  });

  it("parses otpauth://totp/ URI with custom digits and issuer", () => {
    const uri =
      "otpauth://totp/GitHub:alice%40example.com?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=GitHub&digits=8&period=30";
    const res = generateTotpCode(uri, 59_000);
    expect(res.valid).toBe(true);
    expect(res.code).toBe("94287082");
    expect(res.issuer).toBe("GitHub");
  });

  it("returns invalid cleanly on malformed Base32", () => {
    const res = generateTotpCode("NOT-VALID-109!", 59_000);
    expect(res.valid).toBe(false);
  });
});
