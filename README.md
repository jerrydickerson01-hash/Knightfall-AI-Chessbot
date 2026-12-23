# Knightfall — Groq Edition 8 · Material

A chess AI that can interpret natural-language playing instructions and adapt its strategy.

## Download and run locally (Groq mode)
1. Download `Knightfall_Desktop.zip` from the website and extract it.
2. Install Python 3 if it is not already installed.
3. On Windows, double-click `START_KNIGHTFALL.bat`. On macOS/Linux run `bash START_KNIGHTFALL.sh` (requires Python 3).
4. When prompted, paste your **own** Groq API key. Never publish your key in GitHub.
5. Use the browser tab opened by the launcher. The launcher runs on your computer.

## Browser version
Click **Play in browser** on the website, or open `play.html`. The chessboard and embedded offline instruction parser work without the launcher. Groq reasoning and the learned encoder require the local backend.

## Publish with GitHub Pages
1. Create a **public** GitHub repository named `knightfall` in account `jerrydickerson01-hash`.
2. Upload the files in this GitHub-ready ZIP to the repository root, including `index.html`, `play.html`, and `Knightfall_Desktop.zip`.
3. In repository **Settings → Pages**, choose **Deploy from a branch**, branch **main**, folder **/(root)**, then Save.
4. Wait for GitHub Pages to deploy. The website will normally be available at `https://jerrydickerson01-hash.github.io/knightfall/`.

### Security and limitations
GitHub Pages is static hosting. It cannot execute `knightfall.py`, proxy Groq calls, or protect a browser-embedded API key. The downloaded desktop package includes the local launcher. Do not commit API keys or private model weights.

The original research/training files are retained in the desktop ZIP. No claim is made that Groq is usable directly from the public static site.
