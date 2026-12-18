"""Cross-platform two-way sync between local Story-video-factory workspace and Google Drive."""

from __future__ import annotations

import argparse
import glob
import os
import shutil
import string
import sys
from pathlib import Path

DEFAULT_SYNC_SCOPES = {
    "data": [
        "output",
        "assets",
        "brand-kit",
        "studio/public/assets",
        "studio/public/renders",
    ],
    "code": [
        "scripts",
        "studio",
        "web-ui",
        ".agent",
        "FAQ and HOW TO",
        "start_dashboard.bat",
        "start_dashboard.command",
        "sync_gdrive.bat",
        "sync_gdrive.command",
        ".env.example",
        ".gitignore",
        "README.md",
        "MACBOOK_SETUP.md",
        "AGENTS.md",
    ],
}

EXCLUDED_NAMES = {
    "node_modules",
    ".git",
    "__pycache__",
    ".venv",
    "venv",
    "dist",
    "build",
    ".remotion",
    ".env",
    ".DS_Store",
    "Thumbs.db",
    "desktop.ini",
}


def load_env_drive_dir(root_dir: Path) -> str:
    if os.environ.get("GDRIVE_SYNC_DIR"):
        return os.environ["GDRIVE_SYNC_DIR"].strip()
    env_path = root_dir / ".env"
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8", errors="ignore").splitlines():
            s = line.strip()
            if not s or s.startswith("#") or "=" not in s:
                continue
            k, v = s.split("=", 1)
            if k.strip() == "GDRIVE_SYNC_DIR":
                return v.strip().strip('"').strip("'")
    return ""


def detect_gdrive_folder(root_dir: Path, explicit_dir: str | None = None) -> Path | None:
    if explicit_dir:
        return Path(explicit_dir).expanduser()

    from_env = load_env_drive_dir(root_dir)
    if from_env:
        return Path(from_env).expanduser()

    candidates: list[Path] = []
    if sys.platform.startswith("win"):
        preferred = Path("K:/My Drive/Story-video-factory")
        if preferred.exists():
            return preferred
        for letter in string.ascii_uppercase:
            for sub in ("My Drive/Story-video-factory", "ไดรฟ์ของฉัน/Story-video-factory"):
                p = Path(f"{letter}:/{sub}")
                if p.exists():
                    candidates.append(p)
        if candidates:
            return candidates[0]
        # Default fallback if K:\ exists even before folder creation
        if Path("K:/My Drive").exists():
            return Path("K:/My Drive/Story-video-factory")
    else:
        home = Path.home()
        cloud_patterns = [
            str(home / "Library/CloudStorage/GoogleDrive-*/My Drive/Story-video-factory"),
            str(home / "Library/CloudStorage/GoogleDrive-*/ไดรฟ์ของฉัน/Story-video-factory"),
            "/Volumes/GoogleDrive/My Drive/Story-video-factory",
            str(home / "Google Drive/My Drive/Story-video-factory"),
        ]
        for pattern in cloud_patterns:
            matches = sorted(glob.glob(pattern))
            for m in matches:
                return Path(m)
        # Fallback if GoogleDrive folder exists but Story-video-factory subfolder hasn't been created yet
        for base_pat in [str(home / "Library/CloudStorage/GoogleDrive-*/My Drive")]:
            matches = sorted(glob.glob(base_pat))
            if matches:
                return Path(matches[0]) / "Story-video-factory"

    return None


def is_excluded(rel_path: Path) -> bool:
    for part in rel_path.parts:
        if part in EXCLUDED_NAMES or part.endswith(".pyc"):
            return True
    return False


def collect_files(base_dir: Path, subpaths: list[str]) -> dict[str, Path]:
    files: dict[str, Path] = {}
    for rel in subpaths:
        target = base_dir / rel
        if not target.exists():
            continue
        if target.is_file():
            rel_p = Path(rel)
            if not is_excluded(rel_p):
                files[rel_p.as_posix()] = target
            continue
        for root, dirs, filenames in os.walk(target):
            dirs[:] = [d for d in dirs if d not in EXCLUDED_NAMES]
            root_p = Path(root)
            for fn in filenames:
                if fn in EXCLUDED_NAMES or fn.endswith(".pyc"):
                    continue
                full = root_p / fn
                rel_key = full.relative_to(base_dir).as_posix()
                files[rel_key] = full
    return files


def copy_file(src: Path, dst: Path, dry_run: bool) -> None:
    if dry_run:
        return
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, dst)


def sync_folders(
    local_root: Path,
    drive_root: Path,
    direction: str = "both",
    scope: str = "all",
    dry_run: bool = False,
) -> dict[str, int]:
    if not dry_run:
        drive_root.mkdir(parents=True, exist_ok=True)

    subpaths = list(DEFAULT_SYNC_SCOPES["data"])
    if scope == "all":
        subpaths.extend(DEFAULT_SYNC_SCOPES["code"])

    local_files = collect_files(local_root, subpaths)
    drive_files = collect_files(drive_root, subpaths)
    all_keys = sorted(set(local_files) | set(drive_files))

    stats = {"pushed": 0, "pulled": 0, "same": 0}
    mtime_tolerance = 2.5

    for key in all_keys:
        l_path = local_files.get(key)
        d_path = drive_files.get(key)

        if l_path and not d_path:
            if direction in ("both", "push"):
                print(f"[PUSH NEW] {key}")
                copy_file(l_path, drive_root / key, dry_run)
                stats["pushed"] += 1
            continue

        if d_path and not l_path:
            if direction in ("both", "pull"):
                print(f"[PULL NEW] {key}")
                copy_file(d_path, local_root / key, dry_run)
                stats["pulled"] += 1
            continue

        assert l_path is not None and d_path is not None
        l_stat = l_path.stat()
        d_stat = d_path.stat()

        if l_stat.st_size == d_stat.st_size and abs(l_stat.st_mtime - d_stat.st_mtime) <= mtime_tolerance:
            stats["same"] += 1
            continue

        if l_stat.st_mtime > d_stat.st_mtime + mtime_tolerance:
            if direction in ("both", "push"):
                print(f"[PUSH UPD] {key}")
                copy_file(l_path, drive_root / key, dry_run)
                stats["pushed"] += 1
            else:
                stats["same"] += 1
        elif d_stat.st_mtime > l_stat.st_mtime + mtime_tolerance:
            if direction in ("both", "pull"):
                print(f"[PULL UPD] {key}")
                copy_file(d_path, local_root / key, dry_run)
                stats["pulled"] += 1
            else:
                stats["same"] += 1
        else:
            # Same mtime within tolerance but different size -> prefer direction or local on 'both'
            if direction == "pull":
                print(f"[PULL UPD] {key}")
                copy_file(d_path, local_root / key, dry_run)
                stats["pulled"] += 1
            elif direction in ("both", "push"):
                print(f"[PUSH UPD] {key}")
                copy_file(l_path, drive_root / key, dry_run)
                stats["pushed"] += 1

    return stats


def main() -> None:
    parser = argparse.ArgumentParser(description="Sync Story-video-factory with Google Drive.")
    parser.add_argument("--drive-dir", default=None, help="Path to Google Drive Story-video-factory folder")
    parser.add_argument(
        "--direction",
        default="both",
        choices=["both", "push", "pull"],
        help="both = newest wins; push = local -> Drive; pull = Drive -> local",
    )
    parser.add_argument(
        "--scope",
        default="all",
        choices=["all", "data"],
        help="all = code + output/assets/brand-kit; data = output/assets/brand-kit/studio assets only",
    )
    parser.add_argument("--dry-run", action="store_true", help="Preview changes without copying files")
    args = parser.parse_args()

    local_root = Path(__file__).resolve().parent.parent
    drive_root = detect_gdrive_folder(local_root, args.drive_dir)
    if drive_root is None:
        print(
            "[ERROR] Google Drive folder not found. Mount Google Drive for Desktop or pass --drive-dir / set GDRIVE_SYNC_DIR in .env.",
            file=sys.stderr,
        )
        sys.exit(1)

    print(f"Local Workspace : {local_root}")
    print(f"Google Drive Dir: {drive_root}")
    print(f"Mode            : direction={args.direction}, scope={args.scope}, dry_run={args.dry_run}")
    stats = sync_folders(local_root, drive_root, args.direction, args.scope, args.dry_run)
    print(
        f"Sync Complete -> Pushed: {stats['pushed']} | Pulled: {stats['pulled']} | Up-to-date: {stats['same']}"
    )


if __name__ == "__main__":
    main()
