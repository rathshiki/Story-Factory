"""Generate atmospheric dark-mystery BGM and SFX WAV assets for the brand kit."""

from __future__ import annotations

import math
import random
import struct
import wave
from pathlib import Path

SAMPLE_RATE = 44100


def write_stereo_wav(path: Path, samples_l: list[float], samples_r: list[float]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    peak = max(
        max((abs(x) for x in samples_l), default=0.0),
        max((abs(x) for x in samples_r), default=0.0),
        1e-6,
    )
    scale = 0.88 / peak if peak > 0.88 else 1.0
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        frames = bytearray()
        for l_val, r_val in zip(samples_l, samples_r):
            li = max(-32767, min(32767, int(l_val * scale * 32767)))
            ri = max(-32767, min(32767, int(r_val * scale * 32767)))
            frames.extend(struct.pack("<hh", li, ri))
        wf.writeframes(bytes(frames))


def lowpass_1pole(samples: list[float], cutoff_hz: float) -> list[float]:
    rc = 1.0 / (2.0 * math.pi * cutoff_hz)
    dt = 1.0 / SAMPLE_RATE
    alpha = dt / (rc + dt)
    out = [0.0] * len(samples)
    y = 0.0
    for i, x in enumerate(samples):
        y = y + alpha * (x - y)
        out[i] = y
    return out


def highpass_1pole(samples: list[float], cutoff_hz: float) -> list[float]:
    rc = 1.0 / (2.0 * math.pi * cutoff_hz)
    dt = 1.0 / SAMPLE_RATE
    alpha = rc / (rc + dt)
    out = [0.0] * len(samples)
    y = 0.0
    prev_x = 0.0
    for i, x in enumerate(samples):
        y = alpha * (y + x - prev_x)
        prev_x = x
        out[i] = y
    return out


def make_bgm_loop(mode: str, duration_s: float = 24.0) -> tuple[list[float], list[float]]:
    n = int(SAMPLE_RATE * duration_s)
    rng = random.Random(42 if mode == "investigation_loop" else 99 if mode == "dramatic_climax" else 7)
    l_buf = [0.0] * n
    r_buf = [0.0] * n

    # Minor/diminished drone frequencies
    if mode == "investigation_loop":
        root = 55.0  # A1
        freqs = [root, root * 1.5, root * 2.0, root * 2.378, root * 3.0]
        pulse_bpm = 72.0
    elif mode == "dramatic_climax":
        root = 49.0  # G1
        freqs = [root, root * 1.498, root * 2.0, root * 2.245, root * 2.996]
        pulse_bpm = 96.0
    else:  # creepy_ambient
        root = 46.25  # F#1
        freqs = [root, root * 1.414, root * 2.0, root * 2.67, root * 3.17]
        pulse_bpm = 54.0

    beat_s = 60.0 / pulse_bpm
    noise_l = [rng.uniform(-1.0, 1.0) for _ in range(n)]
    noise_r = [rng.uniform(-1.0, 1.0) for _ in range(n)]
    noise_l = lowpass_1pole(noise_l, 420.0)
    noise_r = lowpass_1pole(noise_r, 420.0)

    for i in range(n):
        t = i / SAMPLE_RATE
        # Loop-safe envelope at very edges (50ms crossfade symmetry)
        edge = 1.0
        fade_samples = int(0.05 * SAMPLE_RATE)
        if i < fade_samples:
            edge = i / fade_samples
        elif i > n - fade_samples:
            edge = (n - i) / fade_samples

        # Dark pad harmonics
        pad_l = 0.0
        pad_r = 0.0
        for idx, f in enumerate(freqs):
            detune = 0.25 * math.sin(2 * math.pi * (0.07 + idx * 0.02) * t)
            amp = 0.28 / (idx + 1)
            pad_l += amp * math.sin(2 * math.pi * (f + detune) * t)
            pad_r += amp * math.sin(2 * math.pi * (f - detune) * t)

        # Sub pulse / tension heartbeat
        beat_pos = (t % beat_s) / beat_s
        pulse_env = math.exp(-beat_pos * (7.5 if mode != "dramatic_climax" else 5.5))
        sub = 0.24 * pulse_env * math.sin(2 * math.pi * root * t)

        # Eerie metallic shimmer every 4 beats
        bar_pos = (t % (beat_s * 4)) / (beat_s * 4)
        shimmer_env = math.exp(-bar_pos * 4.5) * 0.08
        shimmer = shimmer_env * math.sin(2 * math.pi * (root * 8.0) * t + 0.5 * math.sin(6.0 * t))

        atm_l = 0.16 * noise_l[i]
        atm_r = 0.16 * noise_r[i]

        l_buf[i] = (pad_l + sub + shimmer + atm_l) * edge * 0.55
        r_buf[i] = (pad_r + sub - shimmer * 0.7 + atm_r) * edge * 0.55

    return l_buf, r_buf


def make_sfx(name: str) -> tuple[list[float], list[float]]:
    rng = random.Random(hash(name) & 0xFFFF)

    if name == "impact_sub":
        dur = 1.8
        n = int(SAMPLE_RATE * dur)
        buf = [0.0] * n
        for i in range(n):
            t = i / SAMPLE_RATE
            freq = 115.0 * math.exp(-t * 5.2) + 34.0
            env = math.exp(-t * 2.4) * min(1.0, t / 0.008)
            thump = math.sin(2 * math.pi * freq * t)
            grit = 0.18 * math.exp(-t * 14.0) * rng.uniform(-1.0, 1.0)
            buf[i] = (thump * 0.85 + grit) * env
        return buf, list(buf)

    if name == "pin_drop":
        dur = 0.55
        n = int(SAMPLE_RATE * dur)
        buf = [0.0] * n
        for i in range(n):
            t = i / SAMPLE_RATE
            env = math.exp(-t * 14.0) * min(1.0, t / 0.002)
            # Cork thud + metallic pin ring
            cork = 0.45 * math.sin(2 * math.pi * 165.0 * t) * math.exp(-t * 28.0)
            pin = 0.55 * (
                math.sin(2 * math.pi * 2420.0 * t)
                + 0.5 * math.sin(2 * math.pi * 3890.0 * t)
            )
            buf[i] = (cork + pin) * env
        return buf, [x * 0.92 for x in buf]

    if name == "paper_rustle":
        dur = 0.75
        n = int(SAMPLE_RATE * dur)
        raw = [rng.uniform(-1.0, 1.0) for _ in range(n)]
        filtered = highpass_1pole(lowpass_1pole(raw, 4800.0), 1200.0)
        l_buf = [0.0] * n
        r_buf = [0.0] * n
        for i in range(n):
            t = i / SAMPLE_RATE
            env = (
                math.sin(math.pi * min(1.0, t / dur)) ** 0.6
                * (0.65 + 0.35 * math.sin(2 * math.pi * 11.0 * t))
            )
            l_buf[i] = filtered[i] * env * 0.75
            r_buf[i] = filtered[max(0, i - 180)] * env * 0.75
        return l_buf, r_buf

    if name == "camera_flash":
        dur = 0.65
        n = int(SAMPLE_RATE * dur)
        raw = [rng.uniform(-1.0, 1.0) for _ in range(n)]
        snap = highpass_1pole(raw, 1800.0)
        buf = [0.0] * n
        for i in range(n):
            t = i / SAMPLE_RATE
            shutter = math.exp(-t * 45.0) * snap[i] * 0.9
            charge = 0.22 * math.exp(-t * 6.0) * math.sin(2 * math.pi * (950.0 + 1800.0 * t) * t)
            buf[i] = shutter + charge
        return buf, list(buf)

    if name == "clock_tick":
        dur = 1.2
        n = int(SAMPLE_RATE * dur)
        buf = [0.0] * n
        for tick_t in (0.02, 0.52, 1.02):
            start = int(tick_t * SAMPLE_RATE)
            for j in range(int(0.08 * SAMPLE_RATE)):
                if start + j >= n:
                    break
                lt = j / SAMPLE_RATE
                env = math.exp(-lt * 65.0)
                val = env * (
                    0.6 * math.sin(2 * math.pi * 1650.0 * lt)
                    + 0.4 * math.sin(2 * math.pi * 3100.0 * lt)
                )
                buf[start + j] += val
        return buf, list(buf)

    # whoosh_dark
    dur = 1.0
    n = int(SAMPLE_RATE * dur)
    raw = [rng.uniform(-1.0, 1.0) for _ in range(n)]
    low = lowpass_1pole(raw, 700.0)
    l_buf = [0.0] * n
    r_buf = [0.0] * n
    for i in range(n):
        t = i / SAMPLE_RATE
        env = math.sin(math.pi * (t / dur)) ** 1.4
        sweep = 0.25 * math.sin(2 * math.pi * (95.0 - 45.0 * (t / dur)) * t)
        l_buf[i] = (low[i] * 0.9 + sweep) * env
        r_buf[i] = (low[max(0, i - 240)] * 0.9 + sweep) * env
    return l_buf, r_buf


def main() -> None:
    root = Path(__file__).resolve().parent.parent
    bgm_dir = root / "assets" / "audio" / "bgm"
    sfx_dir = root / "assets" / "audio" / "sfx"

    for name in ("investigation_loop", "dramatic_climax", "creepy_ambient"):
        l_ch, r_ch = make_bgm_loop(name)
        out = bgm_dir / f"{name}.wav"
        write_stereo_wav(out, l_ch, r_ch)
        print(f"Generated BGM: {out}")

    for name in (
        "paper_rustle",
        "pin_drop",
        "impact_sub",
        "camera_flash",
        "clock_tick",
        "whoosh_dark",
    ):
        l_ch, r_ch = make_sfx(name)
        out = sfx_dir / f"{name}.wav"
        write_stereo_wav(out, l_ch, r_ch)
        print(f"Generated SFX: {out}")


if __name__ == "__main__":
    main()
