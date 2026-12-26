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

## إصلاح js/file-system-race #55 (2026-12-26)

- التنبيه #55 في `packages/agent-core/memory/storage.ts` (`truncateToLast`): كانَ يفحصُ الوجودَ ثمّ يقرأُ ثمّ يكتب، فسطرٌ تُلحقُه عمليّةٌ أخرى
  بينَ القراءةِ والكتابةِ يضيع. الآن `appendLine` و`truncateToLast` يأخذانِ قفلَ `<path>.lock` (`wx`، يحملُ رقمَ العمليّة، ويُزالُ إن ماتت)،
  والاقتطاعُ يكتبُ `<path>.<uuid>.tmp` بـ`wx` ثمّ `rename` ذرّيّ. انتهاءُ مهلةِ 500ms يُسجِّلُ `agent_core.storage_lock_timeout` ويعيدُ `false`/`0` بلا كتابة.
  الاختبار: `tests/unit/agent-core-storage-race.test.ts` (3؛ على main 0 ناجح و3 فاشلة؛ إزالةُ القفلِ من الاقتطاعِ وحدَه تُفشِلُ اختبارَ السباق 3 من 3 مرّات).
- الحدود: القفلُ استشاريّ ويحمي العمليّاتِ التي تستخدمُ `FileStore` فقط، على قرصٍ محلّيٍّ واحد (لا NFS). اختبارُ السباقِ احتماليّ: نجاحُه لا يُثبتُ غيابَ السباق،
  وفشلُه بلا قفلٍ ثابتٌ في التجارب المحلّيّة. يُغلَقُ التنبيهُ آليًّا بتحليلِ main التالي؛ لا رفضَ لتنبيه.

## ما لا يثبته وجود هذا الملف

وجود سير العمل ليس دليلًا على أن الفحص يعمل. الدليل هو تحليل فعلي ظاهر في
`GET /repos/waslah-app/move-pro/code-scanning/analyses` لكل لغة أعلاه، على `refs/heads/main` بعد الدمج.
CodeQL ليس فحصًا مطلوبًا (Required Check) في الـruleset. إضافته إلى الفحوص المطلوبة قرار منفصل.
