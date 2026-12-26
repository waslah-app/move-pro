/**
 * CodeQL `js/insecure-temporary-file` #45–#50: أدلّةُ أداةِ الحملِ تُكتَبُ تحتَ
 * `RUN_DIR` (افتراضُه `/tmp/cap-run`، دليلٌ مشتركٌ يُخمَّن). من سبقَ إلى إنشائه أو
 * زرعَ فيه رابطًا رمزيًّا قرأَ الأدلّةَ أو وجّهَ الكتابةَ إلى ملفٍّ آخر.
 *
 * - `ensurePrivateDir`: ينشئُ الدليلَ 0700، ويرفضُ رابطًا رمزيًّا أو غيرَ دليلٍ أو دليلًا
 *   لا يملكُه المستخدمُ الحاليّ، ويُضيّقُ دليلًا قائمًا نملكُه إلى 0700 (كما 119-L1).
 * - `writePrivateFile`: يكتبُ الملفَّ 0600 ولا يكتبُ عبرَ رابطٍ رمزيّ.
 */
import { chmodSync, lstatSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

function checkOwnedDir(dir: string): void {
  const st = lstatSync(dir);
  if (st.isSymbolicLink()) throw new Error(`evidence dir is a symlink: ${dir}`);
  if (!st.isDirectory()) throw new Error(`evidence path is not a directory: ${dir}`);
  const uid = typeof process.getuid === "function" ? process.getuid() : undefined;
  if (uid !== undefined && st.uid !== uid) {
    throw new Error(`evidence dir is not owned by uid ${uid}: ${dir}`);
  }
  if ((st.mode & 0o077) !== 0) chmodSync(dir, 0o700);
}

/** `dir` ومن فوقه حتّى `root` (شاملًا): كلُّها أدلّةٌ نملكُها بـ0700. */
export function ensurePrivateDir(dir: string, root: string = dirname(dir)): void {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  checkOwnedDir(root);
  if (dir !== root) checkOwnedDir(dir);
}

/** كتابةٌ بـ0600؛ ملفٌّ قائمٌ رابطًا رمزيًّا ⇒ رفض. */
export function writePrivateFile(path: string, data: string): void {
  try {
    if (lstatSync(path).isSymbolicLink()) throw new Error(`evidence file is a symlink: ${path}`);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
  }
  writeFileSync(path, data, { mode: 0o600 });
  chmodSync(path, 0o600);
}
