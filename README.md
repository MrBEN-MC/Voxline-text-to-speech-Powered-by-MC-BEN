# Voxline — Powered by MC BEN

**Voxline** is a fast, private, client-side text-to-speech reader powered by **MC BEN**. Paste short notes, long articles, technical reports, or complete books directly into your browser and listen aloud using your device's built-in voices — with **no word or character limits**, live synchronized subtitles, and **zero server uploads**.

---

## Why Voxline?

Many browser speech tools cut off after a few hundred characters. Voxline automatically divides text of any length along natural sentence and clause boundaries so long documents play smoothly from start to finish without dropping a word.

### Key Features

- **Unlimited Text Length:** Read a quick paragraph or a 25,000+ word document without character caps or paywalls.
- **Live Text Telemetry:** Instant, compact counters display **Words**, **Characters**, **Segments**, and speed-adjusted **Estimated time** as you edit or adjust playback speed.
- **Playback & Live Subtitles:** Play, pause, resume, stop, jump anywhere along the clickable progress bar, or click the **Previous** and **Upcoming** subtitle cards next to the active **Now speaking** view.
- **Voice & Pacing Customization:** Automatically selects a natural US English (`en-US`) voice by default when available, with a **Language filter** and selector for all voices installed on your device. Adjust:
  - **Speaking speed** (`0.50x` – `2.00x`, plus quick presets: `0.8x`, `1.0x`, `1.25x`, `1.5x`, `1.75x`)
  - **Voice pitch** (`0.50` – `2.00`)
  - **Volume** (`0%` – `100%`)
  - **Pause between segments** (`0ms` – `800ms`)
  - **Segment length** (`160`, `220`, or `280` characters)
- **Accidental-Touch Safe Sliders:** Dedicated thumb handles ensure adjustments only happen when dragging the slider button — scrolling or touching along a bar never resets your settings.
- **File & Markdown Support:** Paste directly from your clipboard, load `.txt` or `.md` files from your device, and keep **Clean Markdown formatting** enabled to skip heading hashes, emphasis symbols, link URLs, code fences, and table dividers aloud.
- **100% Private & Local:** All text processing, draft autosaving, and voice preferences stay inside your browser (`localStorage`). Nothing is ever sent to an external server.

---

## How to Use

1. **Add your script:** Type or paste any length of text into **Script input**, click **Paste text** to pull from your clipboard, choose **Load file** for `.txt` or `.md` documents, or click **Load sample** to try it right away.
2. **Customize your voice:** Use the **Voice customization** panel on the right to filter languages, pick a system voice, tune speed, pitch, volume, and segment pauses, and click **Preview voice** anytime.
3. **Play & follow live subtitles:** Press **Play audio** in **Playback & live subtitles** directly below the editor. Follow the active sentence live, step backward or forward, or click the progress bar to jump to any part of your script.
4. **Reset or clear anytime:** Use **Clear** to wipe the current draft or **Reset** to restore default voice settings.

---

## Keyboard Shortcuts

When your focus is outside the text editor, dropdowns, and slider controls:

| Key | Action |
| :--- | :--- |
| `Space` | Play or pause reading |
| `Escape` | Stop playback or close mobile menu |
| `Left Arrow` | Jump to previous segment |
| `Right Arrow` | Jump to next segment |

---

## Browser & Voice Tips

- **Supported Browsers:** Works in modern versions of **Safari**, **Chrome**, and **Edge** with Web Speech API support.
- **Natural Voices on macOS:** For higher-quality voices, open **System Settings → Accessibility → Spoken Content** to download **Enhanced** or **Premium** system voices, then reload Voxline.

---

## Privacy & License

- **Privacy:** Voxline runs entirely locally in your browser with no tracking cookies, analytics, or text uploads. Read the full policy in [PRIVACY.md](./PRIVACY.md) or on the in-app privacy page (`privacy.html`).
- **License:** Released under the [MIT License](./LICENSE).
