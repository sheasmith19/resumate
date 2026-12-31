# Resumate

Build a résumé from a reusable library of entries and bullets. Keep separate versions for different jobs, preview the page as you edit, and export a PDF or drag it into an upload field.

## [Download Resumate for Mac or Windows](https://github.com/sheasmith19/resumate/releases/latest)

Choose an installer under **Assets**. The source code downloads are for developers.

- **Mac with Apple silicon** — choose the DMG ending in `mac-arm64.dmg`.
- **Mac with Intel** — choose the DMG ending in `mac-x64.dmg`.
- **Windows 64-bit** — choose the EXE ending in `win-x64.exe`.

On Mac, open the disk image and drag Resumate into Applications. On Windows, run the installer. These builds do not have Apple notarization or a verified Windows publisher signature. Your operating system may warn or block installation. Check the source and published SHA-256 checksums before using a download.

## Get started

Choose **Import** for a text PDF, DOCX or Resumate library backup. Check the extracted outline before saving. To start from scratch, expand Contact and add your details. Use **Add section** for other content. The résumé name menu lets you duplicate versions and back up your library. Back up before changing machines or installing an update.

Your library is saved locally in your OS user profile. **File → Show library folder** opens its location. Suggestions you write in the Suggestions window stay on your computer in improvements.rtf. Nothing is automatically posted to GitHub. Drag PDF creates a copy in your temporary files for the destination application. Uploaded files are subject to the destination's own terms.

## Multiple pages

Click the page count above the preview and choose **Multi-page** to keep 12 pt body text. Check any sections you want to start on a new page, then save. Longer sections continue automatically. Each résumé remembers its own settings. **Fit to one page when possible** reduces the type size before adding pages. Both modes export every page.

## Optional AI Check

1. Open **AI Check** and click **Connect ChatGPT**.
2. Complete sign-in in the browser and return to the app. No API key, separate CLI installation or terminal is required.
3. Choose how much to change, add optional guidance and click **Run check**.

The app uses the bundled OpenAI Codex CLI and an app-specific sign-in. Account access and limits depend on your ChatGPT plan. Only run a check if you want to send the selected résumé text and guidance to OpenAI. The contact section is excluded. Avoid putting sensitive information in other fields. Check every suggestion for accuracy. Close the pane and resume later or start a new check. To disconnect, use **AI Check → New check → Disconnect** (or Disconnect on the setup screen). Keep the library folder private. Share only exported PDFs or intentional backups, never the entire folder.

## Build locally

With Node.js 24 on macOS or Windows, run `npm ci --ignore-scripts`, then `node node_modules/electron/install.js` and `npm start`. Run `npm run dist` for the installer. GitHub Actions builds both Mac architectures and Windows for version tags.

Third-party notices are included in NOTICE.txt and in the packaged application.
