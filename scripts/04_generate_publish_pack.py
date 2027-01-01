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


THEME_HASHTAGS: dict[str, dict[str, str]] = {
    "mystery_25d": {
        "th": "#เรื่องลึกลับ #ปริศนา #คดีปริศนา #เล่าเรื่อง #Shorts #TikTok #YouTubeShorts",
        "en": "#mystery #unsolved #truecrime #storytelling #Shorts #TikTok",
    },
    "stick_horror": {
        "th": "#เรื่องผี #เรื่องหลอน #เล่าเรื่องผี #ตำนานหลอน #Shorts #TikTok",
        "en": "#ghoststory #horrorstory #creepy #folklore #Shorts #TikTok",
    },
    "kid_doodle": {
        "th": "#เล่าเรื่อง #การ์ตูนวาดมือ #เรื่องเล่า #รู้หรือไม่ #Shorts #TikTok",
        "en": "#storytime #doodle #animation #didyouknow #Shorts #TikTok",
    },
    "stick_figure": {
        "th": "#ความรู้รอบตัว #เล่าเรื่อง #อธิบายให้เข้าใจง่าย #สาระน่ารู้ #Shorts #TikTok",
        "en": "#explainer #facts #didyouknow #learning #Shorts #TikTok",
    },
    "realistic_ai_video": {
        "th": "#สารคดีสั้น #เรื่องจริง #เล่าเรื่อง #ภาพยนตร์สั้น #Shorts #TikTok",
        "en": "#documentary #cinematic #truestory #filmmaking #Shorts #TikTok",
    },
    "manga_bw": {
        "th": "#มังงะ #เล่าเรื่องมังงะ #อนิเมะ #เรื่องลึกลับ #Shorts #TikTok",
        "en": "#manga #anime #darkfantasy #storytelling #Shorts #TikTok",
    },
    "motion_explainer": {
        "th": "#สาระน่ารู้ #ความรู้รอบตัว #เทคนิค #ความรู้ #Shorts #TikTok",
        "en": "#explainer #science #tech #knowledge #Shorts #TikTok",
    },
    "comic_meme": {
        "th": "#การ์ตูนตลก #มีม #ฮาๆ #อนิเมชั่น #Shorts #TikTok",
        "en": "#comedy #meme #funnyanimation #relatable #Shorts #TikTok",
    },
    "history_map": {
        "th": "#ประวัติศาสตร์ #เล่าเรื่องประวัติศาสตร์ #สารคดี #Shorts #TikTok",
        "en": "#history #historical #worldhistory #mapanimation #Shorts #TikTok",
    },
    "blocky_3d": {
        "th": "#Roblox #Minecraft #3Dการ์ตูน #เล่าเรื่อง #Shorts #TikTok",
        "en": "#Roblox #Minecraft #blocky3d #animation #Shorts #TikTok",
    },
    "claymation_3d": {
        "th": "#ดินน้ำมัน #สต็อปโมชัน #3Dปั้นมือ #เล่าเรื่อง #Shorts #TikTok",
        "en": "#claymation #stopmotion #3danimation #storytelling #Shorts #TikTok",
    },
    "pixel_retro": {
        "th": "#PixelArt #เกมเก่า #8Bit #เล่าเรื่อง #Shorts #TikTok",
        "en": "#pixelart #8bit #retrogaming #animation #Shorts #TikTok",
    },
    "vhs_analog": {
        "th": "#AnalogHorror #VHS90s #เรื่องหลอน #เรื่องลึกลับ #Shorts #TikTok",
        "en": "#analoghorror #vhs #90shorror #foundfootage #Shorts #TikTok",
    },
}


def build_post_caption(ep: dict[str, Any], lang: str, ab_titles: list[str]) -> tuple[str, str, str]:
    theme_id = str(ep.get("theme_id") or "mystery_25d")
    default_tags = THEME_HASHTAGS.get(theme_id, THEME_HASHTAGS["mystery_25d"]).get(
        lang, "#เรื่องลึกลับ #เล่าเรื่อง #Shorts"
    )
    hashtags = str(ep.get("post_hashtags") or "").strip() or default_tags
    post_title = str(ep.get("post_title") or "").strip() or (ab_titles[0] if ab_titles else "")

    saved_caption = str(ep.get("post_caption") or "").strip()
    scenes = ep.get("scenes") or []
    hook = str(scenes[0].get("narration", "")).strip() if scenes else ""
    outro = str(scenes[-1].get("narration", "")).strip() if len(scenes) > 1 else ""

    if saved_caption:
        short_caption = saved_caption
    else:
        cta = (
            "👇 คอมเมนต์บอกหน่อยว่าคุณคิดยังไงกับเรื่องนี้! กดติดตามไว้จะได้ไม่พลาดตอนหน้า"
            if lang == "th"
            else "👇 Drop your thoughts in the comments & follow for the next story!"
        )
        parts = [p for p in (hook, outro if outro and outro != hook else "", cta) if p]
        short_caption = "\n\n".join(parts)

    saved_yt = str(ep.get("youtube_description") or "").strip()
    if saved_yt:
        yt_description = saved_yt
    else:
        yt_parts = [p for p in (hook, outro if outro and outro != hook else "") if p]
        yt_cta = (
            f"📌 ชื่อเรื่อง: {post_title}\n💬 คิดเห็นยังไงกับเรื่องนี้ คอมเมนต์พูดคุยกันด้านล่างได้เลยครับ/ค่ะ!"
            if lang == "th"
            else f"📌 Episode: {post_title}\n💬 What do you think really happened? Share your thoughts below!"
        )
        yt_parts.append(yt_cta)
        yt_parts.append(hashtags)
        yt_description = "\n\n".join(yt_parts)
    return post_title, short_caption, f"{yt_description}\n\n{hashtags}" if hashtags not in yt_description else yt_description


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
        post_title, short_caption, yt_description = build_post_caption(ep, lang, ab_titles)
        tags = str(ep.get("post_hashtags") or "").strip() or THEME_HASHTAGS.get(
            theme_id, THEME_HASHTAGS["mystery_25d"]
        ).get(lang, "#Shorts #TikTok")

        lines.extend(
            [
                f"## {lang.upper()} Release (`theme: {theme_id}`)",
                "",
                "### Posting Title (Ready to Copy)",
                f"{post_title}",
                "",
                "### A/B Title Ideas (YouTube Test & Compare)",
                f"- **Title A (Main):** {ab_titles[0]}",
                f"- **Title B (Curiosity / Alt):** {ab_titles[1]}",
                f"- **Title C (Angle / Hook):** {ab_titles[2]}",
                "",
                "### Post Caption (TikTok / Reels / YouTube Shorts)",
                short_caption,
                "",
                f"{tags}",
                "",
                "### YouTube Video Description",
                yt_description,
                "",
                f"Cover A: `cover_{lang}_16x9.png` | Cover B (A/B Test): `cover_{lang}_16x9_B.png`",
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
