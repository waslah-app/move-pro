/**
 * الغرض: كل لمسة قرص في هذه الطبقة تمرّ من هنا — قراءةً وكتابةً وقصّاً. مكانٌ
 *   واحد يعرف أن التخزين محلي ومؤقّت، فيوم يتغيّر يتغيّر هنا وحده.
 * الحالة: منفّذ فعلياً — القسم 3، البند ب.4/ب.6.
 * ينتمي إلى: packages/agent-core/memory
 * يُتوقع أن يستخدمه لاحقاً: mediumTerm، longTerm، experience/*، learning/*
 * ملاحظات مستقبلية: عند مليار مستخدم يُستبدل تنفيذ `FileStore` بمخزن موزَّع
 *   (Redis TTL للمتوسطة، قاعدة متجهية للطويلة) — **والعقد أدناه هو نفسه**، فلا
 *   يتغيّر سطر في أي مستدعٍ.
 *
 * ⚠️ ═══ تحذير صريح: التخزين هنا مؤقّت ويُفقَد ═══
 *
 * كل ما يُكتب تحت `runtimeRoot` يعيش على قرص النسخة المحلّية. **يُفقَد بالكامل عند
 * كل إعادة نشر على Render**، وعند كل إعادة تشغيل للحاوية، ولا يُشارَك بين نسختين
 * إن تعدّدت. هذا **مقبول في هذه المرحلة التجريبية وحدها**، ومعناه العملي:
 *
 * - الذاكرة متوسطة المدى: تعود فارغة، فيتأخّر توليد المرشّحات لا أكثر.
 * - الذاكرة طويلة المدى: يعود الوكيل إلى **حالة «بلا معرفة سابقة»** — يقرأ
 *   `knowledge_base/` (وهي في المستودع فلا تُفقَد) ولا يقرأ كلماتٍ مُتعلَّمة.
 *   وهذا **تدهور في الجودة لا كسر في السلوك**: يبقى يصنّف ويقترح، بأدلّة أقلّ.
 * - التجربة والقرارات: تُفقَد، فيُفقَد معها أساس التقييم لتلك الفترة.
 *
 * ولذلك **لا يُبنى على هذه الملفات أي قرار تشغيلي**، ولا يُعتمَد عليها في تدقيق
 * ولا محاسبة. سجلّ التدقيق الحقيقي في `audit_log` بقاعدة المشروع الأساسي، ولا
 * علاقة له بهذه الطبقة إطلاقاً.
 */

import { randomUUID } from "node:crypto";
import {
  appendFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readlinkSync,
  renameSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { guardedSync } from "../fallback.ts";

export type StorageLog = (message: string, meta: Record<string, unknown>) => void;

export interface FileStore {
  /** يقرأ JSON ويعيد `fallback` عند أي عجز — ملف مفقود أو تالف أو غير مقروء. */
  readJson<T>(relativePath: string, fallback: T): T;
  writeJson(relativePath: string, value: unknown): boolean;
  /** يقرأ سطور JSONL، ويتخطّى السطر التالف وحده لا الملف كلّه. */
  readLines<T>(relativePath: string): T[];
  appendLine(relativePath: string, value: unknown): boolean;
  /** يُبقي آخر `maxLines` سطراً ويحذف الأقدم. يعيد عدد ما حُذف. */
  truncateToLast(relativePath: string, maxLines: number): number;
}

/** لا يكتب شيئاً ولا يقرأ شيئاً. للاختبارات الوحدوية، وللإعداد `persistenceEnabled=false`. */
export function createNullFileStore(): FileStore {
  return {
    readJson: <T>(_relativePath: string, fallback: T): T => fallback,
    writeJson: () => true,
    readLines: () => [],
    appendLine: () => true,
    truncateToLast: () => 0,
  };
}

/** مهلةُ انتظارِ قفلِ ملفّ JSONL (CodeQL #55). تجاوزُها فشلٌ صريحٌ لا كتابةٌ بلا قفل. */
const LOCK_WAIT_MS = 500;
const LOCK_POLL_MS = 2;
/**
 * عمرُ القفلِ الذي يُكسَرُ بعدَه أيًّا كانَ صاحبُه (123-M1). القسمُ الحرجُ إلحاقُ سطرٍ أو
 * اقتطاعُ ملفٍّ لا يتجاوزُ بضعَ مئاتٍ من الأسطر (أجزاءٌ من الملّي‌ثانية)، و10s أضعافُه
 * آلافَ المرّات وعشرونَ ضعفَ مهلةِ الانتظار؛ فلا يُكسَرُ قفلٌ حيٌّ عمليًّا. قفلٌ بقيَ من
 * إعادةِ تشغيلٍ بالـPID نفسِه، أو PID أُعيدَ استخدامُه، أو ملفٌّ عاديٌّ باسمِ القفل، لا يُوقِفُ
 * الكتابةَ نهائيًّا: يفشلُ النداءُ صراحةً حتّى يبلغَ القفلُ هذا العمر، ثمّ يُكسَر.
 */
const LOCK_STALE_MS = 10_000;
/** هدفٌ تمييزيٌّ لـ`.lock` ليس رابطًا رمزيًّا (readlink يرمي EINVAL). */
const NOT_A_LINK = "\u0000not-a-symlink";

function sleepSync(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/** هل العمليّةُ صاحبةُ القفلِ حيّة؟ `kill(pid, 0)` لا يُرسل إشارة؛ EPERM تعني أنّها حيّة، وESRCH أنّها ميّتة. */
function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

export function createFileStore(root: string, log?: StorageLog): FileStore {
  const base = resolve(root);

  /**
   * CodeQL #55 (js/file-system-race): `truncateToLast` كان يفحصُ ثمّ يقرأُ ثمّ يكتب،
   * فسطرٌ تُلحقُه عمليّةٌ أخرى بينَ القراءةِ والكتابةِ يضيع. الإلحاقُ والاقتطاعُ
   * يأخذانِ الآنَ قفلًا واحدًا: رابطٌ رمزيٌّ `<path>.lock` هدفُه `<pid>:<uuid>`؛
   * إنشاؤه (`symlink`) ذرّيٌّ يفشلُ بـEEXIST، وقراءتُه (`readlink`) ذرّيّة.
   * القفلُ المتقادمُ (عمرُه > LOCK_STALE_MS، أو صاحبُه ميّت، أو ليس رابطًا) يُكسَرُ تحتَ قفلِ كسرٍ
   * `<path>.lock.break` إن لم يتغيّر، فلا يُزالُ قفلٌ جديدٌ لعمليّةٍ حيّة. التحريرُ يُزيلُ قفلَنا فقط.
   * ضمنَ العمليّةِ الواحدةِ النداءاتُ متزامنةٌ فلا تتداخل؛ القفلُ لعمليّاتٍ تتشاركُ `runtimeRoot`.
   */
  function tryLink(target: string, linkPath: string): boolean {
    try {
      symlinkSync(target, linkPath);
      return true;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "EEXIST") return false;
      throw error;
    }
  }

  function holderOf(linkPath: string): string | null {
    try {
      return readlinkSync(linkPath);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === "ENOENT") return null;
      if (code === "EINVAL") return NOT_A_LINK;
      throw error;
    }
  }

  function holderDead(token: string): boolean {
    if (token === NOT_A_LINK) return false;
    const pid = Number.parseInt(token.split(":")[0] ?? "", 10);
    return Number.isInteger(pid) && pid > 0 && pid !== process.pid && !processAlive(pid);
  }

  type LockSnapshot = { ino: number; mtimeMs: number; target: string };

  /** لقطةُ القفل: الهويّةُ (ino) والعمرُ (mtime للرابطِ نفسِه بـlstat) والهدف. */
  function snapshotOf(linkPath: string): LockSnapshot | null {
    let stats: ReturnType<typeof lstatSync>;
    try {
      stats = lstatSync(linkPath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
    const target = stats.isSymbolicLink() ? holderOf(linkPath) : NOT_A_LINK;
    if (target === null) return null;
    return { ino: Number(stats.ino), mtimeMs: Number(stats.mtimeMs), target };
  }

  function isStale(lock: LockSnapshot): boolean {
    return Date.now() - lock.mtimeMs > LOCK_STALE_MS || holderDead(lock.target);
  }

  /** يُزيلُ `linkPath` إن طابقَ اللقطةَ (ino وmtime والهدف)، فلا يُزالُ قفلٌ أُنشئَ بعدَها. */
  function unlinkIfUnchanged(linkPath: string, seen: LockSnapshot): void {
    const now = snapshotOf(linkPath);
    if (
      now === null ||
      now.ino !== seen.ino ||
      now.mtimeMs !== seen.mtimeMs ||
      now.target !== seen.target
    ) {
      return;
    }
    try {
      unlinkSync(linkPath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }

  /** يُزيلُ `linkPath` إن كانَ ما زالَ يحملُ `token` (تحريرُ قفلِنا وحدَه). */
  function unlinkIfHolder(linkPath: string, token: string): void {
    if (holderOf(linkPath) !== token) return;
    try {
      unlinkSync(linkPath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }

  /**
   * كسرُ قفلٍ متقادمٍ يجري تحتَ قفلِ الكسر `<path>.lock.break`، ولا يُزيلُ إلّا ما طابقَ
   * لقطتَه. قفلُ الكسرِ نفسُه يُكسَرُ بالمعيارِ نفسِه (عمرٌ > LOCK_STALE_MS أو صاحبٌ ميّت).
   *
   * 123-L1 — النافذةُ المتبقّية: كاسرانِ يريانِ قفلَ كسرٍ متقادمًا في اللحظةِ نفسِها؛ يُزيلُه
   * أحدُهما ويأخذُ قفلَ كسرٍ جديدًا، والآخرُ بينَ فحصِه وunlink قد يُزيلُ الجديد، فيدخلُ
   * الاثنانِ قسمَ الكسر. داخلَه لا يُزالُ `.lock` إلّا إن طابقَ لقطةً متقادمة، فالضررُ يحتاجُ
   * فوقَ ذلك أن يُستبدَلَ `.lock` بقفلٍ حيٍّ بينَ فحصِ أحدِهما وunlink. فالنافذةُ لا تنشأُ إلّا
   * بعدَ عطلٍ سابقٍ (كاسرٌ ماتَ أو توقّفَ 10s داخلَ قسمٍ يستغرقُ أجزاءً من الملّي‌ثانية)
   * ثمّ تزامنِ ثلاثِ عمليّاتٍ داخلَ نافذةِ استدعاءَينِ للنظام. هذا تضييقٌ لا إثباتُ استحالة؛
   * الاختبار «stale lock and dead break lock» يدعمُه ولا يُثبتُه.
   */
  function withLock<T>(full: string, operation: () => T, onTimeout: T): T {
    const lockPath = `${full}.lock`;
    const breakPath = `${lockPath}.break`;
    const token = `${process.pid}:${randomUUID()}`;
    const deadline = Date.now() + LOCK_WAIT_MS;
    for (;;) {
      if (tryLink(token, lockPath)) break;
      // المهلةُ في رأسِ الحلقة، فلا يتجاوزُها أيُّ فرعٍ يعيدُ المحاولة (123-I1).
      if (Date.now() >= deadline) {
        log?.("agent_core.storage_lock_timeout", { file: full.slice(base.length + 1) });
        return onTimeout;
      }
      const held = snapshotOf(lockPath);
      if (held === null) continue;
      if (isStale(held)) {
        if (tryLink(token, breakPath)) {
          try {
            unlinkIfUnchanged(lockPath, held);
          } finally {
            unlinkIfHolder(breakPath, token);
          }
          continue;
        }
        const breaker = snapshotOf(breakPath);
        if (breaker !== null && isStale(breaker)) unlinkIfUnchanged(breakPath, breaker);
      }
      sleepSync(LOCK_POLL_MS);
    }
    try {
      return operation();
    } finally {
      unlinkIfHolder(lockPath, token);
    }
  }

  /** يقرأُ الملفَّ أو يعيدُ null إن لم يوجد — بلا فحصٍ مسبقٍ للوجود. */
  function readIfPresent(full: string): string | null {
    try {
      return readFileSync(full, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }

  /**
   * يمنع الخروج من الجذر. المسارات كلها داخلية اليوم، لكن حارسٌ على كتابة القرص
   * لا يُترك «لأن المُدخل موثوق»: الموثوق اليوم هو مُدخل المستخدم غداً.
   */
  function safePath(relativePath: string): string | null {
    const full = resolve(join(base, relativePath));
    return full === base || full.startsWith(`${base}/`) ? full : null;
  }

  function ensureDir(full: string): void {
    const dir = dirname(full);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  }

  return {
    readJson: <T>(relativePath: string, fallback: T): T => {
      const full = safePath(relativePath);
      if (full === null) return fallback;
      return guardedSync(
        () => {
          if (!existsSync(full)) return fallback;
          return JSON.parse(readFileSync(full, "utf8")) as T;
        },
        fallback,
        log,
      );
    },

    writeJson: (relativePath, value) => {
      const full = safePath(relativePath);
      if (full === null) return false;
      return guardedSync(
        () => {
          ensureDir(full);
          // كتابة إلى ملف مؤقّت ثم إحلاله: انقطاعٌ أثناء الكتابة يترك الملف القديم
          // سليماً بدل نصف ملفٍ لا يُقرأ. رخيصةٌ هنا، وتُنقذ الذاكرة المُتعلَّمة كلها.
          const temporary = `${full}.tmp`;
          writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, "utf8");
          writeFileSync(full, readFileSync(temporary, "utf8"), "utf8");
          return true;
        },
        false,
        log,
      );
    },

    readLines: <T>(relativePath: string): T[] => {
      const full = safePath(relativePath);
      if (full === null) return [];
      return guardedSync(
        () => {
          if (!existsSync(full)) return [];
          const parsed: T[] = [];
          for (const line of readFileSync(full, "utf8").split("\n")) {
            const trimmed = line.trim();
            if (trimmed === "") continue;
            // السطر التالف يُتخطّى وحده: ملفٌ فيه سطر مقطوع (نشرٌ أثناء كتابة) لا
            // يجوز أن يُفقِد كل ما قبله.
            try {
              parsed.push(JSON.parse(trimmed) as T);
            } catch {
              log?.("agent_core.storage_bad_line", { file: relativePath });
            }
          }
          return parsed;
        },
        [],
        log,
      );
    },

    appendLine: (relativePath, value) => {
      const full = safePath(relativePath);
      if (full === null) return false;
      return guardedSync(
        () => {
          ensureDir(full);
          return withLock(
            full,
            () => {
              appendFileSync(full, `${JSON.stringify(value)}\n`, "utf8");
              return true;
            },
            false,
          );
        },
        false,
        log,
      );
    },

    truncateToLast: (relativePath, maxLines) => {
      const full = safePath(relativePath);
      if (full === null || maxLines <= 0) return 0;
      return guardedSync(
        () => {
          ensureDir(full);
          return withLock(
            full,
            () => {
              const content = readIfPresent(full);
              if (content === null) return 0;
              const lines = content.split("\n").filter((line) => line.trim() !== "");
              if (lines.length <= maxLines) return 0;
              const kept = lines.slice(lines.length - maxLines);
              // ملفٌّ مؤقّتٌ جديدٌ (wx) ثمّ rename ذرّيّ: انقطاعٌ أثناءَ الكتابةِ يتركُ الأصلَ سليمًا.
              const temporary = `${full}.${randomUUID()}.tmp`;
              writeFileSync(temporary, `${kept.join("\n")}\n`, {
                encoding: "utf8",
                flag: "wx",
                mode: 0o600,
              });
              renameSync(temporary, full);
              return lines.length - kept.length;
            },
            0,
          );
        },
        0,
        log,
      );
    },
  };
}
