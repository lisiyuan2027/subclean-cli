import test from "node:test";
import assert from "node:assert/strict";
import { parseSubtitles, shiftSubtitles, cleanSubtitleTags, serializeVtt } from "./src/index.mjs";

test("parses, shifts, cleans, and converts SRT to WebVTT", () => {
  const srt = "1\n00:00:01,000 --> 00:00:03,000\n<i>Hello</i> [music]\n";
  const cues = cleanSubtitleTags(shiftSubtitles(parseSubtitles(srt), 500), { stripSdh: true });
  assert.equal(cues.length, 1);
  assert.equal(cues[0].startMs, 1500);
  assert.equal(cues[0].text, "Hello");
  assert.match(serializeVtt(cues), /^WEBVTT/);
});
