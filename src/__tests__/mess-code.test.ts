import { generateMessCode } from "@/lib/mess-code";

describe("generateMessCode", () => {
  it("produces the requested length by default", () => {
    expect(generateMessCode()).toHaveLength(8);
    expect(generateMessCode(6)).toHaveLength(6);
  });

  it("only uses unambiguous allowed characters", () => {
    for (let i = 0; i < 50; i++) {
      expect(generateMessCode(8)).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]+$/);
    }
  });

  it("is not obviously sequential", () => {
    const a = generateMessCode(8);
    const b = generateMessCode(8);
    expect(a).not.toBe(b);
  });
});
