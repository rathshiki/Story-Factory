"""Phase 5: Generate publish_pack.md (A/B titles, description, source credits, hashtags) & Cover B props."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any


def load_json(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def save_json(path: Path, data: dict[str, Any]) -> None:
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def build_ab_titles(ep: dict[str, Any], lang: str) -> list[str]:
    existing = [str(t).strip() for t in ep.get("ab_titles", []) if str(t).strip()]
    if len(existing) >= 3:
        return existing[:3]

    base_title = str(ep.get("title") or ep.get("cover", {}).get("title") or ep.get("episode_id") or "Story").strip()
    subtitle = str(ep.get("cover", {}).get("subtitle") or "").strip()
    kw = str((ep.get("scenes") or [{}])[0].get("on_screen_keyword") or "").strip()

    if lang == "th":
        candidates = [
            base_title,
            f"ความจริงเบื้องหลัง: {base_title}" + (f" ({subtitle})" if subtitle else ""),
            f"{kw}: ทำไมเรื่อง '{base_title}' ถึงยังไม่มีคำตอบ?" if kw else f"เบื้องลึกที่คุณอาจไม่เคยรู้เกี่ยวกับ {base_title}",
        ]
    else:
        candidates = [
            base_title,
            f"The Untold Truth Behind {base_title}",
            f"{kw}: What Really Happened in {base_title}?" if kw else f"Why {base_title} Still Baffles Experts",
        ]
    merged = existing + [c for c in candidates if c not in existing]
    return merged[:3]


def build_cover_b_props(ep_dir: Path, lang: str, ep: dict[str, Any], ab_titles: list[str]) -> Path | None:
    props_path = ep_dir / f"props_{lang}.json"
    if not props_path.exists():
        return None
    props = load_json(props_path)
    cover_b = ep.get("cover_b")
    if isinstance(cover_b, dict) and cover_b.get("title"):
        alt_cover = {**props.get("cover", {}), **cover_b}
    else:
        alt_title = ab_titles[1] if len(ab_titles) > 1 else props.get("cover", {}).get("title", "")
        alt_cover = {
            **props.get("cover", {}),
            "title": alt_title,
            "topic_badge": f"{props.get('cover', {}).get('topic_badge', 'VARIANT')} • TEST B",
        }
    props_b = {**props, "cover": alt_cover}
    out_b = ep_dir / f"props_{lang}_cover_b.json"
    save_json(out_b, props_b)
    return out_b


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate publish_pack.md and A/B cover B props.")
    parser.add_argument("--dir", required=True, help="Episode directory (e.g. output/ep_001)")
    args = parser.parse_args()

    ep_dir = Path(args.dir).resolve()
    ep_id = ep_dir.name
    lines: list[str] = [f"# Publish Pack & A/B Testing Kit — `{ep_id}`", ""]

    sources_seen: list[dict[str, str]] = []
    for lang in ("th", "en"):
        ep_path = ep_dir / f"episode_{lang}.json"
        if not ep_path.exists():
            continue
        ep = load_json(ep_path)
        ab_titles = build_ab_titles(ep, lang)
        build_cover_b_props(ep_dir, lang, ep, ab_titles)

        theme_id = ep.get("theme_id", "mystery_25d")
        scenes = ep.get("scenes", [])
        hook = str(scenes[0].get("narration", "")) if scenes else ""
        tags = (
            "#เรื่องลึกลับ #เล่าเรื่อง #สารคดีสั้น #Shorts #YouTube"
            if lang == "th"
            else "#mystery #documentary #storytelling #shorts #facts"
        )

        lines.extend(
            [
                f"## {lang.upper()} Release (`theme: {theme_id}`)",
                "",
                "### A/B Title Ideas (YouTube Test & Compare)",
                f"- **Title A (Main):** {ab_titles[0]}",
                f"- **Title B (Curiosity / Alt):** {ab_titles[1]}",
                f"- **Title C (Angle / Hook):** {ab_titles[2]}",
                "",
                "### Video Description",
                f"{hook}",
                "",
                f"Cover A: `cover_{lang}_16x9.png` | Cover B (A/B Test): `cover_{lang}_16x9_B.png`",
                "",
                f"**Hashtags:** {tags} #{theme_id}",
                "",
            ]
        )

        for src in ep.get("sources", []) or []:
            if isinstance(src, dict) and (src.get("title") or src.get("url")):
                sources_seen.append({"title": str(src.get("title") or src.get("url")), "url": str(src.get("url") or "")})

        fact_summary = ep.get("fact_check", {}).get("summary_th") if isinstance(ep.get("fact_check"), dict) else ""
        if fact_summary:
            lines.extend([f"**Fact-Check Note:** {fact_summary}", ""])

    if sources_seen:
        lines.extend(["## Source Credits (อ้างอิงแหล่งข้อมูล)", ""])
        dedup = set()
        for s in sources_seen:
            key = (s["title"], s["url"])
            if key in dedup:
                continue
            dedup.add(key)
            if s["url"]:
                lines.append(f"- [{s['title']}]({s['url']})")
            else:
                lines.append(f"- {s['title']}")
        lines.append("")

    media_files = sorted(
        p.name
        for p in ep_dir.iterdir()
        if p.is_file() and p.suffix.lower() in (".mp4", ".png", ".srt", ".wav", ".mp3")
    )
    if media_files:
        lines.extend(["## Generated Files", ""])
        for fn in media_files:
            lines.append(f"- `{fn}`")
        lines.append("")

    out_md = ep_dir / "publish_pack.md"
    out_md.write_text("\n".join(lines), encoding="utf-8")
    print(f"Generated publish pack: {out_md}")


if __name__ == "__main__":
    main()
