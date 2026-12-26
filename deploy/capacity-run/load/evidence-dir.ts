/**
 * CodeQL `js/insecure-temporary-file` #45–#50: أدلّةُ أداةِ الحملِ تُكتَبُ تحتَ
 * `RUN_DIR` (افتراضُه `/tmp/cap-run`، دليلٌ مشتركٌ يُخمَّن). من سبقَ إلى إنشائه أو
 * زرعَ فيه رابطًا رمزيًّا قرأَ الأدلّةَ أو وجّهَ الكتابةَ إلى ملفٍّ آخر.
 *
 * - `ensurePrivateDir`: ينشئُ الدليلَ 0700، ويرفضُ رابطًا رمزيًّا أو غيرَ دليلٍ أو دليلًا
 *   لا يملكُه المستخدمُ الحاليّ، ويُضيّقُ دليلًا قائمًا نملكُه إلى 0700 (كما 119-L1).
 * - `writePrivateFile`: يكتبُ الملفَّ 0600 ولا يكتبُ عبرَ رابطٍ رمزيّ.
 */
import {
  closeSync,
  constants,
  fchmodSync,
  fstatSync,
  lstatSync,
  mkdirSync,
  openSync,
  writeSync,
} from "node:fs";
import { dirname } from "node:path";

// CodeQL `js/file-system-race` (#72): لا فحصَ بالمسارِ ثمَّ استعمالٌ بالمسار. يُفتَحُ
// المسارُ مرّةً بـO_NOFOLLOW، والفحصُ والتضييقُ والكتابةُ كلُّها على الواصفِ نفسِه.
const { O_RDONLY, O_WRONLY, O_CREAT, O_TRUNC, O_NOFOLLOW, O_DIRECTORY } = constants;

function errCode(e: unknown): string | undefined {
  return (e as NodeJS.ErrnoException).code;
}

function checkOwnedDir(dir: string): void {
  let fd: number;
  try {
    // فتحٌ للقراءةِ بلا O_CREAT: لا يُنشئُ شيئًا، والوضعُ 0o700 تتجاهلُه النواةُ هنا.
    // يُمرَّرُ صريحًا لأنّ CodeQL `js/insecure-temporary-file` (#73) يعدُّ كلَّ `openSync` بلا
    // وضعٍ مقيَّدٍ إنشاءَ ملفٍّ في دليلِ /tmp.
    fd = openSync(dir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW, 0o700);
  } catch (e) {
    // الرفضُ قد وقعَ بالفتح (رابطٌ رمزيٌّ ⇒ ELOOP أو ENOTDIR على Linux مع O_DIRECTORY؛
    // غيرُ دليلٍ ⇒ ENOTDIR). lstat هنا لنصِّ الخطأِ وحدَه، ولا يُستعمَلُ المسارُ بعدَه.
    const code = errCode(e);
    if (code === "ELOOP" || code === "ENOTDIR") {
      let link = code === "ELOOP";
      try {
        link = link || lstatSync(dir).isSymbolicLink();
      } catch {
        // اختفى المسارُ بينَ الفتحِ والتشخيص: يبقى الرفض.
      }
      throw new Error(
        link ? `evidence dir is a symlink: ${dir}` : `evidence path is not a directory: ${dir}`,
      );
    }
    throw e;
  }
  try {
    const st = fstatSync(fd);
    if (!st.isDirectory()) throw new Error(`evidence path is not a directory: ${dir}`);
    const uid = typeof process.getuid === "function" ? process.getuid() : undefined;
    if (uid !== undefined && st.uid !== uid) {
      throw new Error(`evidence dir is not owned by uid ${uid}: ${dir}`);
    }
    if ((st.mode & 0o077) !== 0) fchmodSync(fd, 0o700);
  } finally {
    closeSync(fd);
  }
}

/** `dir` ومن فوقه حتّى `root` (شاملًا): كلُّها أدلّةٌ نملكُها بـ0700. */
export function ensurePrivateDir(dir: string, root: string = dirname(dir)): void {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  checkOwnedDir(root);
  if (dir !== root) checkOwnedDir(dir);
}

/** كتابةٌ بـ0600 عبرَ واصفٍ واحد؛ ملفٌّ قائمٌ رابطًا رمزيًّا ⇒ رفض (O_NOFOLLOW). */
export function writePrivateFile(path: string, data: string): void {
  let fd: number;
  try {
    fd = openSync(path, O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW, 0o600);
  } catch (e) {
    if (errCode(e) === "ELOOP") throw new Error(`evidence file is a symlink: ${path}`);
    throw e;
  }
  try {
    fchmodSync(fd, 0o600);
    const buf = Buffer.from(data);
    let off = 0;
    while (off < buf.length) off += writeSync(fd, buf, off, buf.length - off);
  } finally {
    closeSync(fd);
  }
}
