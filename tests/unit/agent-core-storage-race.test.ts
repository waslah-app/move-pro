/**
 * الغرض: CodeQL #55 (js/file-system-race) — `truncateToLast` لا يُضيِّعُ سطرًا تُلحقُه
 *   عمليّةٌ أخرى أثناءَ الاقتطاع، والقفلُ يُحترَمُ ويُزالُ إن ماتَ صاحبُه.
 * الحالة: اختبار وحدة فعلي بعمليّاتٍ حقيقيّة (Bun.spawn) على قرصٍ مؤقّت.
 * ينتمي إلى: tests/unit
 * يُتوقع أن يستخدمه لاحقاً: CI، وأي تعديل على memory/storage.ts
 * ملاحظات مستقبلية: عند استبدالِ FileStore بمخزنٍ موزَّعٍ يسقطُ هذا الاختبارُ مع القرص.
 */

import { describe, expect, it } from "bun:test";
import { lstatSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createFileStore } from "../../packages/agent-core/memory/storage.ts";

const STORAGE = resolve(import.meta.dir, "../../packages/agent-core/memory/storage.ts");
const FILE = "race/log.jsonl";

function appender(root: string, writer: string, count: number) {
  const script = `
    const { createFileStore } = await import(${JSON.stringify(STORAGE)});
    const store = createFileStore(${JSON.stringify(root)});
    for (let i = 0; i < ${count}; i++) {
      if (!store.appendLine(${JSON.stringify(FILE)}, { w: ${JSON.stringify(writer)}, i })) process.exit(3);
    }
  `;
  return Bun.spawn([process.execPath, "-e", script], { stdout: "ignore", stderr: "inherit" });
}

function entries(root: string): Array<{ w?: string; i: number }> {
  return readFileSync(join(root, FILE), "utf8")
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => JSON.parse(line));
}

describe("FileStore — truncateToLast under concurrent appends (CodeQL #55)", () => {
  it("keeps, for every writer, a gap-free suffix ending at its last line", async () => {
    const root = mkdtempSync(join(tmpdir(), "agent-core-race-"));
    try {
      const store = createFileStore(root, () => undefined);
      const COUNT = 1500;
      const writers = ["a", "b"].map((w) => ({ w, proc: appender(root, w, COUNT) }));
      let running = true;
      const done = Promise.all(writers.map(({ proc }) => proc.exited)).then((codes) => {
        running = false;
        return codes;
      });
      let truncations = 0;
      while (running) {
        if (store.truncateToLast(FILE, 1200) > 0) truncations++;
        await Bun.sleep(0);
      }
      expect(await done).toEqual([0, 0]);
      expect(truncations).toBeGreaterThan(0);

      const all = entries(root);
      expect(all.length).toBeGreaterThan(0);
      for (const { w } of writers) {
        const ids = all.filter((e) => e.w === w).map((e) => e.i);
        // A writer that finished early may be truncated away entirely: that is the
        // intended "keep the last N lines", not a lost update.
        if (ids.length === 0) continue;
        expect(ids[ids.length - 1]).toBe(COUNT - 1);
        // a suffix with no hole: a lost update is a missing id between first and last.
        expect(ids).toEqual(Array.from({ length: ids.length }, (_, k) => (ids[0] ?? 0) + k));
      }
      const leftovers = readdirSync(join(root, "race")).filter((f) => f !== "log.jsonl");
      expect(leftovers).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);

  it("waits on a lock held by a live process, then fails closed without writing", async () => {
    const root = mkdtempSync(join(tmpdir(), "agent-core-lock-"));
    const holder = Bun.spawn([process.execPath, "-e", "await Bun.sleep(5000)"], {
      stdout: "ignore",
    });
    try {
      const store = createFileStore(root, () => undefined);
      expect(store.appendLine(FILE, { i: 0 })).toBe(true);
      symlinkSync(`${holder.pid}:held`, join(root, `${FILE}.lock`));

      expect(store.appendLine(FILE, { i: 1 })).toBe(false);
      expect(store.truncateToLast(FILE, 1)).toBe(0);
      expect(entries(root)).toEqual([{ i: 0 }]);
    } finally {
      holder.kill();
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("removes a lock left by a dead process and proceeds", async () => {
    const root = mkdtempSync(join(tmpdir(), "agent-core-stale-"));
    try {
      const dead = Bun.spawn([process.execPath, "-e", "0"], { stdout: "ignore" });
      await dead.exited;
      const store = createFileStore(root, () => undefined);
      expect(store.appendLine(FILE, { i: 0 })).toBe(true);
      symlinkSync(`${dead.pid}:stale`, join(root, `${FILE}.lock`));

      expect(store.appendLine(FILE, { i: 1 })).toBe(true);
      expect(entries(root)).toEqual([{ i: 0 }, { i: 1 }]);
      expect(() => lstatSync(join(root, `${FILE}.lock`))).toThrow();
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
