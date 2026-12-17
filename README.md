# Voxline — Powered by MC BEN

A lightweight, client-side text to speech web app powered by **MC BEN**, built with plain HTML, CSS, and JavaScript. Paste any length of text, upload `.txt` or `.md` files, customize voice and pacing controls, and listen aloud locally in your browser via the Web Speech API.

## Features

- **No word or character limit:** Splits long documents cleanly along sentence and clause boundaries so browsers read thousands of words reliably without cutting off mid-utterance.
- **Voice & pacing customization:** Filter installed system voices by language, adjust speaking speed (`0.5x` to `2.0x` + presets), pitch, volume, inter-segment pause gaps (`0ms` to `800ms`), and segment length (`160`, `220`, `280` chars).
- **File & Markdown support:** Paste directly from clipboard, load `.txt` or `.md` files, and toggle Markdown formatting cleanup before reading.
- **Playback navigation:** Play, Resume, Pause, Stop, Previous/Next segment controls, clickable progress bar, live active-segment display, and keyboard shortcuts (`Space`, `Esc`, `ArrowLeft`, `ArrowRight`).
- **Private & offline ready:** All processing, draft autosave, and settings persistence run locally inside your browser (`localStorage`). See [PRIVACY.md](./PRIVACY.md) or `privacy.html` for full details.

## Local Usage & Testing

Open `index.html` directly in Safari, Chrome, or Edge, or serve the folder locally:

```bash
python3 -m http.server 8000
```

Run the unit tests with Node.js:

```bash
npm test
```

## Publishing to GitHub Pages

1. Create a new empty repository on GitHub (for example, `voxline-tts`).
2. Push this directory to your repository:

```bash
git config user.name "Your Name"
git config user.email "you@example.com"
git commit -m "Initial commit: Voxline powered by MC BEN"
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

3. On GitHub, open **Settings -> Pages**, choose **Deploy from a branch**, select **`main`** and **`/ (root)`**, and click **Save**. (`.nojekyll` is already included for instant static hosting.)
