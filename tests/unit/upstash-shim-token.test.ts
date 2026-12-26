/**
 * الغرض: R5-S1 — محوّلُ Upstash REST لا يُقلِعُ برمزٍ غائبٍ أو قصيرٍ أو معروف.
 *   الحكمُ الخالصُ (`checkShimToken`) والإقلاعُ الفعليُّ لـ`shim.ts` كلاهما: العمليّةُ
 *   تخرجُ 1 قبلَ فتحِ المنفذِ، ورسالتُها لا تحملُ القيمةَ المرفوضة.
 * ينتمي إلى: tests/unit
 */
import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";
import { checkShimToken, MIN_SHIM_TOKEN_LENGTH } from "../../docker/upstash-rest-shim/token.ts";

const SHIM = resolve(import.meta.dir, "../../docker/upstash-rest-shim/shim.ts");
const STRONG = "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4";

describe("checkShimToken", () => {
  test("missing or blank is refused", () => {
    expect(checkShimToken(undefined).ok).toBe(false);
    expect(checkShimToken("").ok).toBe(false);
    expect(checkShimToken("   ").ok).toBe(false);
  });
  test("the old default is refused in any case", () => {
    expect(checkShimToken("shim-token").ok).toBe(false);
    expect(checkShimToken("SHIM-TOKEN").ok).toBe(false);
  });
  test("short is refused", () => {
    expect(checkShimToken("x".repeat(MIN_SHIM_TOKEN_LENGTH - 1)).ok).toBe(false);
  });
  test("surrounding whitespace is refused", () => {
    expect(checkShimToken(` ${STRONG}`).ok).toBe(false);
  });
  test("a long random token is accepted unchanged", () => {
    expect(checkShimToken("x".repeat(MIN_SHIM_TOKEN_LENGTH))).toEqual({
      ok: true,
      token: "x".repeat(MIN_SHIM_TOKEN_LENGTH),
    });
    expect(checkShimToken(STRONG)).toEqual({ ok: true, token: STRONG });
  });
  test("the reason never contains the token", () => {
    const v = checkShimToken("short-secret-value");
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.reason).not.toContain("short-secret-value");
  });
});

describe("shim.ts start-up", () => {
  const cases: Array<[string, string | undefined]> = [
    ["missing", undefined],
    ["old default", "shim-token"],
    ["short", "only-twenty-chars-xx"],
  ];
  for (const [name, token] of cases) {
    test(`exits 1 before listening: ${name}`, () => {
      const env: Record<string, string> = { PATH: process.env.PATH ?? "", PORT: "0" };
      if (token !== undefined) env.SHIM_TOKEN = token;
      const run = Bun.spawnSync([process.execPath, "run", SHIM], { env, timeout: 15_000 });
      const stderr = run.stderr.toString();
      const stdout = run.stdout.toString();
      expect(run.exitCode).toBe(1);
      expect(stderr).toContain("[upstash-shim] refusing to start:");
      expect(stdout).not.toContain("listening");
      if (token !== undefined) expect(stderr + stdout).not.toContain(token);
    });
  }
});
