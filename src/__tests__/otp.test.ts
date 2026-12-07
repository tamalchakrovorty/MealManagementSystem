import {
  generateOtpCode,
  hashOtp,
  normalizeEmail,
  createResetToken,
  verifyResetToken,
} from "@/lib/otp";
import { buildOtpEmailHtml } from "@/lib/mailer";
import { SignJWT } from "jose";

const SECRET = new TextEncoder().encode(process.env.JWT_SECRET);

describe("normalizeEmail", () => {
  it("trims and lowercases", () => {
    expect(normalizeEmail("  User@Example.COM ")).toBe("user@example.com");
  });

  it("handles empty input", () => {
    expect(normalizeEmail("")).toBe("");
    expect(normalizeEmail(undefined as unknown as string)).toBe("");
  });
});

describe("generateOtpCode", () => {
  it("returns a 6-digit numeric string", () => {
    for (let i = 0; i < 50; i++) {
      expect(generateOtpCode()).toMatch(/^\d{6}$/);
    }
  });
});

describe("hashOtp", () => {
  const email = "user@example.com";
  const code = "123456";

  it("is stable for the same inputs", () => {
    expect(hashOtp(email, "register", code)).toBe(hashOtp(email, "register", code));
  });

  it("ignores case and surrounding whitespace in the email", () => {
    expect(hashOtp("  USER@example.com ", "register", code)).toBe(hashOtp(email, "register", code));
  });

  it("changes with the code, purpose and email", () => {
    const baseline = hashOtp(email, "register", code);
    expect(hashOtp(email, "register", "654321")).not.toBe(baseline);
    expect(hashOtp(email, "password-reset", code)).not.toBe(baseline);
    expect(hashOtp("other@example.com", "register", code)).not.toBe(baseline);
  });

  it("returns a hex digest", () => {
    expect(hashOtp(email, "register", code)).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("reset tokens", () => {
  it("round-trips the user id", async () => {
    const token = await createResetToken("user-123");
    await expect(verifyResetToken(token)).resolves.toEqual({ userId: "user-123" });
  });

  it("rejects a tampered token", async () => {
    const token = await createResetToken("user-123");
    await expect(verifyResetToken(`${token}x`)).resolves.toBeNull();
  });

  it("rejects a token issued for another purpose", async () => {
    const token = await new SignJWT({ purpose: "something-else" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("user-123")
      .setIssuedAt()
      .setExpirationTime("15m")
      .sign(SECRET);
    await expect(verifyResetToken(token)).resolves.toBeNull();
  });
});

describe("OTP email", () => {
  const textOf = (html: string) => html.replace(/<[^>]+>/g, "");

  it("includes the code and purpose copy", () => {
    const html = buildOtpEmailHtml("Tamal", "123456", "password-reset");
    expect(textOf(html)).toContain("123456");
    expect(html).toContain("Reset your password");
    expect(html).toContain("Tamal");
  });

  it("uses the verification copy for register emails", () => {
    const html = buildOtpEmailHtml("", "654321", "register");
    expect(html).toContain("Verify your email");
    expect(textOf(html)).toContain("654321");
  });
});
