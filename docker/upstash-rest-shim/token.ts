/**
 * الغرض: رمزُ الحاملِ الذي يقبلُه المحوّلُ (R5-S1). كانت `shim.ts` تأخذُ
 *   `SHIM_TOKEN ?? "shim-token"`، فمحوّلٌ يُقلِعُ بلا رمزٍ يقبلُ رمزًا معروفًا لكلِّ قارئٍ
 *   للمستودعِ العامّ، ومن وصلَ منفذَه نفّذَ أيَّ أمرِ Redis. الآنَ لا قيمةَ افتراضيّة:
 *   الغيابُ والقصرُ والقيمُ المعروفةُ رفضٌ قبلَ فتحِ المنفذ.
 *
 * ينتمي إلى: docker/upstash-rest-shim
 * يُتوقَّعُ أن يستخدمه: shim.ts + tests/unit/upstash-shim-token.test.ts
 */

/** أقصرُ رمزٍ مقبول: 24 حرفًا؛ CI يولّدُ 48 حرفًا ستّ عشريًّا عشوائيًّا لكلِّ تشغيل. */
export const MIN_SHIM_TOKEN_LENGTH = 24;

/** قيمٌ ظهرت في المستودعِ أو تُخمَّنُ أوّلًا؛ تُرفَضُ بأيِّ طولٍ وبأيِّ حالةِ أحرف. */
const KNOWN_WEAK = new Set(["shim-token", "changeme", "token", "secret", "password", "test"]);

export type ShimTokenVerdict = { ok: true; token: string } | { ok: false; reason: string };

/** يحكمُ على القيمةِ دونَ أن يطبعَها: السببُ لا يحملُ الرمزَ ولا جزءًا منه. */
export function checkShimToken(raw: string | undefined): ShimTokenVerdict {
  if (raw === undefined || raw.trim() === "") {
    return { ok: false, reason: "SHIM_TOKEN is not set; the shim has no default token" };
  }
  if (raw !== raw.trim()) {
    return { ok: false, reason: "SHIM_TOKEN has leading or trailing whitespace" };
  }
  if (KNOWN_WEAK.has(raw.toLowerCase())) {
    return { ok: false, reason: "SHIM_TOKEN is a known default value" };
  }
  if (raw.length < MIN_SHIM_TOKEN_LENGTH) {
    return {
      ok: false,
      reason: `SHIM_TOKEN is shorter than ${MIN_SHIM_TOKEN_LENGTH} characters`,
    };
  }
  return { ok: true, token: raw };
}
