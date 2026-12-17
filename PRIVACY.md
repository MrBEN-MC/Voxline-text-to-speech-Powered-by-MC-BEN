# Privacy Policy — Voxline (Powered by MC BEN)

**Effective Date:** December 17, 2026

Voxline is a static, client-side text-to-speech web application powered by **MC BEN**.

## 1. Local Text Processing
All text pasted into the editor and any `.txt` or `.md` files opened via **Load file** are processed strictly inside your local browser memory. Voxline operates without a backend server and does not collect, transmit, or log user text.

## 2. Local Storage
Voxline uses browser `localStorage` solely on your device to preserve:
- Your active text draft (`voxline_tts_draft_v1`)
- Your customized voice preferences (`voxline_tts_settings_v1`: voice URI, language filter, speed, pitch, volume, segment pause, segment length, and Markdown cleanup toggle)

You can remove stored data anytime by clicking **Clear** in the editor or clearing site data in your browser settings.

## 3. Clipboard Access
Clipboard reading occurs only when you explicitly click **Paste text** and approve your browser's clipboard permission prompt.

## 4. Speech Synthesis Voices
Speech output relies on your browser's **Web Speech API** (`window.speechSynthesis`). Local system voices synthesize audio directly on your device. If you manually choose a cloud/network voice provided by your browser vendor, that request is handled by the browser vendor under its own privacy terms.

## 5. Analytics & Cookies
Voxline sets no tracking cookies and includes no third-party analytics or advertising scripts. Static font stylesheets (`Geist` and `Geist Mono`) are fetched from Google Fonts on page load.
