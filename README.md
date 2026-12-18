# Story Video Factory

Automated Multi-Theme Storytelling & AI Video Production Studio (`Remotion` + `Python edge-tts/FFmpeg` + `React Web UI` + `Pinokio > ComfyUI`).

- **GitHub Repository (Code & Themes):** `https://github.com/rathshiki/Story-Factory.git`
- **Google Drive Data Vault (Episodes, Renders, Assets):** `https://drive.google.com/drive/folders/11njERHuRCLYlAp9K-lfB3S_4smUpQGFQ` (`K:\My Drive\Story-video-factory` on Windows)

---

## Architecture: Code on GitHub + Large Media on Google Drive
- **GitHub tracks:** `scripts/`, `studio/src/`, `web-ui/`, `brand-kit/`, `assets/audio/`, `.agent/`, `start_dashboard.*`, `sync_gdrive.*`, `MACBOOK_SETUP.md`.
- **Google Drive syncs (`scripts/sync_gdrive.py`):** `output/` (scripts, voices, `.srt`, clips, `.mp4` renders), `studio/public/assets/`, `studio/public/renders/`, `brand-kit/`, and `assets/`.
- `node_modules/`, `.env`, `studio/build/`, and `web-ui/dist/` remain local per machine (Windows vs macOS).

---

## Quick Start

### Windows (`D:\Story-video-factory`)
1. Double-click `start_dashboard.bat` -> opens `http://localhost:5173/`.
2. Double-click `sync_gdrive.bat` (or use **Sync Google Drive** in the Web UI) to sync episodes/assets with `K:\My Drive\Story-video-factory`.

### MacBook
See [MACBOOK_SETUP.md](MACBOOK_SETUP.md):
```bash
git clone https://github.com/rathshiki/Story-Factory.git ~/Story-Factory
cd ~/Story-Factory
chmod +x start_dashboard.command sync_gdrive.command
# Run sync_gdrive.command to pull episodes & media from Google Drive, then:
./start_dashboard.command
```

### Free Local AI Generation via Pinokio > ComfyUI
1. Start **ComfyUI** inside **Pinokio** (`http://127.0.0.1:8188`).
2. In the Web UI (`API Keys`), click **Test** under **Pinokio > ComfyUI URL** (optionally upload a ComfyUI *Save (API Format)* `.json` workflow for video models like Wan 2.1 / LTX-Video / AnimateDiff).
3. Select **Pinokio > ComfyUI อัตโนมัติ (ฟรี 0฿)** as the Budget Tier and click **Run Full Pipeline**.
