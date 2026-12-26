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

## ما لا يثبته وجود هذا الملف

وجود سير العمل ليس دليلًا على أن الفحص يعمل. الدليل هو تحليل فعلي ظاهر في
`GET /repos/waslah-app/move-pro/code-scanning/analyses` لكل لغة أعلاه، على `refs/heads/main` بعد الدمج.
CodeQL ليس فحصًا مطلوبًا (Required Check) في الـruleset. إضافته إلى الفحوص المطلوبة قرار منفصل.

## إصلاح js/insecure-temporary-file #45–#50 (2026-12-26)

- أداةُ الحملِ `deploy/capacity-run/load/` (`db-audit.ts:360,498` و`multi-city-report.ts:161` و`capacity.ts:1394,1464,1478`) كانت تكتبُ
  الأدلّةَ تحتَ `RUN_DIR` (افتراضُه `/tmp/cap-run`) بالصلاحيّاتِ الافتراضيّة، والدليلُ يُنشأُ بـ`mkdirSync` بلا فحص. الآن `evidence-dir.ts`:
  `ensurePrivateDir` ينشئُ `RUN_DIR` و`evidence/` بـ0700، ويرفضُ رابطًا رمزيًّا أو غيرَ دليلٍ أو دليلًا لا نملكُه، ويُضيّقُ دليلًا قائمًا نملكُه
  إلى 0700؛ و`writePrivateFile` يكتبُ 0600 ويرفضُ ملفًّا قائمًا رابطًا رمزيًّا. يُستدعى الأوّلُ عندَ تحميلِ `lib.ts` و`capacity.ts`.
- **خطوة تشغيلية لمرة واحدة** على مقعدٍ قائم: ملفّاتُ الأدلّةِ القديمةُ وسجلّاتُ `appendFileSync` بقيت 0644، والدليلُ 0700 يحجبُها عن غيرِ المالك؛
  ولمن نسخها خارجَه: `find "$RUN_DIR" -type f -exec chmod 600 {} +`.
- الاختبار: `tests/unit/capacity-evidence-dir.test.ts` (8؛ على main فشلَ اختبارُ تحميلِ `lib.ts` بدليلٍ 0755 قائم). واختباراتُ `capacity-run/load` القائمة 141/141.
  يُغلَقُ آليًّا بتحليلِ main التالي؛ لا رفضَ لتنبيه.
- **#72 `js/file-system-race` (جديدٌ على هذا PR):** نسخةُ `7a6bc6d1` فحصت المسارَ بـ`lstatSync` ثمَّ كتبت بالمسار (`writeFileSync`/`chmodSync`) فبقيت نافذةُ سباق.
  الآن يُفتَحُ المسارُ مرّةً بـ`O_NOFOLLOW` (والدليلُ بـ`O_DIRECTORY`)، ويُفحَصُ ويُضيَّقُ ويُكتَبُ عبرَ الواصفِ نفسِه (`fstatSync`/`fchmodSync`/`writeSync`).
  اختباراتٌ مضافة: رابطٌ رمزيٌّ معلّقٌ لا يُنشئُ هدفَه، وملفٌّ أطولُ يُقطَع، وملفٌّ عاديٌّ مكانَ الدليلِ يُرفَض — 11/11.
- **#73 `js/insecure-temporary-file` (جديدٌ على `14f059ef`):** على `evidence-dir.ts:33`، وهو فتحُ الدليلِ للقراءةِ بلا `O_CREAT`، ولا إنشاءَ فيه.
  النموذجُ يعدُّ كلَّ `openSync` بلا وضعٍ مقيَّدٍ إنشاءً؛ وفتحُ الملفِّ (`0o600`) لم يُنبَّه عليه. فيُمرَّرُ `0o700` صريحًا، والنواةُ تتجاهلُه هنا.
  NOT VERIFIED حتّى يعملَ CodeQL على الرأسِ الجديد. لا رفضَ لتنبيه.
## إصلاحات النتائج

- 2026-12-26 · `actions/missing-workflow-permissions` (#1 و#2): `db-rtt-diagnostic.yml` و`production-readiness.yml` يُعلِنان
  `permissions: contents: read` على مستوى السير. `tests/unit/workflow-permissions.test.ts` يُسقِطُ أيَّ سيرٍ في
  `.github/workflows/` بلا صلاحيّاتٍ صريحةٍ (على السيرِ أو على كلِّ وظيفة). يُغلَقُ التنبيهان آليًّا بتحليلِ main التالي؛ لا رفضَ لتنبيه.
