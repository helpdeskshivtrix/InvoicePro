# ShivTrix GST Billing (static, offline-capable)
**Run:** open index.html. For offline/installable mode serve over http(s) (GitHub Pages does this).
**GitHub Pages:** new repo > upload all files > Settings > Pages > Deploy from branch `main` / root > open the https URL once online (caches the app and PDF libraries) > works offline afterwards.
**First use:** complete the setup wizard. Sample data: Backup > restore needs a full backup, so paste sample-data.json customers/products by hand or merge them into a backup file's `customers`/`products` arrays.
**Data:** stored in this browser only (localStorage). Download a backup regularly.
**Reports** are preparation/management figures, not filed GST returns. Have your accountant verify formats.
## GST test cases (company in West Bengal)
1. 10 x Rs400, 18%, same state: taxable 4,000.00; CGST 360.00; SGST 360.00; total 4,720.00.
2. Same 18% item to Haryana: IGST 720.00; total 4,720.00.
3. Rs1,000 @5% + Rs2,000 @18% with 10% discount, same state: taxable 2,800.00; CGST 187.00; SGST 187.00; total 3,174.00.
4. Same as 3 interstate: IGST 374.00; total 3,174.00.
5. Rs100.40 @18% x1: GST 18.07 (CGST 9.04 / SGST 9.03), raw 118.47, round off -0.47, total 118.00.

## Files
index.html, css/style.css, js/ (storage, gst-calculator, setup, customers, products, invoice, pdf-generator, reports, backup, app), assets/logo.png (placeholder), manifest.json, service-worker.js. Scripts load in that order; app.js starts the app.

## India compliance (offline helpers)
The app cannot talk to the GST portals. It checks GSTIN checksums, flags e-way bill (inter-state goods over Rs 50,000; intra-state limits vary by state), e-invoice (turnover setting) and HSN-digit rules, and exports e-way bill Part A bulk JSON and IRP e-invoice JSON from the Sales Register (EWB / e-Inv buttons). Upload on the portal, then paste IRN, Ack no. and e-way bill no. into the invoice (Edit) so they print on the PDF. Portal schemas change (GSTN advisory effective 1 Aug 2026): validate on the portal's offline tool first. Rules summarised from public guides, not legal advice.

## Builds and deployment (GitHub Actions, in .github/workflows)
| File | Output | Trigger |
|---|---|---|
| deploy-web.yml | Website on GitHub Pages (also installable/offline) | push to `main` (enable Pages > Source: GitHub Actions) |
| build-windows.yml | Windows installer + portable .exe (Electron) | tag `v*` or manual run |
| build-android.yml | Debug .apk; signed release .apk if secrets set | tag `v*` or manual run |
| build-ios.yml | Simulator .app; signed .ipa if secrets set | tag `v*` or manual run |
Release: `git tag v1.0.0 && git push --tags`. Downloads appear under the run's Artifacts (exe/apk also on the Release page).
Android secrets: ANDROID_KEYSTORE_BASE64, ANDROID_KEY_ALIAS, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_PASSWORD.
iOS secrets (paid Apple Developer account): IOS_CERT_P12_BASE64, IOS_CERT_PASSWORD, IOS_PROFILE_BASE64, IOS_PROFILE_NAME, IOS_TEAM_ID.
Local: `npm install`, `npm run electron` (desktop test), `npm run dist:win`.
Known gap: PDF Download/Print use browser features; in the Android/iOS apps they need Capacitor Filesystem/Share plugins before they work.
