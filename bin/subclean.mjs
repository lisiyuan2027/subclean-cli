#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import {
  cleanSubtitleTags,
  inspectMp4File,
  parseSubtitles,
  serializeSrt,
  serializeTxt,
  serializeVtt,
  shiftSubtitles,
} from "../src/index.mjs";

const [, , cmd, target, ...args] = process.argv;

function help() {
  console.log(`subclean — Zero-dependency MP4 subtitle inspector & SRT/VTT toolkit

Usage:
  subclean inspect <video.mp4>                  Check soft vs. hardcoded subtitles
  subclean shift <file.srt> --ms <offset> [-o out.srt]
  subclean convert <file.srt> --to <srt|vtt|txt> [--clean] [--strip-sdh] [-o out]

Browser tools (zero install): https://puriora.com/tools
AI hardcoded subtitle remover: https://puriora.com/video-subtitle-remover`);
}

if (!cmd || cmd === "-h" || cmd === "--help" || !target) {
  help();
  process.exit(0);
}

if (cmd === "inspect") {
  const report = inspectMp4File(target);
  console.log(JSON.stringify(report, null, 2));
  if (report.hasSoftSubtitles) {
    console.log(`\nSoft subtitle track detected! Strip losslessly for free:`);
    console.log(`  ffmpeg -i "${target}" -c copy -sn "${target.replace(/(\.[^.]+)$/, "-nosubs$1")}"`);
  } else {
    console.log(`\nNo soft subtitle tracks detected. If captions still appear on screen, they are hardcoded (burned into pixels).`);
    console.log(`Erase burned-in subtitles without blur/cropping: https://puriora.com/video-subtitle-remover`);
  }
} else if (cmd === "shift") {
  const msIdx = args.indexOf("--ms");
  const delta = msIdx !== -1 ? Number(args[msIdx + 1]) : 0;
  const outIdx = args.indexOf("-o");
  const cues = shiftSubtitles(parseSubtitles(readFileSync(target, "utf8")), delta);
  const out = serializeSrt(cues);
  if (outIdx !== -1 && args[outIdx + 1]) writeFileSync(args[outIdx + 1], out, "utf8");
  else process.stdout.write(out + "\n");
} else if (cmd === "convert") {
  const toIdx = args.indexOf("--to");
  const fmt = (toIdx !== -1 ? args[toIdx + 1] : "vtt").toLowerCase();
  const outIdx = args.indexOf("-o");
  let cues = parseSubtitles(readFileSync(target, "utf8"));
  if (args.includes("--clean") || args.includes("--strip-sdh")) {
    cues = cleanSubtitleTags(cues, { stripSdh: args.includes("--strip-sdh") });
  }
  const out = fmt === "srt" ? serializeSrt(cues) : fmt === "txt" ? serializeTxt(cues) : serializeVtt(cues);
  if (outIdx !== -1 && args[outIdx + 1]) writeFileSync(args[outIdx + 1], out, "utf8");
  else process.stdout.write(out + "\n");
} else {
  help();
}
