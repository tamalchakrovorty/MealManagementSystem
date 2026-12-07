import {
  normalizeEmail,
  isEmail,
  normalizePhone,
  sanitizeText,
  validatePassword,
  isValidAvatarUrl,
} from "@/lib/validation";

describe("normalizeEmail", () => {
  it("trims and lowercases", () => {
    expect(normalizeEmail("  Foo@Bar.COM ")).toBe("foo@bar.com");
  });
  it("returns empty string for non-strings", () => {
    expect(normalizeEmail(undefined)).toBe("");
    expect(normalizeEmail(123)).toBe("");
  });
});

describe("isEmail", () => {
  it("accepts valid addresses", () => {
    expect(isEmail("a@b.co")).toBe(true);
  });
  it("rejects malformed addresses", () => {
    expect(isEmail("not-an-email")).toBe(false);
    expect(isEmail("a@b")).toBe(false);
    expect(isEmail(`${"a".repeat(250)}@b.co`)).toBe(false);
  });
});

describe("normalizePhone", () => {
  it("keeps digits and a leading plus", () => {
    expect(normalizePhone("+880 (170) 123-4567")).toBe("+8801701234567");
  });
});

describe("sanitizeText", () => {
  it("trims and truncates", () => {
    expect(sanitizeText("  hello  ", 100)).toBe("hello");
    expect(sanitizeText("abcdef", 3)).toBe("abc");
  });
});

describe("validatePassword", () => {
  it("rejects short passwords", () => {
    expect(validatePassword("a1").ok).toBe(false);
  });
  it("rejects all-letter or all-number passwords", () => {
    expect(validatePassword("abcdefgh").ok).toBe(false);
    expect(validatePassword("12345678").ok).toBe(false);
  });
  it("accepts a reasonable password", () => {
    expect(validatePassword("Password123").ok).toBe(true);
  });
});

describe("isValidAvatarUrl", () => {
  it("allows empty, inline image data URLs and https URLs", () => {
    expect(isValidAvatarUrl("")).toBe(true);
    expect(isValidAvatarUrl(null)).toBe(true);
    expect(isValidAvatarUrl("data:image/png;base64,iVBORw0KGgo=")).toBe(true);
    expect(isValidAvatarUrl("https://example.com/a.png")).toBe(true);
  });
  it("rejects javascript:, http: and data:text/html", () => {
    expect(isValidAvatarUrl("javascript:alert(1)")).toBe(false);
    expect(isValidAvatarUrl("http://example.com/a.png")).toBe(false);
    expect(isValidAvatarUrl("data:text/html;base64,PHNjcmlwdD4=")).toBe(false);
  });
});
