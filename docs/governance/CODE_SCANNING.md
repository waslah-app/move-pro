# فحص الشيفرة بـCodeQL — `waslah-app/move-pro`

**المصدر:** توجيه المالك 2026-12-26، البند الرابع (CodeQL في PR منفصل).
**سير العمل:** `.github/workflows/codeql.yml`.

## ما يُفحص

| اللغة (CodeQL) | وضع البناء | السبب |
| --- | --- | --- |
| `actions` | `none` | موجودة فعليًا في المستودع (`GET /repos/waslah-app/move-pro/code-scanning/default-setup` → `languages`، مقروء 2026-12-26) |
| `javascript-typescript` | `none` | موجودة فعليًا في المستودع (`GET /repos/waslah-app/move-pro/code-scanning/default-setup` → `languages`، مقروء 2026-12-26) |
| `python` | `none` | موجودة فعليًا في المستودع (`GET /repos/waslah-app/move-pro/code-scanning/default-setup` → `languages`، مقروء 2026-12-26) |

مجموعة الاستعلامات: `security-extended`. لا يُستبعد أي مسار ولا تُخفى أي نتيجة في سير العمل. فرز النتائج يتم في
GitHub Security (`/security/code-scanning`) وكل إغلاق لتنبيه يُوثَّق بسببه هناك.

## ما لا يُفحص ولماذا

- لا لغات أخرى يدعمها CodeQL في هذا المستودع غير المذكورة أعلاه (قائمة GitHub نفسها).

## التشغيل والصلاحيات

- يعمل على كل PR إلى `main`، وعلى كل دفع إلى `main`، وأسبوعيًا (الاثنين 03:17 UTC) لالتقاط الاستعلامات الجديدة.
- `permissions: {}` على مستوى سير العمل. مهمة التحليل وحدها تأخذ `contents: read` و`security-events: write`
  (لرفع SARIF). لا `checks: write` ولا `statuses: write` ولا أسرار.
- الأفعال مثبتة على SHA كامل: `actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1` (v7.0.1)
  و`github/codeql-action/{init,analyze}@536ab0cf61cdc964bbc218ac93b5274e7c297b2c` (v4.39.7).
- `persist-credentials: false` في الاستنساخ.

## إصلاح py/tarslip (2026-12-26)

- التنبيه #5 في `deploy/casaos/offsite-tool.py` (`extract`): يُفحَصُ كلُّ عضوٍ داخلَ `extract` بشروطِ `check-tar` قبلَ أيِّ كتابة،
  ثمّ `extractall(members=…, filter="data")`، وبلا `tarfile.data_filter` كتابةٌ يدويّةٌ بـ`O_EXCL|O_NOFOLLOW`.
  الاختبار: `tests/unit/offsite-tool-extract.test.ts` (18؛ على main 1 ناجح و17 فاشل). يُغلَقُ آليًّا بتحليلِ main التالي؛ لا رفضَ لتنبيه.
- متابعة (117-L1/L2): `extract` يرفضُ الاسمَ المكرّرَ قبلَ الكتابة، ويفكُّ في دليلٍ مؤقّتٍ داخلَ الهدف ثمّ `rename` لكلِّ ملفّ مع تراجعٍ كاملٍ عندَ أيِّ فشل؛
  فلا يبقى في الهدفِ ملفٌّ جزئيٌّ بأيٍّ من المسارين. الاختبار: 40 (على main 18 ناجحًا و18 فاشلًا من أوّلِ 36)؛ هدفٌ غيرُ موجودٍ يُنشأ (كالسلوكِ السابق)، وموجودٌ ليس دليلاً يُرفَض.

## إصلاح js/insecure-temporary-file #52 (2026-12-26)

- `packages/infrastructure/backup/local-storage-adapter.ts:42` كان يكتبُ النسخةَ بـ`writeFile` بالصلاحيّاتِ الافتراضيّة (umask)
  في دليلٍ قد يكونُ تحتَ `/tmp` (`BACKUP_LOCAL_DIR`). الآن يُنشأُ الدليلُ بـ0700، ويُرفَضُ إن كان رابطاً رمزيّاً أو ليس دليلاً
  (`lstat`)، وتُكتَبُ النسخةُ في ملفٍّ جزئيٍّ جديدٍ باسمٍ عشوائيٍّ بـ`wx` (O_EXCL) و0600 ثمّ `rename` ذرّيّ، فرابطٌ مزروعٌ باسمِ
  النسخةِ يُستبدَلُ ولا يُكتَبُ عبرَه. الملفّاتُ الجزئيّةُ لا تظهرُ في `list`.
- 119-L1: `mkdir` لا يغيّر صلاحيات دليل موجود. دليلٌ نملكه وفيه بتّ مجموعة أو آخرين يُضيَّق إلى 0700 قبل الكتابة، ودليلٌ لا نملكه يُرفض.
  **خطوة تشغيلية لمرة واحدة** على أي نشر قائم: النسخ القديمة كُتبت بالصلاحيات الافتراضية (غالبًا 0644)، ولا يعيد المحوّل كتابتها:
  `find "$BACKUP_LOCAL_DIR" -maxdepth 1 -type f -exec chmod 600 {} +`.
- الاختبار: `tests/unit/local-backup-storage-perms.test.ts` (6؛ على main 1 ناجح و4 فاشلة من أول 5). يُغلَقُ آليًّا بتحليلِ main التالي؛ لا رفضَ لتنبيه.

## ما لا يثبته وجود هذا الملف

وجود سير العمل ليس دليلًا على أن الفحص يعمل. الدليل هو تحليل فعلي ظاهر في
`GET /repos/waslah-app/move-pro/code-scanning/analyses` لكل لغة أعلاه، على `refs/heads/main` بعد الدمج.
CodeQL ليس فحصًا مطلوبًا (Required Check) في الـruleset. إضافته إلى الفحوص المطلوبة قرار منفصل.

## إصلاحات النتائج

- 2026-12-26 · `actions/missing-workflow-permissions` (#1 و#2): `db-rtt-diagnostic.yml` و`production-readiness.yml` يُعلِنان
  `permissions: contents: read` على مستوى السير. `tests/unit/workflow-permissions.test.ts` يُسقِطُ أيَّ سيرٍ في
  `.github/workflows/` بلا صلاحيّاتٍ صريحةٍ (على السيرِ أو على كلِّ وظيفة). يُغلَقُ التنبيهان آليًّا بتحليلِ main التالي؛ لا رفضَ لتنبيه.
