# BUILD.md: NHP SecureLocker

How to rebuild this Google Apps Script app. Follows the fleet's build-doc standard (canon skill `build-standards`). Functions, file format and user steps are in [README.md](README.md); rollout options are in [DEPLOYMENT.md](DEPLOYMENT.md) (both Japanese).

- **This repo is public.** Account names, Drive and Sheet IDs, the script ID, the web app URL and the runbook stay out of this file. They belong in the owner's private record. Whether that record is complete was not checked.
- Security findings are not listed here. Report one to the owner privately, not in a public issue.
- No secret values, no personal data. Writing a step here does not authorise running it.

## 1. Overview

last verified: 2026-12-16 (code)

Encrypts mail attachments, stores them on a shared drive, prepares a draft mail, and lets approved recipients get the files through a web page.

| | |
|---|---|
| Run by | NHP |
| Runtime | Google Apps Script (V8), with time triggers and a web app |
| Live URL and stage | Kept privately. Not checked for this record |

## 2. Topology

last verified: 2026-12-16 (code)

One Apps Script project. All `.gs` files share one global scope.

| Part | Files |
|---|---|
| Settings and first setup | `Config.gs`, `bootstrap.gs`, `appsscript.json` |
| Mail, drafts, passwords | `MailProcessor.gs`, `DraftGenerator.gs`, `PasswordNotifier.gs` |
| Encryption | `Crypto.gs`, `cryptojs_min.gs` (CryptoJS, MIT) |
| Web app | `WebApp.gs`, `DownloadPage.html` |
| Recipient's offline tool | `DecryptUI.html` |
| Log, expiry, triggers, diagnosis | `Logger.gs`, `LifecycleManager.gs`, `Triggers.gs`, `SystemControl.gs` |
| Older or test files, not in the deploy list of `DEPLOYMENT.md` | `Code.js`, `TestHarness.gs`, `decrypt.html`, `index.html` |

Do not copy `Code.js` into the project: it defines `SYS` again, as does `Config.gs`, and the file loaded last wins.

## 3. Hosting & platform

last verified: 2026-12-16 (`appsscript.json`)

- Google Apps Script. Manifest: `appsscript.json` (time zone, OAuth scopes, web app access and execution identity). Advanced services: Drive v2, Gmail v1.
- No Cloudflare resource is used.
- Script ID and owning account: private record.

## 4. Data stores

last verified: 2026-12-16 (code)

| Store | Content |
|---|---|
| Shared drive folders `Encrypted`, `Logs`, `TempDownloads` | Encrypted files and temporary downloads |
| Log spreadsheet, created by `initLogSpreadsheet()` | One row per message. Personal and confidential data: restrict who can open it |
| Script Properties | Settings, secrets and short-lived download passwords |

IDs: private record.

## 5. DNS & network

N/A: no zone, Access app or tunnel. Google serves the web app.

## 6. Auth

last verified: 2026-12-16 (code)

- The web app sends a one-time password, valid for 10 minutes, to an address on the message's approved list.
- Who can open the web app, and as whom it runs, is set by `webapp` in `appsscript.json`.
- There are no cookies and no signing-key rotation.

## 7. Secrets & environment

last verified: 2026-12-16 (every name found in the code)

All are Script Properties (Project Settings in the editor).

| Var name | Purpose | Consumed by | How to obtain / rotate |
|---|---|---|---|
| `SECRET_HMAC` (secret) | Key used when random bytes are made | `Crypto.gs` | Created by `bootstrapSecureLocker()` |
| `SHARED_DRIVE_ID` | Where files are stored | `Config.gs`, `bootstrap.gs`, `WebApp.gs` | Set by hand before bootstrap |
| `FOLDER_ENCRYPTED_ID`, `FOLDER_LOGS_ID` | Storage folders | `Config.gs` | Created by `bootstrapSecureLocker()` |
| `FOLDER_TEMP_DOWNLOAD_ID` | Temporary downloads | `WebApp.gs` | Created on first use |
| `LOG_SPREADSHEET_ID` | Log sheet | `Logger.gs` and others | Created by `initLogSpreadsheet()` |
| `WEBAPP_URL` | Link put in mails | `MailProcessor.gs` | Set by hand after each new deployment URL |

Keys starting with `pwd_` and `temp_file_` are written while the app runs. The address it watches is the constant `TRIGGER_EMAIL` in `Config.gs`. `Code.js` reads more names (`SHEET_ID`, `OTP_*`, `KDF_*`, ...); it is not part of the deployed set.

## 8. Payments

N/A: none.

## 9. Third-party APIs & services

last verified: 2026-12-16 (code)

| Service | Purpose | Credential |
|---|---|---|
| Gmail, Drive, Sheets | All processing | OAuth consent of the executing account |
| cdnjs (CryptoJS 4.1.1) | Loaded by `DecryptUI.html` when opened | none |

Daily limits: Google's Apps Script quotas, see `DEPLOYMENT.md`.

## 10. Build & deploy pipeline

last verified: 2026-12-16 for the check. Deployment itself: not run for this record

- No build step. Files are copied into the Apps Script editor by hand. The list is in `DEPLOYMENT.md`; it leaves out `WebApp.gs`, which the web app needs.
- **Merging to `main` deploys nothing:** the repo has no clasp config and no deploy workflow.
- Check, run in `.github/workflows/ci.yml` on every pull request and on `main`:

```bash
node .github/scripts/check-sources.mjs --known=index.html
```

- Release: copy the files, then Deploy, Manage deployments, New version. Rollback: choose an earlier version there. The log sheet and stored files do not roll back.
- Environments: only one is defined.

## 11. Local dev quick start

last verified: 2026-12-16 (the check above). Runs in Apps Script: not tried

Nothing runs locally except the check. For a trial, make a separate Apps Script project with its own shared drive and mailbox, and follow README, "セットアップ手順". Never test in the live project.

## 12. Operational runbook

last verified: never

Kept privately. The built-in helpers are `statusSecureLocker()`, `fullDiagnostics()`, `stopSecureLocker()` and `listAllTriggers()`. Their output can contain addresses and IDs: do not paste it into a public issue.

## 13. Reconstruction checklist

last verified: never (not rehearsed)

Secrets are issued again, not recovered.

1. Get the executing account, shared drive and watched mailbox from the private record, or create new ones.
2. Create the Apps Script project. Copy the files listed in `DEPLOYMENT.md`, plus `WebApp.gs`, which that list leaves out. Leave out the older files in section 2. With a new mailbox, set `TRIGGER_EMAIL` in `Config.gs` to its address in the project, and do not commit that address here.
3. Replace `appsscript.json` and turn on the two advanced services.
4. Set `SHARED_DRIVE_ID`, then run `bootstrapSecureLocker()` and `initLogSpreadsheet()`.
5. Deploy as a web app. Set `WEBAPP_URL`.
6. Run `setupAllTriggers()` and `validateConfig()`.
7. Send a test file that holds no real data, from sending to download.
8. To keep older files readable, point `LOG_SPREADSHEET_ID` at the old log sheet. This repo configures no backup of that sheet.
9. Update the private record.

## Obfuscation baseline

last verified: 2026-12-16 (source files)

Exposure: pages opened by recipients outside the company, so the **public SaaS** tier. Apps Script serves the HTML files as they are.

| Rule | State |
|---|---|
| A: no secrets in the client | Met: no key or ID in the HTML files |
| A: gating on the server | Address, password and expiry checks run in `WebApp.gs` |
| B: minified | **Gap.** The HTML ships readable, with comments |
| B: no source maps | Met: none exist |
| B: no `console.*` | **Gap.** One `console.error` in `DecryptUI.html` (and one in the unused `index.html`) |

Honest limit: client code can always be read, and this source is public anyway. Minifying hides nothing as long as the repo is public.

Proposal, if the repo becomes private: a small script that writes minified copies of `DownloadPage.html` and `DecryptUI.html` to a gitignored `dist/` (html-minifier-terser with comments removed and `drop_console`, `<? ?>` blocks left alone), and copy from `dist/` at release. The `.gs` files never reach the browser and stay readable. Not done here, because it changes how the tool is released.

## Known gaps

1. `index.html` is a fragment: its opening tags are missing. It is unused. CI reports it as known instead of failing. Delete it, or repair it and remove the flag.
2. The four older files in section 2 are still in the repo.
3. The file list in `DEPLOYMENT.md` leaves out `WebApp.gs`.

## 14. Last verified

Overall: **2026-12-16**, against commit `40ac638`. Source files only.

| Section | Date | Not checked |
|---|---|---|
| 1 to 4, 6, 7, 9 | 2026-12-16 | The live Apps Script project, its version and settings |
| 5, 8 | 2026-12-16 | |
| 10, 11 | 2026-12-16 | Deployment and rollback |
| 12, 13 | never | Everything |
| Obfuscation baseline | 2026-12-16 | The pages as Google serves them |
