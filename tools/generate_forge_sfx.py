#!/usr/bin/env python3
"""
Modular Forge SFX Synthesizer & Preview Muxer (Silly Weapon Forge)
==================================================================
Builds a mobile-ready, arcade-style weapon forging SFX locked to the exact
visual beats of `forge_animation_no_sfx.mp4` and muxes it into an MP4 preview.

Default visual beat alignment (verified frame-by-frame on forge_animation_no_sfx.mp4):
  - 0.00s - 1.64s : Merge & Hammer Wind-up (subtle rising whoosh + hum, cuts cleanly
                    50ms before impact for a punchy silence pocket).
  - 1.69s         : Exact "CLANG!" Impact Frame (frame 49 @ 1.691s, flash + shockwave).
                    Heavy saturated bass thunk + 15ms transient crack + pitched-down
                    metallic anvil ring extracted from gemini_generated_video_902bac74.mp4.
  - 1.98s         : Weapon Reveal Frame (frames 55-56 @ 1.935s-1.996s).
                    Studio acoustic treasure-chest reveal (hero_chest.mp3 @ 1.00x
                    original speed with a gentle -6.5 dB high-shelf @ 1.95 kHz
                    to tame upper bell sparkle while keeping crisp attack air).

Notes from source-asset inspection:
  - `gemini_generated_video_902bac74.mp4` contains TWO hammer strikes ~450ms apart:
      * Hit 1 (~1.574s): short damped steel thwack (highest raw peak, decays in ~65ms).
      * Hit 2 (~2.024s): sustained metallic anvil ring (~2040 Hz bell resonance).
    Extracting Hit 2 as the primary anvil ring (instead of slicing from the global
    peak) eliminates an accidental ~577ms delayed double-hit during the weapon reveal.
    A short, tight slice of Hit 1's steel attack can optionally be blended at t=0.

Quick tweak examples:
  python tools/generate_forge_sfx.py
  python tools/generate_forge_sfx.py --impact-t 1.69 --reveal-t 1.98 --anvil-pitch 0.74 --bass-drive 4.2
  python tools/generate_forge_sfx.py --chime-notes 1046.50,1318.51,1567.98,2093.00 --out-wav raw_sfx/forge_sfx/forge_sfx_v2.wav --out-mp4 raw_sfx/forge_sfx/forge_preview_v2.mp4
"""

from __future__ import annotations

import argparse
import math
import shutil
import subprocess
from dataclasses import dataclass
from fractions import Fraction
from pathlib import Path
from typing import Tuple

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, filtfilt, resample_poly, sosfiltfilt


# ---------------------------------------------------------------------------
# Configuration — tweak all creative & timing parameters here (or via CLI)
# ---------------------------------------------------------------------------

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_WORK_DIR = REPO_ROOT / "raw_sfx" / "forge_sfx"


@dataclass
class ForgeSFXConfig:
    # Paths
    anvil_video: Path = DEFAULT_WORK_DIR / "gemini_generated_video_902bac74.mp4"
    anim_video: Path = DEFAULT_WORK_DIR / "forge_animation_no_sfx.mp4"
    out_wav: Path = DEFAULT_WORK_DIR / "forge_sfx_v2.wav"
    out_mp4: Path = DEFAULT_WORK_DIR / "forge_preview_v2.mp4"
    ffmpeg_bin: str | None = None  # Auto-detects `ffmpeg` on PATH, else falls back to PyAV

    # Timeline & global audio
    sr: int = 44100
    duration: float = 4.23  # Matches forge_animation_no_sfx.mp4 (4.229s)
    impact_t: float = 1.69  # Exact "CLANG!" impact frame (frame 49 @ 1.691s)
    reveal_t: float = 1.98  # Exact weapon reveal pop (frames 55-56 @ 1.935s-1.996s)
    windup_gap_before_impact: float = 0.05  # Clean cut 50ms before impact
    seed: int = 42

    # Layer 1: Merge & Wind-up (0.00s -> impact_t - windup_gap)
    windup_gain: float = 0.45
    windup_level: float = 0.35
    windup_whoosh_lp_hz: float = 600.0
    windup_whoosh_mix: float = 0.25
    windup_hum_mix: float = 0.35
    windup_hum_start_hz: float = 55.0
    windup_hum_end_hz: float = 190.0  # Upper sweep reads clearly on mobile speakers
    windup_fade_in_sec: float = 0.025
    windup_fade_out_sec: float = 0.030

    # Layer 2a: Heavy Bass Thunk + 15ms Transient Crack (at impact_t)
    thunk_gain: float = 0.95
    thunk_duration_sec: float = 0.26
    thunk_start_hz: float = 160.0
    thunk_end_hz: float = 45.0
    thunk_pitch_tau: float = 0.035
    thunk_env_tau: float = 0.075
    thunk_drive: float = 3.5  # Soft-clip tanh creates 150-300Hz mobile harmonics
    thunk_tail_fade_sec: float = 0.045
    snap_duration_sec: float = 0.015
    snap_hp_hz: float = 1200.0
    snap_gain: float = 0.55

    # Layer 2b: Metallic Anvil Ring from source video (at impact_t)
    anvil_gain: float = 0.70
    anvil_pitch_factor: float = 0.77  # ~4.5 semitones down; tunes 2040Hz ring to ~1571Hz (G6)
    anvil_hp_hz: float = 350.0  # High-pass so it doesn't clash with the bass thunk
    anvil_ring_search_start_sec: float = 1.90  # Targets Hit 2 (pure metallic ring @ 2.024s)
    anvil_ring_duration_sec: float = 0.95
    anvil_preroll_sec: float = 0.002  # Tight onset lock (no flam against bass thunk)
    anvil_attack_blend: float = 0.25  # Subtle blend of Hit 1 steel strike (0..90ms only)
    anvil_attack_search_end_sec: float = 1.85
    anvil_attack_duration_sec: float = 0.095

    # Layer 3: Weapon Reveal (at reveal_t) — Option 3i: hero_chest.mp3 @ 1.00x + -6.5 dB high-shelf @ 1.95 kHz
    chime_gain: float = 0.58
    reveal_sample_path: Path | None = REPO_ROOT / "raw_sfx" / "audition" / "hero_chest.mp3"
    reveal_pitch_factor: float = 1.00
    reveal_max_dur_sec: float = 2.15
    reveal_shelf_hz: float = 1950.0
    reveal_shelf_db: float = -6.5  # Smooths piercing upper bells without muffling crisp attack
    chime_notes: Tuple[float, ...] = (392.00, 493.88, 587.33)  # Fallback synth triad (G4, B4, D5)
    chime_offsets: Tuple[float, ...] = (0.0, 0.065, 0.13)
    chime_harmonic2_mix: float = 0.30
    chime_harmonic2_tau: float = 0.05
    chime_harmonic3_mix: float = 0.10
    chime_harmonic3_tau: float = 0.02
    chime_attack_tau: float = 0.004
    chime_short_dur: float = 0.28
    chime_final_dur: float = 0.65
    chime_short_decay: float = 0.09
    chime_final_decay: float = 0.22
    chime_lp_hz: float = 2800.0

    # Master Bus
    master_drive: float = 1.15
    master_peak: float = 0.89  # ~ -1.01 dBFS headroom ceiling
    aac_bitrate: str = "192k"


# ---------------------------------------------------------------------------
# DSP Utilities
# ---------------------------------------------------------------------------

def highpass(sig: np.ndarray, cutoff: float, sr: int, order: int = 4) -> np.ndarray:
    b, a = butter(order, cutoff / (sr / 2.0), btype="high")
    return filtfilt(b, a, sig).astype(np.float64)


def lowpass(sig: np.ndarray, cutoff: float, sr: int, order: int = 4) -> np.ndarray:
    b, a = butter(order, cutoff / (sr / 2.0), btype="low")
    return filtfilt(b, a, sig).astype(np.float64)


def rbj_high_shelf_sos(sr: int, fc: float, gain_db: float, slope: float = 0.75) -> np.ndarray:
    """RBJ biquad high-shelf filter returned as SOS for zero-phase `sosfiltfilt`."""
    A = 10.0 ** (gain_db / 40.0)
    w0 = 2.0 * math.pi * fc / sr
    cw, sw = math.cos(w0), math.sin(w0)
    alpha = sw / 2.0 * math.sqrt((A + 1.0 / A) * (1.0 / slope - 1.0) + 2.0)
    sqA = 2.0 * math.sqrt(A) * alpha
    b0 = A * ((A + 1.0) + (A - 1.0) * cw + sqA)
    b1 = -2.0 * A * ((A - 1.0) + (A + 1.0) * cw)
    b2 = A * ((A + 1.0) + (A - 1.0) * cw - sqA)
    a0 = (A + 1.0) - (A - 1.0) * cw + sqA
    a1 = 2.0 * ((A - 1.0) - (A + 1.0) * cw)
    a2 = (A + 1.0) - (A - 1.0) * cw - sqA
    return np.array([[b0 / a0, b1 / a0, b2 / a0, 1.0, a1 / a0, a2 / a0]], dtype=np.float64)


def apply_cosine_fades(
    sig: np.ndarray, sr: int, fade_in_sec: float = 0.0, fade_out_sec: float = 0.0
) -> np.ndarray:
    out = sig.copy()
    n_in = min(len(out), int(round(fade_in_sec * sr)))
    if n_in > 1:
        out[:n_in] *= 0.5 * (1.0 - np.cos(np.linspace(0.0, np.pi, n_in)))
    n_out = min(len(out), int(round(fade_out_sec * sr)))
    if n_out > 1:
        out[-n_out:] *= 0.5 * (1.0 + np.cos(np.linspace(0.0, np.pi, n_out)))
    return out


def pitch_shift_resample(sig: np.ndarray, pitch_factor: float) -> np.ndarray:
    """Resample by 1 / pitch_factor using polyphase FIR filtering (no FFT wrap-around)."""
    if abs(pitch_factor - 1.0) < 1e-4:
        return sig.copy()
    ratio = Fraction(1.0 / pitch_factor).limit_denominator(256)
    return resample_poly(sig, ratio.numerator, ratio.denominator).astype(np.float64)


def find_onset_near_peak(
    sig: np.ndarray, sr: int, peak_idx: int, threshold_ratio: float = 0.05, lookback_sec: float = 0.06
) -> int:
    """Find the first sample exceeding `threshold_ratio * peak` just before `peak_idx`."""
    peak_val = float(np.abs(sig[peak_idx]))
    win_start = max(0, peak_idx - int(lookback_sec * sr))
    above = np.where(np.abs(sig[win_start : peak_idx + 1]) >= threshold_ratio * peak_val)[0]
    if len(above) == 0:
        return peak_idx
    return win_start + int(above[0])


# ---------------------------------------------------------------------------
# Media I/O (ffmpeg CLI with automatic PyAV fallback)
# ---------------------------------------------------------------------------

def resolve_ffmpeg(ffmpeg_bin: str | None) -> str | None:
    if ffmpeg_bin:
        return ffmpeg_bin if Path(ffmpeg_bin).exists() or shutil.which(ffmpeg_bin) else None
    return shutil.which("ffmpeg")


def decode_audio_mono(video_path: Path, sr: int, ffmpeg_bin: str | None = None) -> np.ndarray:
    """Extract mono float64 audio at `sr` Hz from a video/audio file."""
    ff = resolve_ffmpeg(ffmpeg_bin)
    if ff:
        tmp_wav = video_path.parent / "_temp_anvil_extract.wav"
        try:
            subprocess.run(
                [ff, "-y", "-i", str(video_path), "-vn", "-ac", "1", "-ar", str(sr), str(tmp_wav)],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            _, data = wavfile.read(str(tmp_wav))
            if data.dtype == np.int16:
                return data.astype(np.float64) / 32768.0
            if data.dtype == np.int32:
                return data.astype(np.float64) / 2147483648.0
            return data.astype(np.float64)
        finally:
            if tmp_wav.exists():
                tmp_wav.unlink()

    # Fallback: PyAV (full libavcodec/libswresample)
    import av

    chunks = []
    with av.open(str(video_path)) as container:
        resampler = av.AudioResampler(format="fltp", layout="mono", rate=sr)
        for frame in container.decode(audio=0):
            for rframe in resampler.resample(frame):
                chunks.append(rframe.to_ndarray()[0].astype(np.float64))
        for rframe in resampler.resample(None):
            chunks.append(rframe.to_ndarray()[0].astype(np.float64))
    return np.concatenate(chunks) if chunks else np.zeros(0, dtype=np.float64)


def mux_preview_mp4(
    anim_video: Path,
    wav_path: Path,
    out_mp4: Path,
    aac_bitrate: str = "192k",
    ffmpeg_bin: str | None = None,
) -> str:
    """Mux the synthesized WAV onto `anim_video` (video stream copy + AAC + faststart)."""
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    ff = resolve_ffmpeg(ffmpeg_bin)
    if ff:
        subprocess.run(
            [
                ff,
                "-y",
                "-i",
                str(anim_video),
                "-i",
                str(wav_path),
                "-map",
                "0:v:0",
                "-map",
                "1:a:0",
                "-c:v",
                "copy",
                "-c:a",
                "aac",
                "-b:a",
                aac_bitrate,
                "-movflags",
                "+faststart",
                "-shortest",
                str(out_mp4),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        return f"ffmpeg ({ff})"

    # Fallback: PyAV stream-copy H.264 video + AAC audio + faststart
    import av

    sr, pcm = wavfile.read(str(wav_path))
    if pcm.ndim > 1:
        pcm = pcm[:, 0]
    audio_f32 = pcm.astype(np.float32) / 32768.0
    bit_rate_int = int(aac_bitrate.lower().replace("k", "")) * 1000

    with (
        av.open(str(anim_video)) as in_v,
        av.open(str(out_mp4), mode="w", options={"movflags": "+faststart"}) as out_c,
    ):
        in_vstream = in_v.streams.video[0]
        video_dur_sec = (
            float(in_v.duration / av.time_base)
            if in_v.duration
            else len(audio_f32) / float(sr)
        )
        out_vstream = out_c.add_stream_from_template(in_vstream)
        out_astream = out_c.add_stream("aac", rate=sr, layout="mono")
        out_astream.codec_context.bit_rate = bit_rate_int

        # 1. Copy video packets untouched (zero re-encoding, exact timestamps)
        for packet in in_v.demux(in_vstream):
            if packet.dts is None:
                continue
            packet.stream = out_vstream
            out_c.mux(packet)

        # 2. Encode mono audio truncated cleanly to video duration (-shortest)
        max_samples = min(len(audio_f32), int(round(video_dur_sec * sr)))
        audio_clip = audio_f32[:max_samples]
        frame_size = out_astream.codec_context.frame_size or 1024
        pts = 0
        for start in range(0, len(audio_clip), frame_size):
            chunk = audio_clip[start : start + frame_size]
            if len(chunk) < frame_size:
                chunk = np.pad(chunk, (0, frame_size - len(chunk)))
            aframe = av.AudioFrame.from_ndarray(
                np.ascontiguousarray(chunk[np.newaxis, :]), format="fltp", layout="mono"
            )
            aframe.sample_rate = sr
            aframe.pts = pts
            pts += len(chunk)
            for packet in out_astream.encode(aframe):
                out_c.mux(packet)
        for packet in out_astream.encode(None):
            out_c.mux(packet)

    return f"PyAV ({av.__version__})"


# ---------------------------------------------------------------------------
# Modular Sound Layers
# ---------------------------------------------------------------------------

def extract_anvil_hit(cfg: ForgeSFXConfig) -> tuple[np.ndarray, dict]:
    """
    Extract the metallic anvil ring from `cfg.anvil_video`, pitch-shift it down
    for weight, and high-pass it so it clears the synthesized bass thunk.
    """
    sr = cfg.sr
    sig = decode_audio_mono(cfg.anvil_video, sr=sr, ffmpeg_bin=cfg.ffmpeg_bin)
    if len(sig) == 0:
        raise RuntimeError(f"No audio decoded from {cfg.anvil_video}")

    # Primary metallic ring (Hit 2 in gemini_generated_video_902bac74.mp4 @ ~2.024s)
    search_start = min(len(sig) - 1, int(cfg.anvil_ring_search_start_sec * sr))
    ring_region = sig[search_start:]
    if len(ring_region) < int(0.1 * sr):
        search_start = 0
        ring_region = sig

    ring_peak_rel = int(np.argmax(np.abs(ring_region)))
    ring_peak_idx = search_start + ring_peak_rel
    ring_onset_idx = find_onset_near_peak(sig, sr, ring_peak_idx, threshold_ratio=0.05)

    preroll = int(round(cfg.anvil_preroll_sec * sr))
    r_start = max(0, ring_onset_idx - preroll)
    r_end = min(len(sig), r_start + int(round(cfg.anvil_ring_duration_sec * sr)))
    ring = sig[r_start:r_end].copy()
    ring = apply_cosine_fades(ring, sr, fade_in_sec=0.001, fade_out_sec=0.080)
    ring = pitch_shift_resample(ring, cfg.anvil_pitch_factor)
    ring = highpass(ring, cfg.anvil_hp_hz, sr)
    ring = apply_cosine_fades(ring, sr, fade_in_sec=0.001, fade_out_sec=0.060)
    ring /= np.max(np.abs(ring)) + 1e-9

    info = {
        "ring_onset_sec": round(ring_onset_idx / sr, 4),
        "ring_peak_sec": round(ring_peak_idx / sr, 4),
        "ring_out_dur_sec": round(len(ring) / sr, 3),
        "attack_onset_sec": None,
    }

    # Optional short steel-strike crunch from Hit 1 (~1.574s, strictly < 100ms so no double-hit)
    if cfg.anvil_attack_blend > 0.0 and cfg.anvil_attack_search_end_sec > 0.0:
        atk_end_limit = min(len(sig), int(cfg.anvil_attack_search_end_sec * sr))
        if atk_end_limit > int(0.1 * sr):
            atk_peak_idx = int(np.argmax(np.abs(sig[:atk_end_limit])))
            atk_onset_idx = find_onset_near_peak(sig, sr, atk_peak_idx, threshold_ratio=0.05)
            a_start = max(0, atk_onset_idx - preroll)
            a_end = min(atk_end_limit, a_start + int(round(cfg.anvil_attack_duration_sec * sr)))
            atk = sig[a_start:a_end].copy()
            atk = apply_cosine_fades(atk, sr, fade_in_sec=0.001, fade_out_sec=0.035)
            atk = pitch_shift_resample(atk, cfg.anvil_pitch_factor)
            atk = highpass(atk, cfg.anvil_hp_hz, sr)
            atk = apply_cosine_fades(atk, sr, fade_in_sec=0.001, fade_out_sec=0.030)
            atk /= np.max(np.abs(atk)) + 1e-9

            n_blend = min(len(ring), len(atk))
            ring[:n_blend] += atk[:n_blend] * cfg.anvil_attack_blend
            ring /= np.max(np.abs(ring)) + 1e-9
            info["attack_onset_sec"] = round(atk_onset_idx / sr, 4)

    return ring, info


def make_windup(cfg: ForgeSFXConfig, rng: np.random.Generator) -> np.ndarray:
    """Subtle rising tension whoosh + warm pitch-swept hum that cuts cleanly before impact."""
    sr = cfg.sr
    length_sec = max(0.05, cfg.impact_t - cfg.windup_gap_before_impact)
    n = int(round(sr * length_sec))
    t = np.linspace(0.0, length_sec, n, endpoint=False)
    u = t / length_sec  # Normalized 0 -> 1

    # Filtered noise whoosh (normalized post-LPF so whoosh_mix is intuitive & audible)
    noise = rng.standard_normal(n)
    whoosh_raw = lowpass(noise, cfg.windup_whoosh_lp_hz, sr)
    whoosh_raw /= np.max(np.abs(whoosh_raw)) + 1e-9
    whoosh = whoosh_raw * (u ** 2.5)

    # Phase-accurate rising tension hum
    freq = cfg.windup_hum_start_hz + (cfg.windup_hum_end_hz - cfg.windup_hum_start_hz) * (u ** 2.0)
    phase = 2.0 * np.pi * np.cumsum(freq) / sr
    hum = np.sin(phase) * (u ** 2.0)

    sig = cfg.windup_whoosh_mix * whoosh + cfg.windup_hum_mix * hum
    sig = apply_cosine_fades(sig, sr, fade_in_sec=cfg.windup_fade_in_sec, fade_out_sec=cfg.windup_fade_out_sec)
    return sig * cfg.windup_level


def make_bass_thunk(cfg: ForgeSFXConfig, rng: np.random.Generator) -> np.ndarray:
    """Heavy pitch-dropping bass slam with tanh saturation + 15ms sharp transient crack."""
    sr = cfg.sr
    n = int(round(sr * cfg.thunk_duration_sec))
    t = np.linspace(0.0, cfg.thunk_duration_sec, n, endpoint=False)

    freq = cfg.thunk_end_hz + (cfg.thunk_start_hz - cfg.thunk_end_hz) * np.exp(-t / cfg.thunk_pitch_tau)
    phase = 2.0 * np.pi * np.cumsum(freq) / sr
    env = np.exp(-t / cfg.thunk_env_tau)
    raw = np.sin(phase) * env

    # Soft-clipping creates 150-350Hz upper harmonics that punch through mobile phone speakers
    saturated = np.tanh(raw * cfg.thunk_drive)
    saturated = apply_cosine_fades(saturated, sr, fade_in_sec=0.0005, fade_out_sec=cfg.thunk_tail_fade_sec)

    # 15ms crisp high-passed transient crack
    snap_len = int(round(cfg.snap_duration_sec * sr))
    snap = highpass(rng.standard_normal(snap_len), cfg.snap_hp_hz, sr)
    snap /= np.max(np.abs(snap)) + 1e-9
    snap *= np.exp(-np.linspace(0.0, 6.0, snap_len))

    saturated[:snap_len] += snap * cfg.snap_gain
    return saturated


def make_arcade_chime(cfg: ForgeSFXConfig) -> np.ndarray:
    """
    Weapon reveal sound: defaults to Option 3i (studio acoustic `hero_chest.mp3`
    trimmed cleanly to onset, 1.00x speed, with gentle zero-phase -6.5 dB high-shelf
    above 1.95 kHz). Falls back to warm synth triad if `reveal_sample_path` is None.
    """
    sr = cfg.sr
    if cfg.reveal_sample_path and Path(cfg.reveal_sample_path).exists():
        raw = decode_audio_mono(Path(cfg.reveal_sample_path), sr=sr, ffmpeg_bin=cfg.ffmpeg_bin)
        if len(raw) > 0:
            pk = float(np.max(np.abs(raw))) + 1e-9
            above = np.where(np.abs(raw) > 0.02 * pk)[0]
            start = max(0, int(above[0]) - int(0.001 * sr)) if len(above) else 0
            clip = raw[start : start + int(cfg.reveal_max_dur_sec * sr)].copy()
            clip = apply_cosine_fades(clip, sr, fade_in_sec=0.002, fade_out_sec=0.120)
            if abs(cfg.reveal_pitch_factor - 1.0) > 1e-4:
                clip = pitch_shift_resample(clip, cfg.reveal_pitch_factor)
            clip = clip[: int(cfg.reveal_max_dur_sec * sr)]
            if abs(cfg.reveal_shelf_db) > 0.05 and cfg.reveal_shelf_hz > 0:
                # sosfiltfilt passes twice -> half gain_db per pass for exact target dB
                sos = rbj_high_shelf_sos(sr, cfg.reveal_shelf_hz, cfg.reveal_shelf_db * 0.5, slope=0.75)
                clip = sosfiltfilt(sos, clip).astype(np.float64)
            clip = apply_cosine_fades(clip, sr, fade_in_sec=0.002, fade_out_sec=0.160)
            clip /= float(np.max(np.abs(clip))) + 1e-9
            return clip

    notes = cfg.chime_notes
    offsets = cfg.chime_offsets
    if len(notes) != len(offsets):
        raise ValueError("chime_notes and chime_offsets must have the same length")

    last_idx = len(notes) - 1
    total_sec = max(
        0.9,
        max(
            off + (cfg.chime_short_dur if i < last_idx else cfg.chime_final_dur)
            for i, off in enumerate(offsets)
        )
        + 0.05,
    )
    out = np.zeros(int(round(sr * total_sec)), dtype=np.float64)

    for i, (freq, off) in enumerate(zip(notes, offsets)):
        is_last = i == last_idx
        dur = cfg.chime_final_dur if is_last else cfg.chime_short_dur
        decay = cfg.chime_final_decay if is_last else cfg.chime_short_decay
        n = int(round(sr * dur))
        t = np.linspace(0.0, dur, n, endpoint=False)

        # Fundamental + gentle 2nd harmonic (warm) + tiny fast-decaying mallet click
        tone = (
            1.0 * np.sin(2.0 * np.pi * freq * t)
            + cfg.chime_harmonic2_mix
            * np.sin(2.0 * np.pi * (freq * 2.0) * t)
            * np.exp(-t / cfg.chime_harmonic2_tau)
            + cfg.chime_harmonic3_mix
            * np.sin(2.0 * np.pi * (freq * 3.0) * t)
            * np.exp(-t / cfg.chime_harmonic3_tau)
        )
        env = (1.0 - np.exp(-t / cfg.chime_attack_tau)) * np.exp(-t / decay)
        note_sig = apply_cosine_fades(tone * env, sr, fade_out_sec=0.025)

        start = int(round(off * sr))
        end = min(len(out), start + len(note_sig))
        out[start:end] += note_sig[: end - start]

    # Roll off harsh highs above 2.8kHz so it stays smooth on phone speakers
    if cfg.chime_lp_hz > 0.0:
        out = lowpass(out, cfg.chime_lp_hz, sr)
    out = apply_cosine_fades(out, sr, fade_in_sec=0.001, fade_out_sec=0.025)
    out /= np.max(np.abs(out)) + 1e-9
    return out


# ---------------------------------------------------------------------------
# Mix & Export Pipeline
# ---------------------------------------------------------------------------

def mix_layer(master: np.ndarray, layer: np.ndarray, start_sec: float, sr: int, gain: float = 1.0) -> None:
    start = int(round(start_sec * sr))
    if start >= len(master):
        return
    end = min(len(master), start + len(layer))
    master[start:end] += layer[: end - start] * gain


def db(val: float) -> float:
    return float(20.0 * np.log10(max(val, 1e-9)))


def render_forge_sfx(cfg: ForgeSFXConfig) -> dict:
    rng = np.random.default_rng(cfg.seed)
    sr = cfg.sr
    master = np.zeros(int(round(sr * cfg.duration)), dtype=np.float64)

    anvil, anvil_info = extract_anvil_hit(cfg)
    windup = make_windup(cfg, rng)
    thunk = make_bass_thunk(cfg, rng)
    chime = make_arcade_chime(cfg)

    mix_layer(master, windup, 0.0, sr, gain=cfg.windup_gain)
    mix_layer(master, thunk, cfg.impact_t, sr, gain=cfg.thunk_gain)
    mix_layer(master, anvil, cfg.impact_t, sr, gain=cfg.anvil_gain)
    mix_layer(master, chime, cfg.reveal_t, sr, gain=cfg.chime_gain)

    # Master soft-limiter & normalize to target peak ceiling (-1 dBFS default)
    master = np.tanh(master * cfg.master_drive)
    master = master / (np.max(np.abs(master)) + 1e-9) * cfg.master_peak
    master = apply_cosine_fades(master, sr, fade_out_sec=0.020)

    cfg.out_wav.parent.mkdir(parents=True, exist_ok=True)
    pcm16 = np.clip(np.round(master * 32767.0), -32768, 32767).astype(np.int16)
    wavfile.write(str(cfg.out_wav), sr, pcm16)

    mux_backend = mux_preview_mp4(
        anim_video=cfg.anim_video,
        wav_path=cfg.out_wav,
        out_mp4=cfg.out_mp4,
        aac_bitrate=cfg.aac_bitrate,
        ffmpeg_bin=cfg.ffmpeg_bin,
    )

    # Diagnostics for quick verification
    def seg_stats(t0: float, t1: float) -> tuple[float, float]:
        s = master[int(t0 * sr) : int(min(cfg.duration, t1) * sr)]
        if len(s) == 0:
            return -180.0, -180.0
        return db(float(np.max(np.abs(s)))), db(float(np.sqrt(np.mean(s ** 2))))

    return {
        "out_wav": cfg.out_wav,
        "out_mp4": cfg.out_mp4,
        "mux_backend": mux_backend,
        "anvil_info": anvil_info,
        "overall_peak_db": db(float(np.max(np.abs(master)))),
        "overall_rms_db": db(float(np.sqrt(np.mean(master ** 2)))),
        "windup_stats": seg_stats(0.0, cfg.impact_t - cfg.windup_gap_before_impact),
        "gap_stats": seg_stats(cfg.impact_t - cfg.windup_gap_before_impact, cfg.impact_t - 0.002),
        "impact_stats": seg_stats(cfg.impact_t, cfg.reveal_t),
        "reveal_stats": seg_stats(cfg.reveal_t, min(cfg.duration, cfg.reveal_t + 1.1)),
    }


def encode_audio_stem(
    sig: np.ndarray,
    sr: int,
    wav_path: Path,
    webm_path: Path,
    m4a_path: Path,
    ffmpeg_bin: str | None = None,
) -> str:
    """Write 16-bit PCM WAV + 48kHz mono Opus (.webm) and AAC (.m4a +faststart)."""
    wav_path.parent.mkdir(parents=True, exist_ok=True)
    webm_path.parent.mkdir(parents=True, exist_ok=True)
    m4a_path.parent.mkdir(parents=True, exist_ok=True)

    pcm16 = np.clip(np.round(sig * 32767.0), -32768, 32767).astype(np.int16)
    wavfile.write(str(wav_path), sr, pcm16)

    ff = resolve_ffmpeg(ffmpeg_bin)
    if ff:
        subprocess.run(
            [ff, "-y", "-i", str(wav_path), "-vn", "-c:a", "libopus", "-b:a", "64k", "-vbr", "on", "-ar", str(sr), "-ac", "1", str(webm_path)],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        subprocess.run(
            [ff, "-y", "-i", str(wav_path), "-vn", "-c:a", "aac", "-b:a", "96k", "-ar", str(sr), "-ac", "1", "-movflags", "+faststart", str(m4a_path)],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        return f"ffmpeg ({ff})"

    import av

    audio_f32 = (pcm16.astype(np.float32) / 32768.0)

    def _encode_one(out_path: Path, fmt: str, codec: str, bitrate: int, container_opts: dict | None = None) -> None:
        with av.open(str(out_path), mode="w", format=fmt, options=container_opts or {}) as out_c:
            stream = out_c.add_stream(codec, rate=sr, layout="mono")
            stream.codec_context.bit_rate = bitrate
            fsize = stream.codec_context.frame_size or (960 if codec == "libopus" else 1024)
            pts = 0
            for start in range(0, len(audio_f32), fsize):
                chunk = audio_f32[start : start + fsize]
                if len(chunk) < fsize:
                    chunk = np.pad(chunk, (0, fsize - len(chunk)))
                af = av.AudioFrame.from_ndarray(
                    np.ascontiguousarray(chunk[np.newaxis, :]), format="fltp", layout="mono"
                )
                af.sample_rate = sr
                af.pts = pts
                pts += len(chunk)
                for pkt in stream.encode(af):
                    out_c.mux(pkt)
            for pkt in stream.encode(None):
                out_c.mux(pkt)

    _encode_one(webm_path, "webm", "libopus", 64000)
    _encode_one(m4a_path, "ipod", "aac", 96000, {"movflags": "+faststart"})
    return f"PyAV ({av.__version__})"


def export_game_stems(
    cfg: ForgeSFXConfig,
    raw_dir: Path = REPO_ROOT / "raw_sfx",
    sfx_dir: Path = REPO_ROOT / "assets" / "audio" / "sfx",
    game_sr: int = 48000,
    game_impact_t: float = 1.66,
) -> dict:
    """
    Export the 3 modular gameplay stems (`forge_windup`, `forge_impact`, `forge_reveal`)
    at 48 kHz mono (.wav, .webm Opus, .m4a AAC +faststart) locked to playForgeAnimation().
    """
    from dataclasses import replace

    stem_cfg = replace(cfg, sr=game_sr, impact_t=game_impact_t)
    rng = np.random.default_rng(stem_cfg.seed)

    anvil, anvil_info = extract_anvil_hit(stem_cfg)
    windup = make_windup(stem_cfg, rng)
    thunk = make_bass_thunk(stem_cfg, rng)
    chime = make_arcade_chime(stem_cfg)

    # Combine thunk + anvil at exact v2 mix ratio, matching master soft-clip transfer
    impact_len = max(len(thunk), len(anvil))
    impact_raw = np.zeros(impact_len, dtype=np.float64)
    impact_raw[: len(thunk)] += thunk * stem_cfg.thunk_gain
    impact_raw[: len(anvil)] += anvil * stem_cfg.anvil_gain
    impact_sat = np.tanh(impact_raw * stem_cfg.master_drive)
    impact_ref_peak = float(np.max(np.abs(impact_sat))) + 1e-9

    windup_sat = np.tanh((windup * stem_cfg.windup_gain) * stem_cfg.master_drive)
    reveal_sat = np.tanh((chime * stem_cfg.chime_gain) * stem_cfg.master_drive)

    # Normalize each exported stem to target ceiling (-1.01 dBFS) for max Opus/AAC SNR
    # and compute exact linear ratios relative to impact so sfx.js reproduces v2 balance
    def norm_stem(x: np.ndarray, fade_out: float = 0.020) -> tuple[np.ndarray, float]:
        raw_pk = float(np.max(np.abs(x))) + 1e-9
        y = x / raw_pk * stem_cfg.master_peak
        y = apply_cosine_fades(y, game_sr, fade_out_sec=fade_out)
        return y, raw_pk / impact_ref_peak

    stems_data = {
        "forge_windup": norm_stem(windup_sat, fade_out=0.030),
        "forge_impact": norm_stem(impact_sat, fade_out=0.035),
        "forge_reveal": norm_stem(reveal_sat, fade_out=0.025),
    }

    report = {}
    backend = ""
    for name, (audio, rel_ratio) in stems_data.items():
        wav_p = raw_dir / f"{name}.wav"
        webm_p = sfx_dir / f"{name}.webm"
        m4a_p = sfx_dir / f"{name}.m4a"
        backend = encode_audio_stem(audio, game_sr, wav_p, webm_p, m4a_p, stem_cfg.ffmpeg_bin)
        report[name] = {
            "dur_sec": round(len(audio) / game_sr, 4),
            "rel_gain_vs_impact": round(rel_ratio, 4),
            "rel_db_vs_impact": round(db(rel_ratio), 2),
            "webm_kb": round(webm_p.stat().st_size / 1024.0, 1),
            "m4a_kb": round(m4a_p.stat().st_size / 1024.0, 1),
        }

    return {"backend": backend, "sr": game_sr, "anvil_info": anvil_info, "stems": report}


def parse_args() -> tuple[ForgeSFXConfig, bool, float]:
    defaults = ForgeSFXConfig()
    p = argparse.ArgumentParser(description="Generate modular Forge SFX WAV and muxed preview MP4.")
    p.add_argument("--anvil-video", type=Path, default=defaults.anvil_video)
    p.add_argument("--anim-video", type=Path, default=defaults.anim_video)
    p.add_argument("--out-wav", type=Path, default=defaults.out_wav)
    p.add_argument("--out-mp4", type=Path, default=defaults.out_mp4)
    p.add_argument("--ffmpeg", type=str, default=None, help="Optional path to ffmpeg executable")

    p.add_argument("--duration", type=float, default=defaults.duration)
    p.add_argument("--impact-t", type=float, default=defaults.impact_t)
    p.add_argument("--reveal-t", type=float, default=defaults.reveal_t)
    p.add_argument("--windup-gap", type=float, default=defaults.windup_gap_before_impact)
    p.add_argument("--seed", type=int, default=defaults.seed)

    p.add_argument("--windup-gain", type=float, default=defaults.windup_gain)
    p.add_argument("--thunk-gain", type=float, default=defaults.thunk_gain)
    p.add_argument("--bass-drive", type=float, default=defaults.thunk_drive)
    p.add_argument("--snap-gain", type=float, default=defaults.snap_gain)

    p.add_argument("--anvil-gain", type=float, default=defaults.anvil_gain)
    p.add_argument("--anvil-pitch", type=float, default=defaults.anvil_pitch_factor)
    p.add_argument("--anvil-hp", type=float, default=defaults.anvil_hp_hz)
    p.add_argument("--anvil-attack-blend", type=float, default=defaults.anvil_attack_blend)

    p.add_argument("--chime-gain", type=float, default=defaults.chime_gain)
    p.add_argument("--chime-lp", type=float, default=defaults.chime_lp_hz)
    p.add_argument(
        "--chime-notes",
        type=str,
        default=",".join(f"{n:.2f}" for n in defaults.chime_notes),
        help="Comma-separated frequencies in Hz (e.g. 392.00,493.88,587.33)",
    )
    p.add_argument(
        "--chime-offsets",
        type=str,
        default=None,
        help="Comma-separated note onset offsets in seconds (defaults to 65ms steps)",
    )
    p.add_argument(
        "--export-stems",
        action="store_true",
        help="Also export 48kHz gameplay stems (forge_windup, forge_impact, forge_reveal) to raw_sfx/ and assets/audio/sfx/",
    )
    p.add_argument(
        "--game-impact-t",
        type=float,
        default=1.66,
        help="Normal-forge gameplay slamImpactT in seconds for stem export (default 1.66s)",
    )
    args = p.parse_args()

    notes = tuple(float(x.strip()) for x in args.chime_notes.split(",") if x.strip())
    if args.chime_offsets:
        offsets = tuple(float(x.strip()) for x in args.chime_offsets.split(",") if x.strip())
    elif len(notes) == len(defaults.chime_offsets):
        offsets = defaults.chime_offsets
    else:
        offsets = tuple(round(0.065 * i, 4) for i in range(len(notes)))

    cfg = ForgeSFXConfig(
        anvil_video=args.anvil_video,
        anim_video=args.anim_video,
        out_wav=args.out_wav,
        out_mp4=args.out_mp4,
        ffmpeg_bin=args.ffmpeg,
        duration=args.duration,
        impact_t=args.impact_t,
        reveal_t=args.reveal_t,
        windup_gap_before_impact=args.windup_gap,
        seed=args.seed,
        windup_gain=args.windup_gain,
        thunk_gain=args.thunk_gain,
        thunk_drive=args.bass_drive,
        snap_gain=args.snap_gain,
        anvil_gain=args.anvil_gain,
        anvil_pitch_factor=args.anvil_pitch,
        anvil_hp_hz=args.anvil_hp,
        anvil_attack_blend=args.anvil_attack_blend,
        chime_gain=args.chime_gain,
        chime_lp_hz=args.chime_lp,
        chime_notes=notes,
        chime_offsets=offsets,
    )
    return cfg, bool(args.export_stems), float(args.game_impact_t)


def main() -> None:
    cfg, do_export_stems, game_impact_t = parse_args()
    res = render_forge_sfx(cfg)
    ai = res["anvil_info"]
    print(f"Generated WAV : {res['out_wav']}")
    print(f"Generated MP4 : {res['out_mp4']}  [muxer: {res['mux_backend']}]")
    print(
        f"Timeline      : windup 0.00s->{cfg.impact_t - cfg.windup_gap_before_impact:.2f}s | "
        f"impact {cfg.impact_t:.2f}s | reveal {cfg.reveal_t:.2f}s | total {cfg.duration:.2f}s"
    )
    print(
        f"Anvil extract : ring onset={ai['ring_onset_sec']}s (peak={ai['ring_peak_sec']}s, "
        f"out_dur={ai['ring_out_dur_sec']}s), attack onset={ai['attack_onset_sec']}s, "
        f"pitch={cfg.anvil_pitch_factor}x, hp={cfg.anvil_hp_hz}Hz"
    )
    print(
        f"Levels        : peak={res['overall_peak_db']:.2f} dBFS | rms={res['overall_rms_db']:.2f} dBFS"
    )
    print(
        f"Segments (pk/rms dBFS): "
        f"windup={res['windup_stats'][0]:.1f}/{res['windup_stats'][1]:.1f} | "
        f"pre-impact gap={res['gap_stats'][0]:.1f}/{res['gap_stats'][1]:.1f} | "
        f"impact={res['impact_stats'][0]:.1f}/{res['impact_stats'][1]:.1f} | "
        f"reveal={res['reveal_stats'][0]:.1f}/{res['reveal_stats'][1]:.1f}"
    )
    if do_export_stems:
        st = export_game_stems(cfg, game_impact_t=game_impact_t)
        print(f"\nExported gameplay stems ({st['sr']} Hz mono, {st['backend']}):")
        for name, info in st["stems"].items():
            print(
                f"  {name:14s}: dur={info['dur_sec']:.3f}s | rel_vs_impact={info['rel_gain_vs_impact']:.3f} "
                f"({info['rel_db_vs_impact']:+.1f} dB) | webm={info['webm_kb']} KB | m4a={info['m4a_kb']} KB"
            )


if __name__ == "__main__":
    main()
