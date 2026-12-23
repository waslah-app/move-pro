# سجلُّ اختبارِ `core-pin-a75c3d61` — رفعُ تثبيتِ عقدِ CORE

> مُقسَّمٌ من [`14-test-log.md`](14-test-log.md): السجلُّ على سقفِ الوثيقةِ (400 سطر، `scripts/check-docs-budget.ts`)؛ مدخلُ `core-pin-a75c3d61` يُكتَبُ هنا، والسجلُّ الأصليُّ يبقى على سقفِه بلا حذفِ دليل.

## 2026-12-23 — Core pin `a75c3d61` بعدَ CORE #186 (WR-NONE)

- **السبب:** بعدَ دمجِ CORE #186 (تجميدُ `POST /v1/trust/commands` بـ410 `TRUST_MOVED`) صارَ فحصُ طزاجةِ العقودِ أحمرَ على main عندَ `d09ca85c`، لأنّ النسخةَ المنقولةَ لم تعدْ تطابقُ المصدر.
- **التغييرُ:** `WASLA_CORE_SHA` في `.github/workflows/ci.yml` انتقلَ من `52f296a4` إلى `a75c3d61eeccbce6b9d685470cad766850ca161c`، وهو التزامُ دمجِ CORE #186.
- **نقلُ العقدِ:** `docs/contracts/core/transport/core-v1.yaml` نُسخَ حرفيًا من Core عندَ الالتزامِ نفسِه، وبصمتُه `3701a85082f9e8149487a914962a02836bd6cca55d475af06c9679c476d8b162` مطابقةٌ للمصدر.
- **سجلُّ المصدرِ:** `docs/contracts/core/PROVENANCE.md` يحملُ البصمةَ وسطرَ التثبيتِ (`pin waslah-app/core a75c3d61… transport/core-v1.yaml`) ضمنَ سقفِ 400 سطر.
- **القياسُ المحلّي:** `check-contract-freshness.ts --from-dir=<core عند a75c3d61>` ناجح، ومعه `lint` و`check-docs-budget` و`check-docs-hygiene` و`check-state-sync` و`check-roadmap.mjs` و`check-execution-roadmap.ts`. الحَكَمُ النهائيُّ هوَ CI على الطلب.
- **`WR-NONE`:** رفعُ تثبيتٍ محضٌ؛ لا يتغيّرُ سلوكُ MOVE ولا بياناتُه ولا تشغيلُه.
- **الحالةُ:** `implemented in code` · `verified in CI` عندَ نجاحِ الفحوصِ على الرأسِ الحاليِّ فقط — ولا يعني ذلكَ جاهزيّةَ نشرٍ أو إنتاج.
