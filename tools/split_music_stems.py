#!/usr/bin/env python3
"""
Silly Weapon Forge - Offline Demucs 2-Layer Adaptive Music Stem Splitter
Splits the already-trimmed, seamless-looping battle/boss tracks from assets/audio/
into two sample-locked stems that preserve exact loop boundaries and mix balance:
  - <id>_groove.{webm,m4a} : drums + bass (tight Sega lounge-jazz pocket)
  - <id>_lead.{webm,m4a}   : vocals + other (horns, keys, melody)

Usage:
  python tools/split_music_stems.py
  python tools/split_music_stems.py --tracks arena_01 boss_01 --force
"""
import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AUDIO_DIR = ROOT / "assets" / "audio"
RAW_DIR = ROOT / "raw_music"
TMP_DIR = ROOT / "playtest" / "demucs_tmp"
TORCH_CACHE = TMP_DIR / "torch_cache"
os.environ.setdefault("TORCH_HOME", str(TORCH_CACHE))


def run(cmd):
    print("+", " ".join(str(c) for c in cmd), flush=True)
    subprocess.run(cmd, check=True)


def split_track(track_id: str, ffmpeg: str, force: bool = False):
    out_files = [
        AUDIO_DIR / f"{track_id}_groove.webm",
        AUDIO_DIR / f"{track_id}_groove.m4a",
        AUDIO_DIR / f"{track_id}_lead.webm",
        AUDIO_DIR / f"{track_id}_lead.m4a",
    ]
    if not force and all(p.exists() and p.stat().st_size > 1024 for p in out_files):
        print(f"[SKIP] {track_id} stems already exist (use --force to regenerate)", flush=True)
        return

    # Prefer already-mastered seamless-looping assets/audio/<id>.webm so stem loop boundaries match 100%!
    src = None
    for cand in [
        AUDIO_DIR / f"{track_id}.webm",
        AUDIO_DIR / f"{track_id}.m4a",
        RAW_DIR / f"{track_id}.mp3",
        RAW_DIR / f"{track_id}.wav",
    ]:
        if cand.exists():
            src = cand
            break
    if not src:
        print(f"[SKIP] No source audio found for {track_id}", flush=True)
        return

    TMP_DIR.mkdir(parents=True, exist_ok=True)
    in_wav = TMP_DIR / f"{track_id}_src.wav"
    run([ffmpeg, "-y", "-i", str(src), "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(in_wav)])

    run([sys.executable, "-m", "demucs", "-n", "htdemucs", "-o", str(TMP_DIR), str(in_wav)])

    stem_dir = TMP_DIR / "htdemucs" / in_wav.stem
    drums = stem_dir / "drums.wav"
    bass = stem_dir / "bass.wav"
    other = stem_dir / "other.wav"
    vocals = stem_dir / "vocals.wav"
    if not (drums.exists() and bass.exists() and other.exists()):
        raise RuntimeError(f"Expected Demucs stems missing in {stem_dir}")

    groove_wav = TMP_DIR / f"{track_id}_groove.wav"
    lead_wav = TMP_DIR / f"{track_id}_lead.wav"

    # Mix drums + bass -> groove (normalize=0 preserves exact original -16 LUFS relative mix balance!)
    run([
        ffmpeg, "-y", "-i", str(drums), "-i", str(bass),
        "-filter_complex", "amix=inputs=2:duration=longest:dropout_transition=0:normalize=0",
        "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le",
        str(groove_wav),
    ])
    # Mix other + vocals -> lead (normalize=0 so groove + lead sums back cleanly to the mastered track!)
    if vocals.exists():
        run([
            ffmpeg, "-y", "-i", str(other), "-i", str(vocals),
            "-filter_complex", "amix=inputs=2:duration=longest:dropout_transition=0:normalize=0",
            "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le",
            str(lead_wav),
        ])
    else:
        shutil.copy2(other, lead_wav)

    # Encode sample-locked .webm (Opus) + .m4a (AAC) matching master_audio.mjs bitrates
    for suffix, wav_path in [("groove", groove_wav), ("lead", lead_wav)]:
        webm_out = AUDIO_DIR / f"{track_id}_{suffix}.webm"
        m4a_out = AUDIO_DIR / f"{track_id}_{suffix}.m4a"
        run([
            ffmpeg, "-y", "-i", str(wav_path),
            "-c:a", "libopus", "-b:a", "96k", "-vbr", "on", "-application", "audio",
            str(webm_out),
        ])
        run([
            ffmpeg, "-y", "-i", str(wav_path),
            "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart",
            str(m4a_out),
        ])
    print(f"[OK] Exported sample-locked 2-stem pair for {track_id}", flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--tracks", nargs="+", default=["arena_01", "arena_02", "arena_03", "arena_04", "arena_05", "boss_01", "boss_02"])
    ap.add_argument("--ffmpeg", default="ffmpeg")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--download-model", action="store_true")
    args = ap.parse_args()
    TORCH_CACHE.mkdir(parents=True, exist_ok=True)
    if args.download_model:
        from demucs.pretrained import get_model
        get_model("htdemucs")
        print("[OK] htdemucs model weights cached in", TORCH_CACHE, flush=True)
        return
    for t in args.tracks:
        split_track(t, args.ffmpeg, args.force)


if __name__ == "__main__":
    main()
