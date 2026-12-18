# Story Video Factory — คู่มือซิงค์ Google Drive และย้ายไปทำต่อบน MacBook

โฟลเดอร์ Google Drive ออนไลน์:
- Link: `https://drive.google.com/drive/folders/11njERHuRCLYlAp9K-lfB3S_4smUpQGFQ`
- บน Windows: `K:\My Drive\Story-video-factory`
- บน MacBook: `~/Library/CloudStorage/GoogleDrive-<email>/My Drive/Story-video-factory`

---

## โครงสร้างแฟ้มที่เก็บออนไลน์บน Google Drive
1. **`output/`** — ตอนทั้งหมด (สคริปต์ `episode_*.json`, เสียงพากย์ `.mp3`, ซับ `.srt`, `visual_prompts.md`, รูป/คลิป `images/`, `clips/`, วิดีโอเรนเดอร์ `.mp4`, ภาพปก `.png`)
2. **`assets/`** — คลังเสียง BGM และ SFX กลาง
3. **`studio/public/assets/`** — ไฟล์ภาพ/วิดีโอประกอบฉากของแต่ละตอนที่ Remotion ดึงไปเรนเดอร์
4. **`brand-kit/`** — ข้อมูล Brand Kit และธีมทั้ง 8 สไตล์ (`brand-kit/themes/*.json`)
5. **โค้ดและสคริปต์** (`scripts/`, `studio/`, `web-ui/`, `.agent/`, `start_dashboard.*`, `sync_gdrive.*`)

> **หมายเหตุสำคัญ:** ระบบซิงค์จะ **ไม่คัดลอก** `node_modules/`, `studio/build/`, `web-ui/dist/`, `.venv/` และ `.env` ขึ้น Google Drive เพื่อป้องกันไฟล์ระบบตีกันระหว่าง Windows กับ macOS และป้องกัน API Keys รั่วไหล

---

## วิธีซิงค์ข้อมูลจาก Windows ก่อนย้ายเครื่อง
1. เปิด **Google Drive for Desktop** บน Windows ให้เชื่อมไดรฟ์ `K:\` เรียบร้อย
2. ดับเบิลคลิก **`sync_gdrive.bat`** (หรือกดปุ่ม **Sync Google Drive** ในหน้า Web UI `http://localhost:5173/`)
3. รอให้ Google Drive for Desktop อัปโหลดไฟล์เข้าคลาวด์เสร็จ (ดูไอคอน Google Drive มุมขวาล่าง)

---

## วิธีเปิดใช้งานบน MacBook (ครั้งแรก)
1. ติดตั้งเครื่องมือพื้นฐานบน MacBook (ถ้ายังไม่มี):
   ```bash
   brew install node ffmpeg python
   ```
2. เปิดแอป **Google Drive for Desktop** บน MacBook แล้วรอให้เห็นโฟลเดอร์ `My Drive/Story-video-factory`
3. **คัดลอกโฟลเดอร์ `Story-video-factory` จาก Google Drive ลงบน SSD ของ Mac** เช่น `~/Story-video-factory` (แนะนำให้รันบน SSD ของเครื่อง เพื่อความเร็วและไม่ติดปัญหา File Lock ของ Remotion)
4. เปิด Terminal แล้วให้สิทธิ์รันไฟล์ `.command` ครั้งแรก:
   ```bash
   cd ~/Story-video-factory
   chmod +x start_dashboard.command sync_gdrive.command
   ```
5. ดับเบิลคลิก **`start_dashboard.command`**:
   - สคริปต์จะสร้าง `.venv` + ลง `edge-tts`/`pydub`, ลง `node_modules` สำหรับ `web-ui` และ `studio` ของ macOS ให้อัตโนมัติ แล้วเปิดหน้าเว็บ `http://localhost:5173/`
6. กดปุ่ม **API Keys** บนหน้าเว็บเพื่อกรอก `GEMINI_API_KEY` / `FAL_KEY` ลง `.env` ของเครื่อง MacBook

---

## การสลับเครื่องทำงานไป-มา (Windows ⇄ MacBook)
- **ก่อนเริ่มงาน / หลังทำคลิปเสร็จ:** ดับเบิลคลิก `sync_gdrive.bat` (Windows) หรือ `sync_gdrive.command` (MacBook) หรือกดปุ่ม **Sync Google Drive** บนหน้าเว็บ
- สคริปต์ `scripts/sync_gdrive.py` จะเทียบเวลาแก้ไฟล์ล่าสุดให้แบบ **2-Way Sync (ใหม่กว่าทับเก่ากว่า)** อัตโนมัติ
- ถ้า Google Drive อยู่คนละตำแหน่ง สามารถกำหนดเองใน `.env` ได้:
  ```env
  GDRIVE_SYNC_DIR=/path/to/My Drive/Story-video-factory
  ```
