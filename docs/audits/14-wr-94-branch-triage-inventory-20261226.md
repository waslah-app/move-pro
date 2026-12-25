# فرزُ الفروعِ البعيدةِ في `waslah-app/move-pro` — جردٌ للقراءةِ فقط (WR-94)

> **التاريخ:** 2026-12-26 (Asia/Riyadh) · **main:** `8a676f016ed7e017bf12b8dfa64dfc59ff482429` · **البند:** WR-94 · **النوع:** وثائقُ فقط؛ لم يُحذَفْ فرعٌ ولم يُنشَأْ وسمٌ ولم يُدفَعْ إلى أيِّ فرعٍ غيرِ فرعِ هذا الطلب.

## الطريقة (قابلةٌ للإعادة)

```bash
git fetch origin '+refs/heads/*:refs/remotes/origin/*'
gh pr list -R waslah-app/move-pro --state all -L 1000 --json number,headRefName,state,mergedAt
# لكلِّ فرع b ≠ main:
git rev-list --left-right --count origin/b...origin/main   # ahead / behind
git cherry origin/main origin/b | grep -c "^+"              # commits فريدةٌ ترقيعيًّا
```

التصنيفُ بالترتيب: A إن كان `ahead = 0`؛ وإلّا B إن كانت الفريدةُ 0؛ وإلّا C إن وُجدَ PR مدموجٌ للفرع؛ وإلّا D إن وُجدَ PR مغلق؛ وإلّا E.

## الخلاصة — 82 فرعًا غيرَ main

| الفئة | العدد | المقترحُ (لا يُنفَّذُ في هذا الطلب) |
|---|---|---|
| A — مدموجٌ بالكامل (لا commit غيرَ موجودٍ في main) | 60 | مرشّحٌ للحذف بعدَ وسمِ `archive/<branch>` على الـSHA المذكور؛ الحذفُ نفسُه في طلبٍ لاحقٍ بموافقة |
| B — مكافئٌ ترقيعيًّا (`git cherry` لا يجدُ تغييرًا فريدًا؛ غالبًا squash) | 2 | كالفئة A بعدَ تأكيدٍ يدويٍّ لمطابقةِ diff |
| C — PR مدموجٌ لكنّ الفرعَ يحملُ commits فريدةً (تحتاجُ مراجعةً قبلَ أيِّ قرار) | 9 | مراجعةُ الـcommits الفريدةِ واحدًا واحدًا: إمّا PR جديدٌ لما يُفيد، أو وسمُ أرشيفٍ مع سببٍ مكتوب |
| D — PR مغلقٌ دونَ دمج | 10 | وسمُ أرشيفٍ يحفظُ الأثر؛ قرارُ الإغلاقِ موجودٌ في الـPR |
| E — غيرُ مدموجٍ وبلا PR | 1 | مراجعةٌ يدويّة؛ لا قرارَ مسجَّلٌ له |

**ملاحظة صدق:** نصُّ البندِ في `STATUS.md` يذكرُ 34 فرعًا (لقطة 2026-12-12)؛ العددُ المقيسُ اليومَ 82 فرعًا غيرَ main (83 مع main). الرقمُ القديمُ لقطةٌ تاريخيّةٌ لا يُبنى عليها.

## الجدولُ الكامل

| الفئة | الفرع | SHA الرأس | ahead | فريدة | behind | آخرُ commit | PR |
|---|---|---|---|---|---|---|---|
| A | `chore/core-pin-52f296a4` | `c5e7a13e4285a59576e501a9f47d03955ee12fb9` | 0 | 0 | 40 | 2026-12-20 | #96:MERGED |
| A | `chore/core-pin-a75c3d61-20261223` | `0d07d09cdb8bcdaf1bda765a8af80bf335ea89c5` | 0 | 0 | 28 | 2026-12-23 | #103:MERGED |
| A | `ci/artifact-actions-v7-v8` | `edd6460ffc7fd24f0089857183a8bf523f9271f9` | 0 | 0 | 327 | 2026-12-10 | #45:MERGED |
| A | `ci/core-clone-canonical-slug-20261224` | `1cfc7d5d9962674d68382ed038e75b0ef9c078fe` | 0 | 0 | 10 | 2026-12-24 | #107:MERGED |
| A | `ci/dependabot-lockfile-ignore-scripts-20261225` | `16b898c6168bde81165af5826ee32f1efe4f92c0` | 0 | 0 | 7 | 2026-12-25 | #108:MERGED |
| A | `ci/integrity-1.2.2-step1` | `832e14a078504f51f0354e379d1288980cda9d37` | 0 | 0 | 331 | 2026-12-10 | #43:MERGED |
| A | `ci/integrity-1.2.2-step2` | `0c1e1ae4b817fcf2eb96031d76d13b1a43768583` | 0 | 0 | 329 | 2026-12-10 | #44:MERGED |
| A | `ci/merge-queue-step1` | `d1be899890825f7b42138493182ff41456e7a349` | 0 | 0 | 111 | 2026-12-19 | #77:MERGED |
| A | `ci/merge-queue-step2` | `96ba86fc2087ca258d25612a9c110f63178999ce` | 0 | 0 | 76 | 2026-12-19 | #78:MERGED |
| A | `ci/mirror-gcr-docker-hub-outage` | `09c8bc9a6c74ffd87bb30830068bad7dbc9e06bd` | 0 | 0 | 132 | 2026-12-18 | #89:MERGED |
| A | `ci/pin-gate-workflows-actions-v7` | `d8b0672f5d3698c5f99276e50a753059ace7821a` | 0 | 0 | 337 | 2026-12-10 | #39:MERGED |
| A | `ci/pin-integrity-1.2.1-step1` | `58820d24369d9c865e95e4427e397060b71586ee` | 0 | 0 | 337 | 2026-12-10 | #42:MERGED |
| A | `ci/workflow-permissions-push-header-20261225` | `5d0452273d6c3efca1045e9c74d9f20fdc22906e` | 0 | 0 | 5 | 2026-12-25 | #109:MERGED |
| A | `contracts/core-v1-account-links` | `4cfb6240f8f4e7a5fe82275bdd5eb544bdf59c54` | 0 | 0 | 306 | 2026-12-12 | #53:MERGED |
| A | `core-integration/o9-resume` | `4cab73f37f275f985d4b596a3f7495ee1318651e` | 0 | 0 | 300 | 2026-12-12 | #54:MERGED |
| A | `dependabot/docker/docker/upstash-rest-shim/oven/bun-1.5.0` | `29ddc1c4cfcb55705464d07e10041c2064135a2f` | 0 | 0 | 34 | 2026-12-22 | #99:MERGED |
| A | `dependabot/npm_and_yarn/apps/miniapp/preact-render-to-string-6.8.4` | `3e8bbf6a541f5b8c70ebee1111b642aec49b7345` | 0 | 0 | 275 | 2026-12-14 | #65:MERGED |
| A | `deps/bun-1-4-5-deferrals` | `09a058c44c1ce805368874f467721e4453a1ebde` | 0 | 0 | 308 | 2026-12-11 | #52:MERGED |
| A | `deps/defer-preact-11-measured` | `b0a06a2a18cc91b498eb738f47c4f985e37226a5` | 0 | 0 | 322 | 2026-12-10 | #47:MERGED |
| A | `deps/hono-4.13.26-20261225` | `b71e165ba4679288da5fa6b53d340f963ed0839d` | 0 | 0 | 3 | 2026-12-25 | #110:MERGED |
| A | `deps/package-lock-resync-20261226` | `ddf99d3fd3e69fdb521a2c86773ba0851016b5c6` | 0 | 0 | 1 | 2026-12-25 | #111:MERGED |
| A | `deps/patch-render-to-string-bun` | `1858ca3d5142e0b38c840be9a8fe7ab8d7f0486d` | 0 | 0 | 324 | 2026-12-10 | #46:MERGED |
| A | `docs/d02-legacy-move-erasure-adr` | `be7fe09cd49fc2a61a0eb9698df11eece2d4bc45` | 0 | 0 | 46 | 2026-12-19 | #95:MERGED |
| A | `docs/dependabot-npm-patch-finding` | `f118bc7b837f618750602e0baf19fdae36ebefbb` | 0 | 0 | 320 | 2026-12-10 | #48:MERGED |
| A | `docs/identity-provider-options-adr0164-superseded-101` | `9b19d451d9d1bd7803bdf782948c2b93b7a862d6` | 0 | 0 | 24 | 2026-12-23 | #102:MERGED |
| A | `docs/neutral-jafucho-wording-20261223` | `2f1216e4f8ad1b5ce1dde13116f11759fb8dcd9e` | 0 | 0 | 13 | 2026-12-23 | #106:MERGED |
| A | `docs/prd-004-007-retired-infra-audit-20261223` | `570b03ad5e98c72cfd06a1fdd7e137ee43247e3b` | 0 | 0 | 20 | 2026-12-23 | #104:MERGED |
| A | `docs/prd-gate-retired-infra-evidence-20261222` | `fdfca515528b35dba4d2c6fc0d0d904154648473` | 0 | 0 | 32 | 2026-12-22 | #100:MERGED |
| A | `docs/status-production-rows-audit-20261223` | `2baa2fe9f4f78785ba16dcec005b8bd7298c314a` | 0 | 0 | 15 | 2026-12-23 | #105:MERGED |
| A | `feat/provider-refunds` | `d25559f4ae302608aaf9a35039ba8a93279b6c7b` | 0 | 0 | 314 | 2026-12-11 | #51:MERGED |
| A | `feat/wr-87-core-erasure-path` | `4829495a69721f5864fbacb37586523844533946` | 0 | 0 | 165 | 2026-12-17 | #81:MERGED |
| A | `feat/wr-88-core-geography-link` | `569902e85ed6373eed17673a5ec99871dd45269e` | 0 | 0 | 259 | 2026-12-15 | #62:MERGED |
| A | `feat/wr-91-provider-subscriptions` | `6f38361ef042256cfd7d36eb6474b24ae6711530` | 0 | 0 | 247 | 2026-12-16 | #64:MERGED |
| A | `fix/d8-test-city-residue` | `dd15eda8528a4daee8e129f542bb3ca6bcf48e0e` | 0 | 0 | 341 | 2026-12-10 | #41:MERGED |
| A | `fix/f-mp-rt-1-silent-transport` | `42ce6a073ce617e4e4a14aa2c6b61be585a5e583` | 0 | 0 | 97 | 2026-12-19 | #74:MERGED |
| A | `fix/find-offering-lapsed-holds` | `d9fb7958c400031ec92de98b5b00544b73018d45` | 0 | 0 | 270 | 2026-12-14 | #68:MERGED |
| A | `fix/integration-city-leak-guard` | `56815af33dc1bccd8a2931d6b784e4ea7f49b634` | 0 | 0 | 220 | 2026-12-16 | #86:MERGED |
| A | `fix/load01m-test-unique-fetch-counter` | `9fb0043cdd06429f6ac98e052aa9a0822a9eb115` | 0 | 0 | 192 | 2026-12-16 | #88:MERGED |
| A | `fix/payments-sandbox-only` | `7619d787d367e531c10969ea2747ede3c34664f9` | 0 | 0 | 183 | 2026-12-17 | #80:MERGED |
| A | `fix/remove-legacy-identity-link` | `54635f523e7e38e73e853e1c7a92332fa0f4fb80` | 0 | 0 | 50 | 2026-12-19 | #93:MERGED |
| A | `fix/revendor-core-openapi-tools-access` | `8a27f4957cd9d316746796f03e2b22260bf45ec5` | 0 | 0 | 268 | 2026-12-14 | #69:MERGED |
| A | `fix/revendor-core-v1-38d4275` | `94d2a1d51a3b2ce5580ae16dfd90a6f07b6cc5fb` | 0 | 0 | 231 | 2026-12-16 | #83:MERGED |
| A | `fix/revendor-core-v1-identity-read` | `f5011e400c298f7d04aec31c808df5e6abff87b6` | 0 | 0 | 345 | 2026-12-10 | #40:MERGED |
| A | `fix/revendor-outbound-delivery-eb905ab` | `85166db96ea4991958ebb1e09d1b4ef17e2b07c3` | 0 | 0 | 233 | 2026-12-16 | #82:MERGED |
| A | `fix/wr-91-start-subscription-advisory-lock` | `7206f3705f8c802f4cbae2a40d210d445d2c34ef` | 0 | 0 | 236 | 2026-12-16 | #79:MERGED |
| A | `fix/wr62-restrict-sqlstate-pg18` | `79635b7c921b92b2a238e0a4900cbfa15654eb53` | 0 | 0 | 242 | 2026-12-15 | #70:MERGED |
| A | `fix/wr62-version-read-fails-loudly` | `497df775b3bff3e19bdad956868920567774df2f` | 0 | 0 | 239 | 2026-12-16 | #75:MERGED |
| A | `gate/verifier-anchor-step1` | `91f5896553a5ede5a7442b19ffc39c0f0cd88b03` | 0 | 0 | 359 | 2026-12-08 | #33:MERGED |
| A | `gate/verifier-anchor-step1b` | `de661d4f4ece97e64461e1cddc19c6f65ba39779` | 0 | 0 | 354 | 2026-12-08 | #35:MERGED |
| A | `gate/verifier-anchor-step2` | `7cba1c8f956c59965faa44268fa016f490b84eaa` | 0 | 0 | 352 | 2026-12-08 | #36:MERGED |
| A | `gates/f07-pin-waslah-core-refs` | `a41ed961852e04062d6df981424e0cfdaf9af172` | 0 | 0 | 225 | 2026-12-16 | #71:MERGED |
| A | `gov/codeowners-xuuux-voox` | `1e01510650f900cea781136f05992da6a544fe6f` | 0 | 0 | 257 | 2026-12-15 | #72:MERGED |
| A | `governance/dec-26-owner-directive-naming` | `50606b8c2a9922f9ab07f0c7f7ec80e80a83e1e6` | 0 | 0 | 297 | 2026-12-12 | #55:MERGED |
| A | `ops/retire-render-blueprint` | `ce9cd284d4a079505750e469a900a2e606099a13` | 0 | 0 | 82 | 2026-12-19 | #84:MERGED |
| A | `sec/deploy-image-digest-pins` | `a314fcf2ae168b583c2be6ba7cf4c0dc866483e6` | 0 | 0 | 158 | 2026-12-17 | #90:MERGED |
| A | `sec/f-rls-4-anon-truncate-surface` | `11750811759e50f89eef39256feda9a8f102cebc` | 0 | 0 | 121 | 2026-12-18 | #73:MERGED |
| A | `sec/sec-15-vite-8-3-7` | `a6f2d457018095070b5e5db24a8a2f089bbaa638` | 0 | 0 | 195 | 2026-12-16 | #87:MERGED |
| A | `wr-87-core-link` | `796a3cfc0ad05bbb42085aa5078244aaac7169b1` | 0 | 0 | 198 | 2026-12-16 | #63:MERGED |
| A | `wr-96-real-resource-bookings` | `d42d2b3c9f5d3695f1dbfef19a58606d6d4edd34` | 0 | 0 | 287 | 2026-12-14 | #66:MERGED |
| A | `wr-97-booking-hold-expiry` | `eb280a754ad1554e4d84bd5dbb67c2b14356122c` | 0 | 0 | 281 | 2026-12-14 | #67:MERGED |
| B | `feat/wr-89-service-catalog` | `0611bf5305b45f65329829f86d7be83de9436bf6` | 1 | 0 | 292 | 2026-12-13 | #60:MERGED |
| B | `fix/wr-83-claim-requires-verified-driver` | `37cf11878dc9d4555b9e771db499db71840f30b0` | 1 | 0 | 349 | 2026-12-08 | #38:MERGED |
| C | `design/move-marketplace` | `faf5c49118945ee896aaa59dd703a2ad1f24c208` | 3 | 3 | 365 | 2026-12-07 | #23:MERGED |
| C | `docs/p13-plan-consistency` | `a8e0078c9dd9d176347c4c1e733cae0618d6ede2` | 2 | 2 | 349 | 2026-12-08 | #37:MERGED |
| C | `feat/identity-linked` | `fccffacc079027645d28f760c6287709bf3d5aef` | 3 | 3 | 386 | 2026-12-05 | #9:MERGED |
| C | `feat/p1-7-identity-link-roundtrip` | `98516496ab8697de2a30b7bf2f17e02c62d4d195` | 6 | 5 | 378 | 2026-12-06 | #16:MERGED |
| C | `feat/wr-89-gateway-api` | `85111e7ce0640aed536888cb6f9899eb800c543f` | 5 | 5 | 291 | 2026-12-13 | #61:MERGED |
| C | `feat/wr-90-ratings-lifecycle` | `2a07a3af7daef9c17a164052f7704e217a5f0566` | 9 | 9 | 293 | 2026-12-13 | #59:MERGED |
| C | `feat/wr-92-telegram-login` | `c110ac18b519bc3e92ef70f4ae2c956113d8acde` | 4 | 4 | 294 | 2026-12-12 | #58:MERGED |
| C | `fix/movepro-owner-decisions-docs` | `05cc90f9885a9c9df52b75bb4c706657a242e43f` | 4 | 3 | 38 | 2026-12-21 | #97:MERGED |
| C | `fix/service-catalog-db-test-clock` | `03160a1334630173ec437dada830c03678f1be16` | 3 | 3 | 39 | 2026-12-21 | #98:MERGED |
| D | `dependabot/github_actions/actions/download-artifact-8.0.2` | `8c3e0e91a31425fd8eb6eb0d2b80ca65cfd38536` | 1 | 1 | 363 | 2026-12-07 | #31:CLOSED |
| D | `dependabot/npm_and_yarn/apps/miniapp/preact-11.2.0` | `d3b0e25bebc2f1ce4be103d96019d1e6be38f1ce` | 2 | 2 | 386 | 2026-12-05 | #5:CLOSED |
| D | `dependabot/npm_and_yarn/apps/miniapp/preact-render-to-string-6.8.3` | `58605b334387751b25f4acec1c4e9273c2753117` | 2 | 2 | 386 | 2026-12-05 | #6:CLOSED |
| D | `dependabot/npm_and_yarn/preact-11.2.0` | `d2de7b78c045a2b39b10ed85766544e914a43a6c` | 2 | 2 | 386 | 2026-12-05 | #7:CLOSED |
| D | `dependabot/npm_and_yarn/preact-render-to-string-6.8.3` | `296444a49c392884641cc20f2251d17c873ed1de` | 2 | 2 | 378 | 2026-12-06 | #3:CLOSED |
| D | `docs/backup-dr-evidence-review-20261206` | `897ac3e28fe5a7dd6e9cec36d8d23b87d814d270` | 1 | 1 | 378 | 2026-12-06 | #14:CLOSED |
| D | `docs/d2-identity-link-evidence` | `e601122863a3723a98082f5d310582f7fc499539` | 11 | 8 | 377 | 2026-12-06 | #19:CLOSED |
| D | `docs/payment-providers-guide` | `dc03f523fc7ebaa414321c73b423821f9e29de9c` | 1 | 1 | 315 | 2026-12-11 | #50:CLOSED |
| D | `feat/core-live-interop` | `02dee07adc1fb48182868bced0e2c24fc079feb7` | 2 | 2 | 386 | 2026-12-05 | #8:CLOSED |
| D | `gate/dependency-policy` | `66f8a4ddd96007948747fb89fb3bbebcb26336ea` | 1 | 1 | 378 | 2026-12-06 | #17:CLOSED |
| E | `ci/gate-pins` | `7b2de166f1a6b041638db69d244080af9bcb91b3` | 1 | 1 | 364 | 2026-12-07 | - |

## ما لا يُدَّعى

- لا يُدَّعى أنّ فرعًا من الفئةِ C أو D أو E عديمُ القيمة؛ الجردُ آليٌّ ولا يقرأُ محتوى الـcommits.
- لم يُنشَأْ أيُّ وسمِ `archive/*` ولم يُحذَفْ أيُّ فرع. الوسمُ والحذفُ تغييرٌ في مراجعِ المستودعِ يأتي في طلبٍ مستقلٍّ بعدَ مراجعةِ هذا الجرد.
- الشقُّ الثاني من WR-94 («صدقُ الوثائقِ مقابلَ الشيفرة») لم يبدأ.

