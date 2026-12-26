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
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
  writeSync,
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

function sleepSync(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/** هل العمليّةُ صاحبةُ القفلِ حيّة؟ `kill(pid, 0)` لا يُرسل إشارة؛ EPERM تعني أنّها حيّة. */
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
   * يأخذانِ الآنَ قفلًا واحدًا: ملفُّ `<path>.lock` يُنشأُ بـ`wx` (O_EXCL) ويحملُ
   * رقمَ العمليّة. قفلُ عمليّةٍ ميّتةٍ يُزال. ضمنَ العمليّةِ الواحدةِ النداءاتُ
   * متزامنةٌ فلا تتداخل؛ القفلُ لعمليّاتٍ تتشاركُ `runtimeRoot` على القرصِ نفسِه.
   */
  function withLock<T>(full: string, operation: () => T, onTimeout: T): T {
    const lockPath = `${full}.lock`;
    const deadline = Date.now() + LOCK_WAIT_MS;
    let fd: number | null = null;
    while (fd === null) {
      try {
        fd = openSync(lockPath, "wx", 0o600);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
        let holder = Number.NaN;
        try {
          holder = Number.parseInt(readFileSync(lockPath, "utf8"), 10);
        } catch {
          // القفلُ أُزيلَ للتوّ أو لم يُكتَب رقمُه بعد: نعيدُ المحاولة.
        }
        if (
          Number.isInteger(holder) &&
          holder > 0 &&
          holder !== process.pid &&
          !processAlive(holder)
        ) {
          try {
            unlinkSync(lockPath);
          } catch {
            // أزالَه غيرُنا.
          }
          continue;
        }
        if (Date.now() >= deadline) {
          log?.("agent_core.storage_lock_timeout", { file: full.slice(base.length + 1) });
          return onTimeout;
        }
        sleepSync(LOCK_POLL_MS);
      }
    }
    try {
      writeSync(fd, String(process.pid));
      return operation();
    } finally {
      closeSync(fd);
      unlinkSync(lockPath);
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
