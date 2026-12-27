# فرز إنذارات CodeQL — `waslah-app/move-pro` (2026-12-26)

**المصدر:** ملاحظة المراجع المستقلّ R3-S1 (فرز كل إنذار مفتوح بعد قراءة الشيفرة).
**اللقطة:** `GET /repos/waslah-app/move-pro/code-scanning/alerts?state=open` مقروء 2026-12-26 — 71 إنذارًا مفتوحًا (50 عالٍ، 21 متوسط) على `main` عند `5f9f8268282111f0ddc6799311898be7737dc3f7`.
**الإعداد:** CodeQL بحزمة `security-extended` ووضع البناء `none` (انظر `docs/governance/CODE_SCANNING.md`).

## المنهج

- قُرئت الشيفرة عند كل موقع إنذار (الملف والسطر وسياقه ومصدر القيمة) قبل الحكم؛ لا حكم من اسم القاعدة وحده.
- **حقيقي**: الضعف قائم في شيفرة تُشحن أو تُشغَّل في CI/التشغيل، ولو منخفض الخطورة. يُصلح بـPR صغير مع اختبار، ويُغلق الإنذار آليًا بالتحليل التالي على `main`.
- **إيجابي كاذب**: المسار الذي افترضته القاعدة غير ممكن هنا (المدخل موثوق، أو الوجهة ثابتة، أو السلوك مقصود وفشله آمن).
- **شيفرة اختبار فقط**: الموقع في اختبار أو محاكٍ أو اختبار ذاتي لا يُشحن.
- لم يُرفض (dismiss) أي إنذار في هذا العمل؛ الإيجابي الكاذب يبقى مفتوحًا حتى يقرّر المالك. هذا الفرز لا يعني اكتمال المراجعة الأمنية.

## الملخّص

| الحكم | العدد |
| --- | --- |
| حقيقي | 15 |
| إيجابي كاذب | 41 |
| شيفرة اختبار فقط | 15 |
| **المجموع** | **71** |

| القاعدة | حقيقي | إيجابي كاذب | اختبار فقط |
| --- | --- | --- | --- |
| `actions/missing-workflow-permissions` | 2 | 0 | 0 |
| `js/bad-code-sanitization` | 0 | 1 | 0 |
| `js/bad-tag-filter` | 0 | 2 | 3 |
| `js/double-escaping` | 0 | 0 | 1 |
| `js/file-access-to-http` | 0 | 3 | 0 |
| `js/file-system-race` | 0 | 6 | 0 |
| `js/http-to-file-access` | 0 | 7 | 0 |
| `js/identity-replacement` | 0 | 0 | 1 |
| `js/incomplete-multi-character-sanitization` | 0 | 4 | 3 |
| `js/incomplete-sanitization` | 0 | 1 | 1 |
| `js/incomplete-url-substring-sanitization` | 0 | 1 | 3 |
| `js/indirect-command-line-injection` | 2 | 0 | 0 |
| `js/insecure-randomness` | 0 | 8 | 0 |
| `js/insecure-temporary-file` | 9 | 0 | 0 |
| `js/regex-injection` | 1 | 0 | 0 |
| `js/regex/missing-regexp-anchor` | 0 | 1 | 2 |
| `js/stack-trace-exposure` | 0 | 4 | 0 |
| `js/xss-through-dom` | 0 | 2 | 0 |
| `py/http-response-splitting` | 0 | 0 | 1 |
| `py/incomplete-url-substring-sanitization` | 0 | 1 | 0 |
| `py/tarslip` | 1 | 0 | 0 |

## خطة الإصلاح

- `actions/missing-workflow-permissions` (#1، #2): `permissions: contents: read`.
- `py/tarslip` (#5): تحقّق الأعضاء داخل `extract` وعدم التفريغ بلا مرشّح.
- `js/insecure-temporary-file` (#45–#53): مجلدات `0700` وملفات `0o600`.
- `js/insecure-randomness` (#26–#33) و`js/xss-through-dom` (#35، #36): إيجابي كاذب بعد قراءة الشيفرة؛ لا تغيير شكلي.
- بقية الحقيقي منخفض (#41، #63، #64) يُعالج لاحقًا.

## الإنذارات

| # | القاعدة | الموقع | الحكم | المبرّر |
| --- | --- | --- | --- | --- |
| [1](https://github.com/waslah-app/move-pro/security/code-scanning/1) | `actions/missing-workflow-permissions` | `.github/workflows/db-rtt-diagnostic.yml:12` | حقيقي | `db-rtt-diagnostic.yml` بلا كتلة `permissions`، فيرث `GITHUB_TOKEN` صلاحيات المستودع الافتراضية. الإصلاح: `permissions: contents: read`. |
| [2](https://github.com/waslah-app/move-pro/security/code-scanning/2) | `actions/missing-workflow-permissions` | `.github/workflows/production-readiness.yml:14` | حقيقي | `production-readiness.yml` بلا كتلة `permissions`؛ كما في #1. |
| [3](https://github.com/waslah-app/move-pro/security/code-scanning/3) | `py/incomplete-url-substring-sanitization` | `deploy/capacity-run/monitor/scenario-cost.py:147` | إيجابي كاذب | `scenario-cost.py:147` يصنّف عناوين في ملف تقرير التكلفة حسب احتوائها على اسم مضيف؛ تصنيف للعرض لا تحقّق أصل أو إذن. |
| [4](https://github.com/waslah-app/move-pro/security/code-scanning/4) | `py/http-response-splitting` | `deploy/casaos/tests/mock-oauth.py:32` | شيفرة اختبار فقط | `deploy/casaos/tests/mock-oauth.py` خادم OAuth وهمي للاختبار فقط يستمع محليًا؛ لا يُنشر. |
| [5](https://github.com/waslah-app/move-pro/security/code-scanning/5) | `py/tarslip` | `deploy/casaos/offsite-tool.py:103` | حقيقي | `offsite-tool.py:103` الأمر `extract` يمرّر `filter="data"` فقط إن وُجد `tarfile.data_filter`، وإلا يستدعي `extractall` بلا مرشّح؛ على Python أقدم (قبل 3.12/3.11.4) يصبح التفريغ المستقلّ (دون `check-tar` قبله) عرضة لـtar-slip. مسارات الاستعادة الحالية تشغّل `check-tar` أولًا، فالخطورة منخفضة، لكن طبقة الدفاع الثانية تختفي بصمت. الإصلاح: التحقّق من كل عضو داخل `extract` نفسه وعدم التفريغ بلا مرشّح. |
| [6](https://github.com/waslah-app/move-pro/security/code-scanning/6) | `js/identity-replacement` | `tests/unit/check-driver-job-contract.test.ts:319` | شيفرة اختبار فقط | ملف اختبار `check-driver-job-contract.test.ts`. |
| [7](https://github.com/waslah-app/move-pro/security/code-scanning/7) | `js/incomplete-multi-character-sanitization` | `apps/miniapp/vite/assert-preboot-placement.ts:22` | إيجابي كاذب | `assert-preboot-placement.ts` يزيل التعليقات من HTML البناء الخاصّ بالمشروع ليفحص موضع السكربت؛ الناتج لا يُعرض، والإزالة الناقصة تجعل الفحص أشدّ لا أضعف. |
| [8](https://github.com/waslah-app/move-pro/security/code-scanning/8) | `js/incomplete-multi-character-sanitization` | `deferred/field-experiments/probe/dec-06-socketio/selftest.mjs:169` | شيفرة اختبار فقط | `deferred/field-experiments/.../selftest.mjs` اختبار ذاتي لتجربة مؤجّلة؛ المدخل نصوص ثابتة. |
| [9](https://github.com/waslah-app/move-pro/security/code-scanning/9) | `js/incomplete-multi-character-sanitization` | `deferred/field-experiments/probe/dec-06-sse/selftest.mjs:111` | شيفرة اختبار فقط | اختبار ذاتي لتجربة مؤجّلة (`dec-06-sse/selftest.mjs`). |
| [10](https://github.com/waslah-app/move-pro/security/code-scanning/10) | `js/incomplete-multi-character-sanitization` | `deferred/field-experiments/probe/dec-06-ws/selftest.mjs:245` | شيفرة اختبار فقط | اختبار ذاتي لتجربة مؤجّلة (`dec-06-ws/selftest.mjs`). |
| [11](https://github.com/waslah-app/move-pro/security/code-scanning/11) | `js/incomplete-multi-character-sanitization` | `scripts/lib/content-security-policy.ts:210` | إيجابي كاذب | `content-security-policy.ts:210` يزيل التعليقات من ملفات HTML المبنية في المستودع لاستخراج السكربتات وحساب CSP؛ لا يُعرض الناتج، وأي سكربت فائت يُرفض من CSP (فشل آمن). |
| [12](https://github.com/waslah-app/move-pro/security/code-scanning/12) | `js/incomplete-multi-character-sanitization` | `scripts/lib/execution-roadmap.ts:214` | إيجابي كاذب | `execution-roadmap.ts:214` يزيل تعليقات Markdown من ملفات الخارطة في المستودع للتحليل؛ لا إخراج HTML. |
| [13](https://github.com/waslah-app/move-pro/security/code-scanning/13) | `js/incomplete-multi-character-sanitization` | `tools/doc-gate/doc-gate.mjs:98` | إيجابي كاذب | `doc-gate.mjs` يزيل تعليقات HTML من جسم الـPR ليحلّل كتلة `doc-gate` فقط؛ الناتج لا يُعرض HTML ولا يُكتب في صفحة، بل يُطابَق بتعابير ثابتة. إزالة ناقصة تعني في أسوأ الأحوال رفض الكتلة (فشل آمن). |
| [14](https://github.com/waslah-app/move-pro/security/code-scanning/14) | `js/double-escaping` | `apps/miniapp/src/surfaces/wr-77-ui-remaining.test.tsx:100` | شيفرة اختبار فقط | ملف اختبار `wr-77-ui-remaining.test.tsx`. |
| [15](https://github.com/waslah-app/move-pro/security/code-scanning/15) | `js/bad-tag-filter` | `apps/miniapp/src/preboot-html-rejection.test.ts:19` | شيفرة اختبار فقط | ملف اختبار `preboot-html-rejection.test.ts`. |
| [16](https://github.com/waslah-app/move-pro/security/code-scanning/16) | `js/bad-tag-filter` | `apps/miniapp/vite/assert-preboot-placement.ts:23` | إيجابي كاذب | `assert-preboot-placement.ts:23` تعبير وسوم لفحص HTML البناء الخاص بالمشروع، لا مرشّح تعقيم لمدخل مستخدم. |
| [17](https://github.com/waslah-app/move-pro/security/code-scanning/17) | `js/bad-tag-filter` | `scripts/lib/content-security-policy.ts:235` | إيجابي كاذب | `content-security-policy.ts:235` يحلّل HTML البناء الخاص لحساب بصمات CSP؛ وسم فائت يعني سكربتًا بلا بصمة فيُحجب (فشل آمن). |
| [18](https://github.com/waslah-app/move-pro/security/code-scanning/18) | `js/bad-tag-filter` | `tests/unit/admin-console-ui6.test.ts:75` | شيفرة اختبار فقط | ملف اختبار `admin-console-ui6.test.ts`. |
| [19](https://github.com/waslah-app/move-pro/security/code-scanning/19) | `js/bad-tag-filter` | `tests/unit/public-tracking-ui7.test.ts:216` | شيفرة اختبار فقط | ملف اختبار `public-tracking-ui7.test.ts`. |
| [20](https://github.com/waslah-app/move-pro/security/code-scanning/20) | `js/incomplete-sanitization` | `scripts/check-migration-matrix.ts:280` | إيجابي كاذب | `check-migration-matrix.ts:280` يهرب `\|` في خلايا جدول Markdown مولّد من سجلّ المستودع؛ لا مدخل خارجي ولا HTML. |
| [21](https://github.com/waslah-app/move-pro/security/code-scanning/21) | `js/incomplete-sanitization` | `tests/unit/check-env-drift.test.ts:44` | شيفرة اختبار فقط | ملف اختبار `check-env-drift.test.ts`. |
| [22](https://github.com/waslah-app/move-pro/security/code-scanning/22) | `js/incomplete-url-substring-sanitization` | `deferred/field-experiments/probe/dec-06-socketio/selftest.mjs:206` | شيفرة اختبار فقط | اختبار ذاتي لتجربة مؤجّلة (`dec-06-socketio/selftest.mjs`) يفحص اسم اعتمادية. |
| [23](https://github.com/waslah-app/move-pro/security/code-scanning/23) | `js/incomplete-url-substring-sanitization` | `deploy/sandbox-soak/mocks/telegram-mock-preload.ts:52` | شيفرة اختبار فقط | `deploy/sandbox-soak/mocks/telegram-mock-preload.ts` محاكٍ للاختبار يوجّه طلبات Telegram إلى الخادم الوهمي؛ لا يعمل في الإنتاج. |
| [24](https://github.com/waslah-app/move-pro/security/code-scanning/24) | `js/incomplete-url-substring-sanitization` | `scripts/diagnose-f1-09-fcp-v3.cjs:134` | إيجابي كاذب | `diagnose-f1-09-fcp-v3.cjs` أداة تشخيص محلية تفحص أثر الأداء؛ المطابقة الجزئية لتصنيف الطلبات لا لإذن. |
| [25](https://github.com/waslah-app/move-pro/security/code-scanning/25) | `js/incomplete-url-substring-sanitization` | `tests/unit/telegram-silent-transport.test.ts:62` | شيفرة اختبار فقط | ملف اختبار `telegram-silent-transport.test.ts`. |
| [26](https://github.com/waslah-app/move-pro/security/code-scanning/26) | `js/insecure-randomness` | `deploy/capacity-run/load/capacity.ts:142` | إيجابي كاذب | `Math.random()` يُستعمل لاهتزاز إحداثيات GPS اصطناعية في مولّد حمل/اختبار؛ لا يُشتقّ منه رمز أو معرّف أو سرّ، والقيم لا تُستعمل في قرار أمني. توقّع القيمة لا يمنح مهاجمًا شيئًا. لا إصلاح شكلي (تبديلها إلى `crypto` يُسكت الأداة دون فائدة). |
| [27](https://github.com/waslah-app/move-pro/security/code-scanning/27) | `js/insecure-randomness` | `deploy/capacity-run/load/capacity.ts:142` | إيجابي كاذب | `Math.random()` يُستعمل لاهتزاز إحداثيات GPS اصطناعية في مولّد حمل/اختبار؛ لا يُشتقّ منه رمز أو معرّف أو سرّ، والقيم لا تُستعمل في قرار أمني. توقّع القيمة لا يمنح مهاجمًا شيئًا. لا إصلاح شكلي (تبديلها إلى `crypto` يُسكت الأداة دون فائدة). |
| [28](https://github.com/waslah-app/move-pro/security/code-scanning/28) | `js/insecure-randomness` | `deploy/capacity-run/load/miniapp-load.ts:857` | إيجابي كاذب | `Math.random()` يُستعمل لاهتزاز إحداثيات GPS اصطناعية في مولّد حمل/اختبار؛ لا يُشتقّ منه رمز أو معرّف أو سرّ، والقيم لا تُستعمل في قرار أمني. توقّع القيمة لا يمنح مهاجمًا شيئًا. لا إصلاح شكلي (تبديلها إلى `crypto` يُسكت الأداة دون فائدة). |
| [29](https://github.com/waslah-app/move-pro/security/code-scanning/29) | `js/insecure-randomness` | `deploy/capacity-run/load/miniapp-load.ts:858` | إيجابي كاذب | `Math.random()` يُستعمل لاهتزاز إحداثيات GPS اصطناعية في مولّد حمل/اختبار؛ لا يُشتقّ منه رمز أو معرّف أو سرّ، والقيم لا تُستعمل في قرار أمني. توقّع القيمة لا يمنح مهاجمًا شيئًا. لا إصلاح شكلي (تبديلها إلى `crypto` يُسكت الأداة دون فائدة). |
| [30](https://github.com/waslah-app/move-pro/security/code-scanning/30) | `js/insecure-randomness` | `deploy/capacity-run/tests/edge.ts:191` | إيجابي كاذب | `Math.random()` يُستعمل لاهتزاز إحداثيات GPS اصطناعية في مولّد حمل/اختبار؛ لا يُشتقّ منه رمز أو معرّف أو سرّ، والقيم لا تُستعمل في قرار أمني. توقّع القيمة لا يمنح مهاجمًا شيئًا. لا إصلاح شكلي (تبديلها إلى `crypto` يُسكت الأداة دون فائدة). |
| [31](https://github.com/waslah-app/move-pro/security/code-scanning/31) | `js/insecure-randomness` | `deploy/capacity-run/tests/edge.ts:192` | إيجابي كاذب | `Math.random()` يُستعمل لاهتزاز إحداثيات GPS اصطناعية في مولّد حمل/اختبار؛ لا يُشتقّ منه رمز أو معرّف أو سرّ، والقيم لا تُستعمل في قرار أمني. توقّع القيمة لا يمنح مهاجمًا شيئًا. لا إصلاح شكلي (تبديلها إلى `crypto` يُسكت الأداة دون فائدة). |
| [32](https://github.com/waslah-app/move-pro/security/code-scanning/32) | `js/insecure-randomness` | `deploy/sandbox-soak/load/soak.ts:98` | إيجابي كاذب | `Math.random()` يُستعمل لاهتزاز إحداثيات GPS اصطناعية في مولّد حمل/اختبار؛ لا يُشتقّ منه رمز أو معرّف أو سرّ، والقيم لا تُستعمل في قرار أمني. توقّع القيمة لا يمنح مهاجمًا شيئًا. لا إصلاح شكلي (تبديلها إلى `crypto` يُسكت الأداة دون فائدة). |
| [33](https://github.com/waslah-app/move-pro/security/code-scanning/33) | `js/insecure-randomness` | `deploy/sandbox-soak/load/soak.ts:98` | إيجابي كاذب | `Math.random()` يُستعمل لاهتزاز إحداثيات GPS اصطناعية في مولّد حمل/اختبار؛ لا يُشتقّ منه رمز أو معرّف أو سرّ، والقيم لا تُستعمل في قرار أمني. توقّع القيمة لا يمنح مهاجمًا شيئًا. لا إصلاح شكلي (تبديلها إلى `crypto` يُسكت الأداة دون فائدة). |
| [34](https://github.com/waslah-app/move-pro/security/code-scanning/34) | `js/bad-code-sanitization` | `scripts/test-delivery-screens.ts:468` | إيجابي كاذب | `test-delivery-screens.ts:468` يُدرج `selector` في تعبير CDP، لكن كل المستدعين يمرّرون محدّدات CSS حرفية ثابتة (`.ar__status` …)؛ أداة تطوير محلية بلا مدخل خارجي. |
| [35](https://github.com/waslah-app/move-pro/security/code-scanning/35) | `js/xss-through-dom` | `apps/miniapp/src/surfaces/chat/ChatMedia.tsx:474` | إيجابي كاذب | `ChatMedia.tsx:474` قيمة `src` إمّا `localUrl` (رابط `blob:` من `URL.createObjectURL`) أو رابط موقَّع من `getLink` (خادمنا)، وتُسند عبر React إلى سمة `<video src>`؛ لا تحليل HTML، و`<video>` لا ينفّذ `javascript:`. |
| [36](https://github.com/waslah-app/move-pro/security/code-scanning/36) | `js/xss-through-dom` | `apps/miniapp/src/surfaces/chat/ChatMedia.tsx:576` | إيجابي كاذب | `ChatMedia.tsx:576` يسند `video.src` إلى رابط `blob:` أنشأه `URL.createObjectURL(blob)` في السطر 549 لقراءة المدّة؛ العنصر غير مُلحق بالصفحة ولا تحليل HTML. |
| [37](https://github.com/waslah-app/move-pro/security/code-scanning/37) | `js/stack-trace-exposure` | `docker/upstash-rest-shim/shim.ts:49` | إيجابي كاذب | `upstash-rest-shim/shim.ts` محاكٍ محلي في Docker يعيد `error.message` (لا `stack`) بالشكل الذي يعيده Upstash؛ للتطوير المحلي فقط. |
| [38](https://github.com/waslah-app/move-pro/security/code-scanning/38) | `js/stack-trace-exposure` | `scripts/diagnose-f1-09-fcp-v3.cjs:48` | إيجابي كاذب | `diagnose-f1-09-fcp-v3.cjs:48` خادم ملفات محلي على `127.0.0.1` لأداة تشخيص يعيد `String(err)`؛ لا مستخدمين خارجيين. |
| [39](https://github.com/waslah-app/move-pro/security/code-scanning/39) | `js/stack-trace-exposure` | `scripts/measure-tti.ts:734` | إيجابي كاذب | `measure-tti.ts:734` كذلك: خادم محلي لأداة قياس على `127.0.0.1`. |
| [40](https://github.com/waslah-app/move-pro/security/code-scanning/40) | `js/stack-trace-exposure` | `scripts/test-delivery-screens.ts:284` | إيجابي كاذب | `test-delivery-screens.ts:284` كذلك: خادم محلي لأداة تطوير. |
| [41](https://github.com/waslah-app/move-pro/security/code-scanning/41) | `js/regex-injection` | `tools/doc-gate/doc-gate.mjs:234` | حقيقي | `new RegExp(...)` يُبنى من قيمة الوسيط `--pr` في سطر الأوامر دون تحقّق أنها عدد صحيح. الوسيط يمرّره سير العمل من `github.event.pull_request.number` (عدد دائمًا)، فالاستغلال يتطلّب تحكّمًا بسطر الأوامر؛ الأثر ReDoS/مطابقة خاطئة محليًا. منخفض الخطورة. الإصلاح: رفض أي `--pr` ليس `^[0-9]+$` قبل بناء التعبير (يغيّر المحرّك ⇒ تحديث `ENGINE.sha256` في كل المستودعات بالتزامن). |
| [42](https://github.com/waslah-app/move-pro/security/code-scanning/42) | `js/regex/missing-regexp-anchor` | `deploy/capacity-run/monitor/monitor.ts:109` | إيجابي كاذب | `monitor.ts:109` يصنّف أسطر العمليات في مراقب الحمل؛ تعبير غير مرسّى للتصنيف لا للتحقّق من أصل. |
| [43](https://github.com/waslah-app/move-pro/security/code-scanning/43) | `js/regex/missing-regexp-anchor` | `tests/unit/wr-82-wasla-backup-pages.test.ts:19` | شيفرة اختبار فقط | ملف اختبار `wr-82-wasla-backup-pages.test.ts`. |
| [44](https://github.com/waslah-app/move-pro/security/code-scanning/44) | `js/regex/missing-regexp-anchor` | `tests/unit/wr-82-wasla-backup-pages.test.ts:21` | شيفرة اختبار فقط | ملف اختبار `wr-82-wasla-backup-pages.test.ts`. |
| [45](https://github.com/waslah-app/move-pro/security/code-scanning/45) | `js/insecure-temporary-file` | `deploy/capacity-run/load/db-audit.ts:360` | حقيقي | المسار الافتراضي `/tmp/cap-run` (أو `/tmp/...`) متوقَّع ومشترك، والكتابة بلا `mode` تعطي `0644` حسب umask؛ مستخدم محلي آخر يمكنه قراءة الأدلّة أو تهيئة المسار مسبقًا. أداة يشغّلها المشغِّل، فالخطورة منخفضة. الإصلاح: إنشاء المجلد بـ`0700` والكتابة بـ`mode: 0o600`. |
| [46](https://github.com/waslah-app/move-pro/security/code-scanning/46) | `js/insecure-temporary-file` | `deploy/capacity-run/load/db-audit.ts:498` | حقيقي | المسار الافتراضي `/tmp/cap-run` (أو `/tmp/...`) متوقَّع ومشترك، والكتابة بلا `mode` تعطي `0644` حسب umask؛ مستخدم محلي آخر يمكنه قراءة الأدلّة أو تهيئة المسار مسبقًا. أداة يشغّلها المشغِّل، فالخطورة منخفضة. الإصلاح: إنشاء المجلد بـ`0700` والكتابة بـ`mode: 0o600`. |
| [47](https://github.com/waslah-app/move-pro/security/code-scanning/47) | `js/insecure-temporary-file` | `deploy/capacity-run/load/multi-city-report.ts:161` | حقيقي | المسار الافتراضي `/tmp/cap-run` (أو `/tmp/...`) متوقَّع ومشترك، والكتابة بلا `mode` تعطي `0644` حسب umask؛ مستخدم محلي آخر يمكنه قراءة الأدلّة أو تهيئة المسار مسبقًا. أداة يشغّلها المشغِّل، فالخطورة منخفضة. الإصلاح: إنشاء المجلد بـ`0700` والكتابة بـ`mode: 0o600`. |
| [48](https://github.com/waslah-app/move-pro/security/code-scanning/48) | `js/insecure-temporary-file` | `deploy/capacity-run/load/capacity.ts:1394` | حقيقي | المسار الافتراضي `/tmp/cap-run` (أو `/tmp/...`) متوقَّع ومشترك، والكتابة بلا `mode` تعطي `0644` حسب umask؛ مستخدم محلي آخر يمكنه قراءة الأدلّة أو تهيئة المسار مسبقًا. أداة يشغّلها المشغِّل، فالخطورة منخفضة. الإصلاح: إنشاء المجلد بـ`0700` والكتابة بـ`mode: 0o600`. |
| [49](https://github.com/waslah-app/move-pro/security/code-scanning/49) | `js/insecure-temporary-file` | `deploy/capacity-run/load/capacity.ts:1464` | حقيقي | المسار الافتراضي `/tmp/cap-run` (أو `/tmp/...`) متوقَّع ومشترك، والكتابة بلا `mode` تعطي `0644` حسب umask؛ مستخدم محلي آخر يمكنه قراءة الأدلّة أو تهيئة المسار مسبقًا. أداة يشغّلها المشغِّل، فالخطورة منخفضة. الإصلاح: إنشاء المجلد بـ`0700` والكتابة بـ`mode: 0o600`. |
| [50](https://github.com/waslah-app/move-pro/security/code-scanning/50) | `js/insecure-temporary-file` | `deploy/capacity-run/load/capacity.ts:1478` | حقيقي | المسار الافتراضي `/tmp/cap-run` (أو `/tmp/...`) متوقَّع ومشترك، والكتابة بلا `mode` تعطي `0644` حسب umask؛ مستخدم محلي آخر يمكنه قراءة الأدلّة أو تهيئة المسار مسبقًا. أداة يشغّلها المشغِّل، فالخطورة منخفضة. الإصلاح: إنشاء المجلد بـ`0700` والكتابة بـ`mode: 0o600`. |
| [51](https://github.com/waslah-app/move-pro/security/code-scanning/51) | `js/insecure-temporary-file` | `deploy/capacity-run/mocks/telegram-mock-server.ts:71` | حقيقي | المسار الافتراضي `/tmp/cap-run` (أو `/tmp/...`) متوقَّع ومشترك، والكتابة بلا `mode` تعطي `0644` حسب umask؛ مستخدم محلي آخر يمكنه قراءة الأدلّة أو تهيئة المسار مسبقًا. أداة يشغّلها المشغِّل، فالخطورة منخفضة. الإصلاح: إنشاء المجلد بـ`0700` والكتابة بـ`mode: 0o600`. |
| [52](https://github.com/waslah-app/move-pro/security/code-scanning/52) | `js/insecure-temporary-file` | `packages/infrastructure/backup/local-storage-adapter.ts:42` | حقيقي | `local-storage-adapter.ts:42` يكتب ملفات النسخ الاحتياطي (تفريغ قاعدة بيانات) بـ`writeFile` بلا `mode`، فتنشأ `0644` في `BACKUP_LOCAL_DIR`؛ الإنذار يأتي من مسار `tmpdir()` في الاختبارات، لكن الضعف قائم في الإنتاج: النسخ مقروءة لأي مستخدم محلي. منخفض/متوسط. الإصلاح: مجلد `0700` وملفات `0o600`. |
| [53](https://github.com/waslah-app/move-pro/security/code-scanning/53) | `js/insecure-temporary-file` | `scripts/emit-run-manifest.ts:94` | حقيقي | `emit-run-manifest.ts:94` المسار الافتراضي `/tmp/run-manifest.json` متوقَّع ويُكتب بلا `mode`. منخفض. الإصلاح: `mode: 0o600`. |
| [54](https://github.com/waslah-app/move-pro/security/code-scanning/54) | `js/file-system-race` | `deploy/capacity-run/monitor/collect-evidence.ts:85` | إيجابي كاذب | `collect-evidence.ts:85` يقرأ ملفات أدلّة أنتجها المشغِّل نفسه في مجلد التشغيل؛ لا طرف آخر يستبدلها. |
| [55](https://github.com/waslah-app/move-pro/security/code-scanning/55) | `js/file-system-race` | `packages/agent-core/memory/storage.ts:155` | إيجابي كاذب | `agent-core/memory/storage.ts:155` يقصّ ملف ذاكرة داخل مجلد محصور بـ`safePath`؛ `existsSync` ثم القراءة سباق تزامن داخل العملية نفسها، وأي خطأ يُلتقط في `guardedSync`؛ لا حدّ أمني. |
| [56](https://github.com/waslah-app/move-pro/security/code-scanning/56) | `js/file-system-race` | `scripts/check-admin-metric-snapshot-contract.ts:81` | إيجابي كاذب | `check-admin-metric-snapshot-contract.ts` فحص CI يقرأ ملفات المستودع؛ لا مهاجم بين الفحص والقراءة. |
| [57](https://github.com/waslah-app/move-pro/security/code-scanning/57) | `js/file-system-race` | `scripts/check-egress-boundary.ts:642` | إيجابي كاذب | `check-egress-boundary.ts:642` فحص CI على ملفات المستودع. |
| [58](https://github.com/waslah-app/move-pro/security/code-scanning/58) | `js/file-system-race` | `scripts/check-paid-broadcast-guard.ts:54` | إيجابي كاذب | `check-paid-broadcast-guard.ts` فحص CI على ملفات المستودع. |
| [59](https://github.com/waslah-app/move-pro/security/code-scanning/59) | `js/file-system-race` | `scripts/check-rider-surface-timing.ts:19` | إيجابي كاذب | `check-rider-surface-timing.ts` فحص CI على ملفات المستودع. |
| [60](https://github.com/waslah-app/move-pro/security/code-scanning/60) | `js/file-access-to-http` | `deferred/field-experiments/bench/run-open-loop.ts:114` | إيجابي كاذب | `deferred/field-experiments/bench/run-open-loop.ts` أداة قياس مؤجّلة يرسل فيها المشغِّل حملًا إلى هدف يختاره في سطر الأوامر؛ الإرسال هو الغرض. |
| [61](https://github.com/waslah-app/move-pro/security/code-scanning/61) | `js/file-access-to-http` | `tools/doc-gate/doc-gate.mjs:351` | إيجابي كاذب | الطلب يذهب إلى أصل ثابت `https://api.github.com` فقط؛ رقم الـPR والمستودع يُقرآن من ملف الحدث `GITHUB_EVENT_PATH` الذي يكتبه المشغّل نفسه. لا بيانات ملف تُرسل إلى وجهة يتحكّم بها طرف خارجي. |
| [62](https://github.com/waslah-app/move-pro/security/code-scanning/62) | `js/file-access-to-http` | `tools/doc-gate/integrity.mjs:561` | إيجابي كاذب | `api()` في `integrity.mjs` لا يطلب إلا `api.github.com` أو روابط `Link` للترقيم التي تعيدها GitHub نفسها؛ ما يُقرأ من الملفات (مسارات/SHA) يُستعمل معرّفًا في الطلب لا حمولةً إلى طرف ثالث. |
| [63](https://github.com/waslah-app/move-pro/security/code-scanning/63) | `js/indirect-command-line-injection` | `scripts/check-roadmap.mjs:58` | حقيقي | `check-roadmap.mjs:58` ينفّذ `execSync(`git ${args.join(" ")}`)` بقيم من الوسائط/البيئة؛ كما في core#13. منخفض. الإصلاح: `execFileSync('git', args)`. |
| [64](https://github.com/waslah-app/move-pro/security/code-scanning/64) | `js/indirect-command-line-injection` | `scripts/check-state-sync.ts:325` | حقيقي | `check-state-sync.ts:325` النمط نفسه (نصّ أمر git عبر الصدفة). منخفض. الإصلاح: `execFileSync`. |
| [65](https://github.com/waslah-app/move-pro/security/code-scanning/65) | `js/http-to-file-access` | `deploy/capacity-run/load/isolate.ts:66` | إيجابي كاذب | `isolate.ts:66` يكتب استجابات القياس إلى ملف الأدلّة JSONL؛ هذا غرض أداة الحمل، والمسار ثابت من `RUN_DIR`. |
| [66](https://github.com/waslah-app/move-pro/security/code-scanning/66) | `js/http-to-file-access` | `deploy/capacity-run/load/lib.ts:390` | إيجابي كاذب | `lib.ts:390` يلحق أحداث الحمل (أزمنة/حالات) بملف الأدلّة. |
| [67](https://github.com/waslah-app/move-pro/security/code-scanning/67) | `js/http-to-file-access` | `deploy/capacity-run/load/mixed-telegram.ts:166` | إيجابي كاذب | `mixed-telegram.ts:166` يكتب مقاييس الاستجابة إلى ملف الأدلّة. |
| [68](https://github.com/waslah-app/move-pro/security/code-scanning/68) | `js/http-to-file-access` | `deploy/capacity-run/load/capacity.ts:1287` | إيجابي كاذب | `capacity.ts:1287` يكتب نتائج القياس إلى ملف الأدلّة. |
| [69](https://github.com/waslah-app/move-pro/security/code-scanning/69) | `js/http-to-file-access` | `deploy/capacity-run/monitor/monitor.ts:42` | إيجابي كاذب | `monitor.ts:42` يكتب عيّنات المراقبة إلى ملف الأدلّة. |
| [70](https://github.com/waslah-app/move-pro/security/code-scanning/70) | `js/http-to-file-access` | `tools/doc-gate/doc-gate.mjs:402` | إيجابي كاذب | الكتابة إلى `GITHUB_STEP_SUMMARY` (ملف ملخّص الخطوة الذي يوفّره المشغّل) لنتيجة التحقّق النصيّة. هذا هو الغرض من الأداة؛ لا مسار يتحكّم به المهاجم ولا تنفيذ للمحتوى. |
| [71](https://github.com/waslah-app/move-pro/security/code-scanning/71) | `js/http-to-file-access` | `tools/doc-gate/integrity.mjs:694` | إيجابي كاذب | كتابة تقرير التحقّق إلى `GITHUB_STEP_SUMMARY`؛ المحتوى نصّ ملخّص من استجابات GitHub API ولا يُنفَّذ، والمسار يحدّده المشغّل. |

## تحديث بعد التدقيق المستقل للإنذارات واحدًا واحدًا (2026-12-26، main `b6fae100`)

لا يُغلَق ولا يُرفَض أيُّ إنذار بهذا المستند. كلُّ إغلاقٍ يكون بقرارٍ فرديٍّ لكلِّ إنذارٍ بعدَ مراجعةٍ مستقلّة (توجيه المالك 2026-12-26).

- **#5 `py/tarslip`: مُصلَح (fixed)** في 04:03:39Z بتحليل main بعدَ دمج #117. صار عدد المفتوح 70.
- تصنيفاتٌ صُحِّحت بعدَ قراءة المسار كاملًا:

| الإنذار | التصنيف أعلاه | التصنيف بعدَ التدقيق | السبب |
|---|---|---|---|
| #41 `js/regex-injection` | حقيقي | إيجابي كاذب | `doc-gate.yml` يقبل `--pr` فقط إن طابق `pr-([1-9][0-9]*)`، وفي `pull_request` يُؤخذ الرقم من ملف الحدث. |
| #63 و#64 `js/indirect-command-line-injection` | حقيقي | إيجابي كاذب، مع توصية تحصين | القيم في CI إمّا SHA يولّدها GitHub أو `default_branch` يضبطه المشرف. يُنصح بالانتقال إلى `execFileSync`. |
| #51 `js/insecure-temporary-file` (telegram mock) | حقيقي | اختبار فقط | يُشغَّل من `svc.sh` وmonitor في تشغيل القياس فقط. |
| #37 `js/stack-trace-exposure` | إيجابي كاذب | إيجابي كاذب، والسبب مُصحَّح | الـshim منشور فعلًا على CasaOS، والمكشوف رسائل خطأ Redis لعميل موثَّق لا تتبّع مكدّس. ملاحظة: القيمة الافتراضية `SHIM_TOKEN="shim-token"` معروفة. |
| #55 `js/file-system-race` (`agent-core/memory/storage.ts`) | إيجابي كاذب | **حقيقي (منخفض)** | `truncateToLast` يفحص ثم يقرأ ثم يكتب، فالسطر الذي تُلحقه عملية أخرى بين القراءة والكتابة يضيع. يصلحه [#123](https://github.com/waslah-app/move-pro/pull/123). |

- **أعلى الإنذارات الحقيقية خطورةً:** #52 (`local-storage-adapter.ts:42`، متوسطة). يكتب ناتج `pg_dump` غير مشفّر بلا `mode` (0644، والدليل 0755)، وهو مستعمل عبر `BACKUP_LOCAL_DIR`. إصلاحه في طلب منفصل.

### الطلبات المرتبطة والعدد الحي (2026-12-27، main `f7ad6248ba4fd254ad4259ff77c85f4948e646fd`)

- **المصدر:** `GET /repos/waslah-app/move-pro/code-scanning/alerts?state=open`، مقروء 2026-12-27 ‏(بعد تحليل main ‏`3f3c6a89`): **66 إنذارًا مفتوحًا**.
- **الإنذارات المُصلَحة (fixed):** #1 و#2 و#5 و#52 و#55.
  - #1 و#2 أُصلحا بتحليل main بعد دمج [#116](https://github.com/waslah-app/move-pro/pull/116).
  - #5 أُصلح بعد دمج #117.
  - #55 أُصلح بتحليل main بعد دمج [#123](https://github.com/waslah-app/move-pro/pull/123) ‏(01:02:01Z).
  - #52 أُصلح بتحليل main بعد دمج [#119](https://github.com/waslah-app/move-pro/pull/119) ‏(03:50:40Z).

| الإنذار | الطلب | الحالة |
|---|---|---|
| #1 و#2 `actions/missing-workflow-permissions` | [#116](https://github.com/waslah-app/move-pro/pull/116) | مدموج، والإنذاران `fixed` |
| #37 `js/stack-trace-exposure` (`docker/upstash-rest-shim/shim.ts`) | [#120](https://github.com/waslah-app/move-pro/pull/120) أغلق R5-S1 وحده، وهو القيمة الافتراضية لـ`SHIM_TOKEN`، ولا يعالج #37 | مفتوح. الحكم: إيجابي كاذب، فالمحوّل صورة اختبار لا تُشحن. لم يُرفض التنبيه (لا dismiss) |
| #45 إلى #50 `js/insecure-temporary-file` (أداة الحمل) | [#121](https://github.com/waslah-app/move-pro/pull/121) | مدموج، والإنذارات الستة `fixed` (2026-12-27T14:58:02Z، تحليل main ‏`7ae04d2a`) |
| #52 `js/insecure-temporary-file` (`local-storage-adapter.ts`) | [#119](https://github.com/waslah-app/move-pro/pull/119) | مدموج، والإنذار `fixed` |
| #55 `js/file-system-race` (`agent-core/memory/storage.ts`) | [#123](https://github.com/waslah-app/move-pro/pull/123) | مدموج، والإنذار `fixed` |

- **قياس 2026-12-27 بعد دمج #122 (main ‏`d5fe9bdb`):** ‏60 إنذارًا مفتوحًا. #45 إلى #50 `fixed`. #37 ما زال `open`، وآخر نسخة منه على `dd7725c8`. صُحّح صف #37، إذ كان يُفهم منه أن #120 يعالجه.
- **قيد الإغلاق:** لا يُعدّ أي إنذار مغلقًا قبل أن يعيده تحليل main بعد الدمج بحالة `fixed`. لم يُرفض أي إنذار.
