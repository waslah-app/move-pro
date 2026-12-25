# سجلُّ اختبارِ `core-pin-da9e2c5e` — رفعُ تثبيتِ عقدِ CORE

> مُقسَّمٌ من [`14-test-log.md`](14-test-log.md) على نمطِ `core-pin-a75c3d61`: السجلُّ الأصليُّ على سقفِه (400 سطر).

## 2026-12-26 — Core pin `da9e2c5e` (WR-NONE، XPIN-02)

- **السبب:** مراجعةُ الجولةِ 8 (XPIN-02): تثبيتُ CORE في Move Pro عندَ `a75c3d61` متأخّرٌ 38 commit عن main `da9e2c5e`.
- **التغييرُ:** `WASLA_CORE_SHA` في `.github/workflows/ci.yml` من `a75c3d61` إلى `da9e2c5e4a3796b7452ceab6129013d44ae1b54a`.
- **العقدُ:** `git -C core show da9e2c5e:contracts/openapi/core-v1.yaml | sha256sum` = `3701a85082f9e8149487a914962a02836bd6cca55d475af06c9679c476d8b162` = بصمةُ `docs/contracts/core/transport/core-v1.yaml`؛ لا نقلَ. سطرُ السندِ في `PROVENANCE.md` يبقى على `a75c3d61` لأنّه التزامُ النقل، والملفُّ لم يتغيّر بعده.
- **سطحُ العقود:** `git diff --name-only a75c3d61 da9e2c5e -- contracts db` = `contracts/registry.json` وحدَه (`8e1af9b` حذفُ إعفاءِ النسخةِ المنقولةِ بعدَ move-pro#103، و`e88bbdf` مرجعا اختبارٍ لـTools #54).
- **الحَكَم:** رحلةُ ربطِ CORE الحيّةُ في CI أمامَ `da9e2c5e` على هذا الطلب.
- **الحالةُ:** `verified in CI` عندَ نجاحِ الفحوصِ على الرأسِ الحاليِّ فقط — لا يعني جاهزيّةَ نشرٍ أو إنتاج.
