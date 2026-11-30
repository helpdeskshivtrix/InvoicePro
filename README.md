# InvoicePro ShivTrix (static, offline-capable)
**Run:** open index.html. For offline/installable mode serve over http(s) (GitHub Pages does this).
**GitHub Pages:** new repo > upload all files > Settings > Pages > Deploy from branch `main` / root > open the https URL once online (caches the app and PDF libraries) > works offline afterwards.
**First use:** enter your business name and state once. Other profile details are optional and can be completed later in Settings. Company profile, customers, products and invoices are reused from this browser automatically. Sample data: Backup > restore needs a full backup, so paste sample-data.json customers/products by hand or merge them into a backup file's `customers`/`products` arrays.
**Data:** stored in this browser only (localStorage). Download a backup regularly.
**Reports** are preparation/management figures, not filed GST returns. Have your accountant verify formats.
## GST test cases (company in West Bengal)
1. 10 x Rs400, 18%, same state: taxable 4,000.00; CGST 360.00; SGST 360.00; total 4,720.00.
2. Same 18% item to Haryana: IGST 720.00; total 4,720.00.
3. Rs1,000 @5% + Rs2,000 @18% with 10% discount, same state: taxable 2,800.00; CGST 187.00; SGST 187.00; total 3,174.00.
4. Same as 3 interstate: IGST 374.00; total 3,174.00.
5. Rs100.40 @18% x1: GST 18.07 (CGST 9.04 / SGST 9.03), raw 118.47, round off -0.47, total 118.00.

## InvoicePro ShivTrix update
- Rebranded app title, install metadata, Capacitor and Electron package names.
- Added the supplied InvoicePro ShivTrix logo to the app.
- Refreshed the responsive workspace, navigation, dashboard, cards and forms.
- Company setup is now a one-time profile: only the business name is required to start; address, mobile, GSTIN and banking fields can be added later in Settings. Existing browser data is retained under the same storage key.
- Improved database defaults and added a visible error notice if a runtime script fails.

## UPI QR and payment tracking (v1.2.0)
- Set the merchant UPI ID once during first-time company setup or later in Settings.
- Each invoice generates a UPI payment QR for the exact final invoice amount, INR currency, merchant UPI ID and invoice number/reference. The QR is included in the invoice PDF when the QR library is available.
- The QR opens a UPI payment intent in a compatible UPI app. It does not verify payment or collect money automatically; confirm the credit in your bank/UPI app before marking an invoice paid.
- Sales Register supports Record payment, Mark paid (records the remaining balance as received) and Mark unpaid (clears recorded payment entries after confirmation; an audit note remains in the invoice log).
- QR code library is bundled locally by `scripts/prepare.js` for offline web/desktop builds.

## Combined web + Windows release
- `.github/workflows/deploy-web.yml` deploys the PWA/web version to GitHub Pages on pushes to `main`. Enable repository Settings > Pages > Source: GitHub Actions.
- `.github/workflows/release-all.yml` builds the web app and Windows installer/portable EXE, then packages both into `InvoicePro-ShivTrix-Web-and-Windows.zip`. Run it manually from Actions or push a version tag such as `v1.2.0`.
- On a version tag, the combined ZIP is attached to the GitHub Release. The web app is in `web/`; Windows `.exe` files are in `windows/`.
- GitHub Pages hosts the web app only; Windows executables are downloaded and installed/run on Windows. The Windows build is unsigned unless you configure code signing, so SmartScreen may show a warning.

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
