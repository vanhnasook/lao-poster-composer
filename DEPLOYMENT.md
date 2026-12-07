# [DevOps] Cloudflare Pages Deploy Runbook

## ກ່ອນເປີດໃຊ້

1. PM ຢືນຢັນ GitHub repo, production domain/DNS owner ແລະ Cloudflare account/Pages project. ກຳນົດ `main` ເປັນ GitHub release branch ແລະ Cloudflare Pages production branch. ສ້າງ Pages ແບບ Direct Upload.
2. ໃນ GitHub ສ້າງ environments `preview` ແລະ `production`, ອະນຸຍາດ deployment ຈາກ protected `main`. ຕັ້ງ required reviewers ແລະປິດ self-approval ສຳລັບ `production`. ກວດວ່າ GitHub plan/repo ຮອງຮັບ reviewer gate ກ່ອນເປີດ `CF_PAGES_PRODUCTION_ENABLED`. ຕັ້ງ CI ເປັນ required check ຂອງ `main`.
3. ຕັ້ງຄ່າໃນແຕ່ລະ GitHub environment. ຈຳກັດ API token ໃຫ້ມີສິດ Cloudflare Pages Edit ສຳລັບ account ທີ່ໃຊ້. ໃຊ້ token ແຍກຕາມ environment ເພື່ອ rotate ໄດ້ແຍກກັນ.

| ຄ່າ | ປະເພດ | ບ່ອນຕັ້ງ |
|---|---|---|
| `CLOUDFLARE_API_TOKEN` | Secret | `preview`, `production` |
| `CLOUDFLARE_ACCOUNT_ID` | Secret | `preview`, `production` |
| `CF_PAGES_PROJECT_NAME` | Variable | `preview`, `production` |
| `CF_PAGES_PRODUCTION_ENABLED` | Variable ຄ່າ `true` ຫຼັງ reviewer gate ພ້ອມ | `production` |

ຖ້າຍັງບໍ່ມີ Pages project, ຫຼັງອະນຸມັດການສ້າງ project ໃຫ້ຕັ້ງ 3 ຄ່າ Cloudflare ຂ້າງເທິງໃນ shell environment ຈາກ secret store ແລ້ວສ້າງ Direct Upload project ດ້ວຍ Wrangler. ຄຳສັ່ງນີ້ສ້າງ project ເປົ່າ.

```bash
npx --yes wrangler@4.171.0 pages project create "$CF_PAGES_PROJECT_NAME" --production-branch=main
```

## Preview → Production

1. ລໍ CI push ຂອງ commit ໃນ `main` ໃຫ້ຜ່ານ. CI ກວດ lint, typecheck, Vitest, Vite build, npm audit ແລະ Playwright ເທິງ `dist` ທີ່ຈະເກັບ. Artifact ມີ `dist/` ແລະ `bundle-bytes.json`, ເກັບ 30 ມື້.
2. ຫຼັງໄດ້ສິດເປີດ Preview, ໄປ GitHub Actions → Deploy Cloudflare Pages → Run workflow ທີ່ `main`. ເລືອກ `preview` ແລະໃສ່ CI run ID ຂອງ commit ດຽວກັນ. Workflow ກວດ run ແລ້ວສົ່ງ artifact ໄປ Pages branch `phase5-preview`. ໃຊ້ URL ສະເພາະຂອງ deployment ນັ້ນສຳລັບ M1–M8 ແລະໃຊ້ຮູບ fixture.
3. ບັນທຶກ commit SHA, CI run ID, Preview URL ແລະຜົນ M1–M8. ຫຼັງຜູ້ໃຊ້ອະນຸມັດ Production, dispatch ທີ່ `main` ໂດຍເລືອກ `production` ແລະໃສ່ CI run ID ເດີມ. ຖ້າ `main` ປ່ຽນ commit ແລ້ວ, ໃຫ້ກວດ CI ແລະ Preview ຂອງ commit ໃໝ່ກ່ອນຂໍອະນຸມັດ. ໃຫ້ reviewer ທຽບ SHA/CI run ID ກັບຜົນ Preview ກ່ອນ approve job.
4. ຜູກ custom domain ໃນ Pages ກ່ອນຕັ້ງ DNS ຕາມຄ່າທີ່ Cloudflare ລະບຸ. ກວດ TLS ແລະ HTTP → HTTPS ຢູ່ canonical domain. ກວດ M8 ແລະ PNG/JPG 2× ຫຼັງ release. ເຝົ້າ availability, asset 404/5xx ແລະ export failures ໃນ 15 ນາທີທຳອິດ ແລະກວດຊ້ຳໃນ 24 ຊົ່ວໂມງ.

## Manual verification M1–M8

| ID | ຜ່ານເມື່ອ |
|---|---|
| M1 | iPhone Safari ຈິງ: ລອງ JPEG/PNG/HEIC ທີ່ອຸປະກອນເລືອກໄດ້, ຮູບຍັງຢູ່ຫຼັງ reload, PNG/JPG ຮອບ 1–3 ຄືກັນ, share ແລ້ວບັນທຶກຮູບໄດ້, ສະຫຼະ/ວັນນະຍຸດຖືກຕ້ອງ. |
| M2 | Android Chrome ແລະ WebView: first export ຮູບຊັດ, ຟອນລາວຖືກຕ້ອງ, share ຫຼື download ໄດ້. |
| M3 | Facebook In-App Browser ໃນ iOS/Android: ເປີດໜ້າ long-press ແລະບັນທຶກເຂົ້າ Photos ໄດ້. |
| M4 | Facebook In-App Browser: ກວດວ່າບັນທຶກ backup `.laoposter.json` ໄດ້ ແລະບັນທຶກຜົນ NEW-5 ໃຫ້ PM/QA ຕັດສິນກ່ອນ release. |
| M5 | ມືຖື RAM ຕ່ຳ: upload 12–20 MP ແລະ export ສຳເລັດ. |
| M6 | ຜູ້ອ່ານລາວກວດການຕັດຄຳ/ວັນນະຍຸດໃນ 3 Facebook presets. PNG/JPG 2× ໄດ້ 2160×2160, 2160×2700, 2400×1260. |
| M7 | Desktop Chrome/Edge/Safari ຈິງ: ດາວໂຫຼດໄຟລ໌ ແລະ share sheet ບໍ່ເປີດ. |
| M8 | HTTPS Preview: CSP ກົງກັບ `public/_headers`, ມີ nosniff, Referrer-Policy ແລະ Permissions-Policy. ກວດ `/`, `/sw.js`, `/registerSW.js`, `/manifest.webmanifest` ໄດ້ `no-cache` ແລະ hashed assets ໄດ້ `immutable`. ກວດ CSP console 0 violations ລະຫວ່າງ open/upload/export, Web Share ຍັງໃຊ້ໄດ້, Service Worker ອັບເດດ ແລະ warm-offline reload ໃຊ້ໄດ້. |

ໃຊ້ Network tab ກວດ response headers. Cloudflare Pages ອາດ redirect `/index.html` ໄປ `/`. ໃຫ້ກວດ HTML response ທີ່ URL ສຸດທ້າຍ.

## Rollback

1. ຖ້າຢືນຢັນວ່າໜ້າບໍ່ໂຫຼດ, PNG/JPG ວ່າງ, ຫຼືຟອນລາວເພ, ໄປ Cloudflare Pages project → Deployments, ເລືອກ previous healthy **Production** deployment ແລ້ວ Rollback. ບັນທຶກ deployment ID ແລະ SHA. ຖ້າເປັນ Production ຮອບທຳອິດ ໃຫ້ແກ້ແລະສ້າງ artifact ໃໝ່ຜ່ານ gate.
2. ກວດ canonical domain ໃນ browser profile ໃໝ່ ແລະ profile ທີ່ມີ Service Worker ຂອງ release ທີ່ລົ້ມ. ກວດ M8, draft reload ແລະ PNG/JPG. ຖ້າ CDN ຄ້າງ, purge ສະເພາະ URL ຄົງທີ່ທີ່ຄ້າງ. ຖ້າ Service Worker ຍັງຄ້າງ ໃຫ້ໃຊ້ recovery build ຜ່ານ gate ເດີມເພື່ອຮັກສາ IndexedDB drafts. ແຈ້ງ PM/QA ພ້ອມຜົນ smoke.

[Cloudflare Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) · [Headers](https://developers.cloudflare.com/pages/configuration/headers/) · [Rollback](https://developers.cloudflare.com/pages/configuration/rollbacks/)
