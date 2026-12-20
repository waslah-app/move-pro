# سجلُّ اختبارِ `core-pin-52f296a4` — رفعُ تثبيتِ عقدِ CORE

> مُقسَّمٌ من [`14-test-log.md`](14-test-log.md): السجلُّ بلغَ سقفَ الوثيقةِ (400 سطر، `scripts/check-docs-budget.ts`)؛ مدخلُ `core-pin-52f296a4` الجديدُ يُكتَبُ هنا، والسجلُّ الأصليُّ يبقى على سقفِه بلا حذفِ دليل.

## 2026-12-20 — Core pin `52f296a4` بعدَ CORE #181 (WR-NONE)

- **التغييرُ:** التثبيتُ الحيُّ في `.github/workflows/ci.yml` (`WASLA_CORE_SHA`) انتقلَ من `38d42751` إلى Core `52f296a4ab8a52e8c288a287f574d925238d13f5`، وهو رأسُ `waslah-app/core` بعدَ دمجِ #179 و#181.
- **نقلُ العقدِ:** `docs/contracts/core/transport/core-v1.yaml` نُسخَ حرفيًا من Core عندَ الالتزامِ نفسِه، وبصمتُه `503111aca65838d4f90beb060d55c03b3fd7c316421181fb3b85c0a9b8679a5c` مطابقةٌ للمصدر.
- **سجلُّ المصدرِ:** `docs/contracts/core/PROVENANCE.md` يحملُ البصمةَ وسطرَ التثبيتِ الجديدَ (`pin waslah-app/core 52f296a4… transport/core-v1.yaml`)، ويُبقي السطرَ التاريخيَّ لم يُمحَ.
- **القياس:** لم يُشغَّل اختبارٌ محلّيٌّ إضافيٌّ لهذا النقل؛ الحَكَمُ هوَ CI على الطلبِ: `verify` (ميزانُ التوثيقِ) و`core-contract-parity` و`core-contract-freshness` و`execution-roadmap`.
- **`WR-NONE`:** لا إدخالَ في سجلِ العملِ (Work Record) لهذا التغييرِ لأنّه رفعُ تثبيتٍ محضٌ لا عملَ منتجٍ جديد؛ الإعلانُ مطلوبٌ في وصفِ الطلبِ كذلك.
- **الحالةُ:** `implemented in code` · `verified in CI` عندَ نجاحِ الفحوصِ على الرأسِ الحاليِّ — ولا يعني ذلكَ جاهزيّةَ نشرٍ أو إنتاج.
