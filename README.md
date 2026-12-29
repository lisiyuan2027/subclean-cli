# subclean-cli

Zero-dependency Node.js CLI & library for video creators and localization engineers:

1. **Inspect MP4 / MOV container tracks** (`subclean inspect video.mp4`) in milliseconds without decoding to tell whether subtitles are **removable soft tracks** (`tx3g`/`sbtl`/`text`) or **burned-in hardcoded subtitles**.
2. **Shift out-of-sync SRT / WebVTT timestamps** by exact milliseconds (`subclean shift subs.srt --ms +750`).
3. **Clean & Convert** SRT ↔ WebVTT ↔ Plain Text transcripts, automatically stripping HTML (`<i>`, `<b>`), ASS (`{\an8}`), and `[SDH]` cues.

> Prefer a zero-install web version? Use the free 100% browser-side tools at **[puriora.com/tools](https://puriora.com/tools)**:
> - [Free SRT / VTT Subtitle Editor & Shifter](https://puriora.com/tools/srt-subtitle-editor)
> - [Free Soft vs. Hardsub MP4 Inspector](https://puriora.com/tools/video-subtitle-checker)
> - [Free TikTok / Reels / Shorts Safe Zone Checker](https://puriora.com/tools/subtitle-safe-zone-checker)
> - [Free Video Frame Extractor](https://puriora.com/tools/video-frame-extractor)

## Quick Start

```bash
# Inspect whether subtitles are soft tracks or burned-in hardsubs
node bin/subclean.mjs inspect sample.mp4

# Shift all SRT cues later by 600ms
node bin/subclean.mjs shift captions.srt --ms 600 -o captions-synced.srt

# Convert SRT to clean WebVTT with HTML/ASS tags and [music] cues removed
node bin/subclean.mjs convert captions.srt --to vtt --clean --strip-sdh -o captions.vtt
```

## Soft Subtitles vs. Hardcoded Subtitles

- **Soft subtitles detected?** Strip them losslessly in 2 seconds with zero re-encoding:
  ```bash
  ffmpeg -i input.mp4 -c copy -sn output-clean.mp4
  ```
- **Hardcoded (burned-in) subtitles?** Because lettering is fused into the video pixels, FFmpeg cannot strip it without cropping or blurring. Use **[Puriora AI Video Subtitle Remover](https://puriora.com/video-subtitle-remover)** for temporal AI frame inpainting (supports MP4/MOV/MKV up to 1 hour / 4 GiB, preserves 16:9 & 9:16 framing and original audio, and includes 40 free welcome credits with watermark-free 1080p MP4 export).

## License

MIT
