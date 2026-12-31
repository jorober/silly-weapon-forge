#!/usr/bin/env node
/* ============================================================================
   SILLY WEAPON FORGE - AUDIO MASTERING CLI (Stage 3 Pipeline)
   Trims, wraps reverb/cymbal tail for seamless loops, applies mobile EQ +
   2-pass EBU R128 loudness normalization, and exports .webm (Opus) + .m4a (AAC).
   ============================================================================ */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

function parseArgs(argv) {
  const out = {
    ffmpeg: "ffmpeg",
    inFile: "",
    outBase: "",
    start: 0,
    duration: 0,
    full: false,
    sfx: false,
    mono: false,
    tail: 0.6,
    tailSet: false,
    lufs: -16,
    lufsSet: false,
    tp: -1.0,
    tpSet: false,
    lra: 9,
    eqFreq: 3200,
    eqGain: 0,
    fadeIn: 0.008,
    fadeInSet: false,
    fadeOut: 0.008,
    fadeOutSet: false
  };

  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) throw new Error("Missing value for " + a);
      return argv[++i];
    };
    switch (a) {
      case "--ffmpeg": out.ffmpeg = next(); break;
      case "--in": out.inFile = next(); break;
      case "--out-base": out.outBase = next(); break;
      case "--start": out.start = Number(next()); break;
      case "--duration": out.duration = Number(next()); break;
      case "--full": out.full = true; break;
      case "--sfx": out.sfx = true; break;
      case "--mono": out.mono = true; break;
      case "--tail": out.tail = Number(next()); out.tailSet = true; break;
      case "--lufs": out.lufs = Number(next()); out.lufsSet = true; break;
      case "--tp": out.tp = Number(next()); out.tpSet = true; break;
      case "--lra": out.lra = Number(next()); break;
      case "--eq-freq": out.eqFreq = Number(next()); break;
      case "--eq-gain": out.eqGain = Number(next()); break;
      case "--fade-in": out.fadeIn = Number(next()); out.fadeInSet = true; break;
      case "--fade-out": out.fadeOut = Number(next()); out.fadeOutSet = true; break;
      default:
        throw new Error("Unknown argument: " + a);
    }
  }

  if (!out.inFile || !out.outBase || (!out.full && !out.sfx && !(out.duration > 0))) {
    throw new Error(
      "Usage: node tools/master_audio.mjs --in <file> --out-base <path> [--start <sec>] (--duration <sec> | --full | --sfx) " +
      "[--mono] [--ffmpeg <path>] [--tail <sec>] [--lufs <target>] [--tp <dbtp>] [--lra <lu>] [--eq-freq <hz>] [--eq-gain <db>] " +
      "[--fade-in <sec>] [--fade-out <sec>]"
    );
  }
  if (out.sfx) {
    if (!out.lufsSet) out.lufs = -14;
    if (!out.tpSet) out.tp = -1.0;
    if (!out.tailSet) out.tail = 0;
    if (!out.fadeInSet) out.fadeIn = 0.001;
    if (!out.fadeOutSet) out.fadeOut = 0.012;
  } else if (out.full) {
    if (!out.tailSet) out.tail = 0;
    if (!out.fadeOutSet) out.fadeOut = 0.25;
  }
  return out;
}

function probeDurationSec(ffmpeg, inFile) {
  const res = spawnSync(ffmpeg, ["-hide_banner", "-i", inFile], {
    encoding: "utf8",
    maxBuffer: 8 * 1024 * 1024
  });
  if (res.error) {
    throw new Error("probe duration failed to spawn: " + res.error.message);
  }
  const text = (res.stderr || "") + "\n" + (res.stdout || "");
  const m = text.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!m) {
    throw new Error("Could not parse Duration from ffmpeg output:\n" + text.slice(-1200));
  }
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

function runFfmpeg(ffmpeg, args, label) {
  const res = spawnSync(ffmpeg, args, {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024
  });
  if (res.error) {
    throw new Error(label + " failed to spawn: " + res.error.message);
  }
  if (res.status !== 0) {
    throw new Error(label + " exited " + res.status + ":\n" + (res.stderr || res.stdout));
  }
  return res.stderr || "";
}

function renderPreMasterWav(opts, tmpPreWav) {
  const chLayout = opts.mono ? "mono" : "stereo";
  const chCount = opts.mono ? "1" : "2";
  const eq = opts.eqGain !== 0
    ? `,equalizer=f=${opts.eqFreq}:t=q:w=1.2:g=${opts.eqGain}`
    : "";

  if (opts.tail > 0) {
    const fiNum = opts.sfx ? Math.max(0, Math.min(opts.duration * 0.45, opts.fadeIn)) : Math.max(0.002, opts.fadeIn);
    const foNum = opts.sfx ? Math.max(0, Math.min(opts.duration * 0.45, opts.fadeOut)) : Math.max(0.002, opts.fadeOut);
    const fi = Math.max(0.0005, fiNum).toFixed(6);
    const fo = Math.max(0.0005, foNum).toFixed(6);
    const foStart = Math.max(0, opts.duration - foNum).toFixed(6);
    const tailStart = (opts.start + opts.duration).toFixed(6);
    const fadeChain = (fiNum > 0 ? `,afade=t=in:st=0:d=${fi}` : "") + (foNum > 0 ? `,afade=t=out:st=${foStart}:d=${fo}` : "");
    const filter =
      `[0:a]aformat=sample_rates=48000:channel_layouts=${chLayout}${fadeChain}[main];` +
      `[1:a]aformat=sample_rates=48000:channel_layouts=${chLayout},` +
      `afade=t=out:st=0:d=${opts.tail.toFixed(6)}:curve=tri[tail];` +
      `[main][tail]amix=inputs=2:duration=first:normalize=0,highpass=f=35${eq}[out]`;
    runFfmpeg(
      opts.ffmpeg,
      [
        "-hide_banner", "-y",
        "-ss", opts.start.toFixed(6), "-t", opts.duration.toFixed(6), "-i", opts.inFile,
        "-ss", tailStart, "-t", opts.tail.toFixed(6), "-i", opts.inFile,
        "-vn", "-filter_complex", filter, "-map", "[out]",
        "-ar", "48000", "-ac", chCount, "-c:a", "pcm_s24le", tmpPreWav
      ],
      "pre-master trim & tail wrap"
    );
  } else {
    const fiNum = opts.sfx ? Math.max(0, Math.min(opts.duration * 0.45, opts.fadeIn)) : Math.max(0.002, opts.fadeIn);
    const foNum = opts.sfx ? Math.max(0, Math.min(opts.duration * 0.45, opts.fadeOut)) : Math.max(0.005, opts.fadeOut);
    const fiS = Math.max(0.0005, fiNum).toFixed(6);
    const foS = Math.max(0.0005, foNum).toFixed(6);
    const foStartS = Math.max(0, opts.duration - foNum).toFixed(6);
    const fadeChain = (fiNum > 0 ? `,afade=t=in:st=0:d=${fiS}` : "") + (foNum > 0 ? `,afade=t=out:st=${foStartS}:d=${foS}` : "");
    const filter =
      `aformat=sample_rates=48000:channel_layouts=${chLayout}${fadeChain},highpass=f=35${eq}`;
    runFfmpeg(
      opts.ffmpeg,
      [
        "-hide_banner", "-y",
        "-ss", opts.start.toFixed(6), "-t", opts.duration.toFixed(6), "-i", opts.inFile,
        "-vn", "-af", filter,
        "-ar", "48000", "-ac", chCount, "-c:a", "pcm_s24le", tmpPreWav
      ],
      "pre-master trim"
    );
  }
}

function measureShortClipGainDb(ffmpeg, wavFile, targetLufs, targetTp) {
  const stderr = runFfmpeg(
    ffmpeg,
    ["-hide_banner", "-y", "-i", wavFile, "-vn", "-af", "volumedetect", "-f", "null", "-"],
    "short-sfx volumedetect"
  );
  const meanM = stderr.match(/mean_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/);
  const maxM = stderr.match(/max_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/);
  if (!meanM || !maxM) return 0;
  const meanDb = Number(meanM[1]);
  const maxDb = Number(maxM[1]);
  if (!Number.isFinite(meanDb) || !Number.isFinite(maxDb) || maxDb <= -80) return 0;
  const desiredByLoudness = targetLufs - meanDb;
  const maxAllowedByPeak = targetTp - maxDb;
  return Math.max(-24, Math.min(24, Math.min(desiredByLoudness, maxAllowedByPeak)));
}

function parseLoudnormJson(stderr) {
  const m = stderr.match(/\{\s*"input_i"[\s\S]*?\}/);
  if (!m) {
    throw new Error("Could not parse loudnorm JSON from ffmpeg stderr:\n" + stderr.slice(-1500));
  }
  return JSON.parse(m[0]);
}

function main() {
  const opts = parseArgs(process.argv);
  if ((opts.full || opts.sfx) && !(opts.duration > 0)) {
    const totalSec = probeDurationSec(opts.ffmpeg, opts.inFile);
    const minDur = opts.sfx ? 0.02 : 0.1;
    opts.duration = Math.max(minDur, totalSec - opts.start);
    const modeLabel = opts.sfx ? "SFX mode" : "Full-track mode";
    console.log(`${modeLabel} [${path.basename(opts.outBase)}]: total=${totalSec.toFixed(3)}s, start=${opts.start.toFixed(3)}s -> duration=${opts.duration.toFixed(3)}s (tail=${opts.tail}s, lufs=${opts.lufs}, tp=${opts.tp}, mono=${opts.mono})`);
  }
  const outDir = path.dirname(path.resolve(opts.outBase));
  fs.mkdirSync(outDir, { recursive: true });

  const chCount = opts.mono ? "1" : "2";
  const opusBitrate = opts.mono ? "64k" : "96k";
  const aacBitrate = opts.mono ? "96k" : "128k";
  const tmpPreWav = `${opts.outBase}.tmp_pre.wav`;
  const tmpWav = `${opts.outBase}.tmp_master.wav`;
  const lnBase = `loudnorm=I=${opts.lufs}:TP=${opts.tp}:LRA=${opts.lra}`;

  try {
    renderPreMasterWav(opts, tmpPreWav);

    // Pass 1: measure integrated loudness, true peak, LRA, threshold on clean pre-master WAV
    const pass1Stderr = runFfmpeg(
      opts.ffmpeg,
      ["-hide_banner", "-y", "-i", tmpPreWav, "-vn", "-af", `${lnBase}:print_format=json`, "-f", "null", "-"],
      "loudnorm pass 1"
    );
    const stats = parseLoudnormJson(pass1Stderr);
    console.log(`Pass 1 [${path.basename(opts.outBase)}]: input_i=${stats.input_i} LUFS, input_tp=${stats.input_tp} dBTP, input_lra=${stats.input_lra}, target_offset=${stats.target_offset}`);

    // Pass 2: render exact linear-normalized 48kHz WAV intermediary (with short-clip fallback for <400ms SFX)
    const measuredI = Number(stats.input_i);
    const useLinear = Number.isFinite(measuredI) && measuredI > -70 && Number.isFinite(Number(stats.target_offset));
    let pass2Filter;
    if (useLinear) {
      pass2Filter = `${lnBase}:measured_I=${stats.input_i}:measured_TP=${stats.input_tp}:measured_LRA=${stats.input_lra}:measured_thresh=${stats.input_thresh}:offset=${stats.target_offset}:linear=true:print_format=summary`;
    } else if (opts.sfx) {
      const gainDb = measureShortClipGainDb(opts.ffmpeg, tmpPreWav, opts.lufs, opts.tp);
      console.log(`Short-SFX linear fallback [${path.basename(opts.outBase)}]: gain=${gainDb.toFixed(2)} dB`);
      pass2Filter = `volume=${gainDb.toFixed(4)}dB`;
    } else {
      pass2Filter = `${lnBase}:print_format=summary`;
    }

    runFfmpeg(
      opts.ffmpeg,
      ["-hide_banner", "-y", "-i", tmpPreWav, "-vn", "-af", pass2Filter, "-ar", "48000", "-ac", chCount, "-c:a", "pcm_s24le", tmpWav],
      "loudnorm pass 2"
    );

    const webmPath = `${opts.outBase}.webm`;
    const m4aPath = `${opts.outBase}.m4a`;

    runFfmpeg(
      opts.ffmpeg,
      ["-hide_banner", "-y", "-i", tmpWav, "-vn", "-c:a", "libopus", "-b:a", opusBitrate, "-vbr", "on", "-ar", "48000", "-ac", chCount, webmPath],
      "encode webm/opus"
    );
    runFfmpeg(
      opts.ffmpeg,
      ["-hide_banner", "-y", "-i", tmpWav, "-vn", "-c:a", "aac", "-b:a", aacBitrate, "-ar", "48000", "-ac", chCount, "-movflags", "+faststart", m4aPath],
      "encode m4a/aac"
    );

    const webmSize = (fs.statSync(webmPath).size / 1024).toFixed(1);
    const m4aSize = (fs.statSync(m4aPath).size / 1024).toFixed(1);
    console.log(`Exported: ${path.basename(webmPath)} (${webmSize} KB), ${path.basename(m4aPath)} (${m4aSize} KB)`);
  } finally {
    if (fs.existsSync(tmpPreWav)) fs.unlinkSync(tmpPreWav);
    if (fs.existsSync(tmpWav)) fs.unlinkSync(tmpWav);
  }
}

main();
