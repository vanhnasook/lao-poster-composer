# Lao Poster & Ad Composer

ແອັບແຕ່ງໂປສເຕີ Facebook ພາສາລາວ. ຂະໜາດ export PNG ແລະ JPG ເປັນສອງເທົ່າຂອງຂະໜາດ preset.

| Facebook preset | ຂະໜາດໃນ editor | ຂະໜາດຮູບ export |
| --- | --- | --- |
| Square 1:1 | 1080 × 1080 px | 2160 × 2160 px |
| Portrait 4:5 | 1080 × 1350 px | 2160 × 2700 px |
| Landscape 16:9 | 1200 × 630 px | 2400 × 1260 px |

## ຕິດຕັ້ງແລະເປີດ development server

ໃຊ້ Node.js 26. ຮັນຄຳສັ່ງຈາກໂຟນເດີ `lao-poster-composer`. ໃຊ້ `npm ci` ຕອນຕິດຕັ້ງໃໝ່ ຫຼື ຫຼັງປິດ local server ທີ່ໃຊ້ `node_modules` ຂອງໂຄງການນີ້.

```powershell
npm ci
npm run dev -- --host 127.0.0.1 --port 5187 --strictPort
```

## ເບິ່ງ production preview ແລະກວດ offline

```powershell
npm run build:preview
npm run preview:local
```

ເປີດ [production preview](http://127.0.0.1:4187/) ຂະນະ online. ຫຼັງຈາກ service worker ພ້ອມ ໃຫ້ເລືອກ Offline ໃນ browser DevTools ແລ້ວ reload. ໜ້າ editor ແລະຟອນລາວ WOFF2 ຈະໂຫຼດຈາກ cache. ໃຊ້ `Ctrl+C` ໃນ terminal ທີ່ຮັນ preview ເພື່ອປິດ server.

ຖ້າເປີດ preview ຄ້າງໄວ້ຕອນ build ໃໝ່, ປິດທຸກ tab ຂອງ preview ນັ້ນແລ້ວເປີດຄືນເພື່ອໃຫ້ service worker ຮັບ build ໃໝ່. Preview ແລະ E2E ມີ build directory ແຍກກັນຢູ່ `node_modules/.cache/lao-poster-composer/`.

## ກວດ build ແລະທົດສອບ

```powershell
npm run typecheck
npm run lint
npm test
npm audit --omit=dev --audit-level=high
npx playwright install chromium firefox webkit
npm run test:e2e
npm run build
```

- `npm run test:watch` ໃຊ້ Vitest ຮັນ unit tests ຊ້ຳຕອນແກ້ໄຟລ໌.
- `npm run test:e2e -- --project=chromium-desktop` ກວດສະເພາະ desktop Chromium. ຊຸດເຕັມກວດ PNG/JPG, ການແກ້ຂໍ້ຄວາມ, offline ແລະ mobile emulation. Playwright ເອີ້ນ `npm run build:e2e` ແລະ `npm run preview:e2e` ເພື່ອເປີດ port `4197` ຊົ່ວຄາວ.
- `npm run build` ສ້າງ production build ໃນ `dist/`. `npm run preview` ເປີດ build ນັ້ນດ້ວຍ Vite preview.

ການກວດ Safari, Android Chrome ແລະ Facebook In-App Browser ເທິງມືຖືຈິງໃຫ້ອ້າງອີງຈາກ checklist ໃນ Phase 4 QA plan.
