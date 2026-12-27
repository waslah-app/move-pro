/**
 * الغرض: CodeQL #55 (js/file-system-race) — `truncateToLast` لا يُضيِّعُ سطرًا تُلحقُه
 *   عمليّةٌ أخرى أثناءَ الاقتطاع، والقفلُ يُحترَمُ ويُزالُ إن ماتَ صاحبُه.
 * الحالة: اختبار وحدة فعلي بعمليّاتٍ حقيقيّة (Bun.spawn) على قرصٍ مؤقّت.
 * ينتمي إلى: tests/unit
 * يُتوقع أن يستخدمه لاحقاً: CI، وأي تعديل على memory/storage.ts
 * ملاحظات مستقبلية: عند استبدالِ FileStore بمخزنٍ موزَّعٍ يسقطُ هذا الاختبارُ مع القرص.
 */

import { describe, expect, it } from "bun:test";
import {
  lstatSync,
  lutimesSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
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

/** يُرجِعُ mtime الرابطِ نفسِه (لا هدفِه) إلى الماضي: قفلٌ متقادم. */
function age(path: string, seconds = 60): void {
  const past = new Date(Date.now() - seconds * 1000);
  if (lstatSync(path).isSymbolicLink()) lutimesSync(path, past, past);
  else utimesSync(path, past, past);
}

function plantLink(root: string, target: string, suffix = ".lock"): string {
  const path = join(root, `${FILE}${suffix}`);
  mkdirSync(join(root, "race"), { recursive: true });
  symlinkSync(target, path);
  return path;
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

describe("FileStore — stale-lock criterion (123-M1)", () => {
  function withRoot(run: (root: string) => Promise<void> | void) {
    return async () => {
      const root = mkdtempSync(join(tmpdir(), "agent-core-stale-age-"));
      try {
        await run(root);
      } finally {
        rmSync(root, { recursive: true, force: true });
      }
    };
  }

  it(
    "R1: an aged lock with our own pid (restart, same pid) is broken",
    withRoot((root) => {
      age(plantLink(root, `${process.pid}:previous-incarnation`));
      const store = createFileStore(root, () => undefined);
      expect(store.appendLine(FILE, { i: 1 })).toBe(true);
      expect(entries(root)).toEqual([{ i: 1 }]);
      expect(() => lstatSync(join(root, `${FILE}.lock`))).toThrow();
    }),
  );

  it(
    "R2: an aged lock whose pid was reused by a live process is broken",
    withRoot(async (root) => {
      const reused = Bun.spawn([process.execPath, "-e", "await Bun.sleep(5000)"], {
        stdout: "ignore",
      });
      try {
        age(plantLink(root, `${reused.pid}:someone-else`));
        const store = createFileStore(root, () => undefined);
        expect(store.appendLine(FILE, { i: 1 })).toBe(true);
        expect(store.truncateToLast(FILE, 1)).toBe(0);
        expect(entries(root)).toEqual([{ i: 1 }]);
      } finally {
        reused.kill();
      }
    }),
  );

  it(
    "R3: a regular file named .lock is respected while fresh and broken once aged",
    withRoot((root) => {
      mkdirSync(join(root, "race"), { recursive: true });
      const lockPath = join(root, `${FILE}.lock`);
      writeFileSync(lockPath, "not a symlink");
      const events: string[] = [];
      const store = createFileStore(root, (event) => events.push(event));
      expect(store.appendLine(FILE, { i: 0 })).toBe(false);
      expect(events).toContain("agent_core.storage_lock_timeout");
      age(lockPath);
      expect(store.appendLine(FILE, { i: 1 })).toBe(true);
      expect(entries(root)).toEqual([{ i: 1 }]);
    }),
  );

  it(
    "a fresh lock of a live process is respected: false within the wait, timeout logged",
    withRoot(async (root) => {
      const holder = Bun.spawn([process.execPath, "-e", "await Bun.sleep(5000)"], {
        stdout: "ignore",
      });
      try {
        plantLink(root, `${holder.pid}:fresh`);
        const events: string[] = [];
        const store = createFileStore(root, (event) => events.push(event));
        const started = Date.now();
        expect(store.appendLine(FILE, { i: 0 })).toBe(false);
        const elapsed = Date.now() - started;
        expect(elapsed).toBeGreaterThanOrEqual(400);
        expect(elapsed).toBeLessThan(2000);
        expect(events).toEqual(["agent_core.storage_lock_timeout"]);
        expect(lstatSync(join(root, `${FILE}.lock`)).isSymbolicLink()).toBe(true);
      } finally {
        holder.kill();
      }
    }),
  );

  it(
    "123-L1 support: aged lock plus aged dead break lock, concurrent writers stay gap-free",
    withRoot(async (root) => {
      const dead = Bun.spawn([process.execPath, "-e", "0"], { stdout: "ignore" });
      await dead.exited;
      age(plantLink(root, `${dead.pid}:dead-holder`));
      age(plantLink(root, `${dead.pid}:dead-breaker`, ".lock.break"));
      const COUNT = 600;
      const writers = ["a", "b", "c"].map((w) => ({ w, proc: appender(root, w, COUNT) }));
      const store = createFileStore(root, () => undefined);
      let running = true;
      const done = Promise.all(writers.map(({ proc }) => proc.exited)).then((codes) => {
        running = false;
        return codes;
      });
      while (running) {
        store.truncateToLast(FILE, 500);
        await Bun.sleep(0);
      }
      expect(await done).toEqual([0, 0, 0]);
      const all = entries(root);
      for (const { w } of writers) {
        const ids = all.filter((e) => e.w === w).map((e) => e.i);
        if (ids.length === 0) continue;
        expect(ids[ids.length - 1]).toBe(COUNT - 1);
        expect(ids).toEqual(Array.from({ length: ids.length }, (_, k) => (ids[0] ?? 0) + k));
      }
      expect(readdirSync(join(root, "race")).filter((f) => f !== "log.jsonl")).toEqual([]);
    }),
    60_000,
  );
});
