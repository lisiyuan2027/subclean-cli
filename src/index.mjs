import { openSync, readSync, statSync, closeSync } from "node:fs";

export function parseTimestampToMs(raw) {
  const clean = raw.trim().replace(",", ".");
  const parts = clean.split(":");
  let h = 0, m = 0, s = 0;
  if (parts.length === 3) {
    h = Number(parts[0]) || 0;
    m = Number(parts[1]) || 0;
    s = Number(parts[2]) || 0;
  } else if (parts.length === 2) {
    m = Number(parts[0]) || 0;
    s = Number(parts[1]) || 0;
  } else {
    s = Number(parts[0]) || 0;
  }
  return Math.max(0, Math.round((h * 3600 + m * 60 + s) * 1000));
}

export function formatMs(ms, sep = ",") {
  const safe = Math.max(0, Math.round(ms));
  const h = Math.floor(safe / 3600000);
  const m = Math.floor((safe % 3600000) / 60000);
  const s = Math.floor((safe % 60000) / 1000);
  const rem = safe % 1000;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}${sep}${String(rem).padStart(3, "0")}`;
}

export function parseSubtitles(input) {
  const normalized = input
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .replace(/^WEBVTT[^\n]*\n+/i, "")
    .trim();
  if (!normalized) return [];
  const cues = [];
  for (const block of normalized.split(/\n{2,}/)) {
    const lines = block.split("\n").map((l) => l.trimEnd());
    const idx = lines.findIndex((l) => l.includes("-->"));
    if (idx === -1) continue;
    const [startRaw, endRaw] = lines[idx].split("-->");
    const endToken = endRaw.trim().split(/\s+/)[0] || endRaw.trim();
    cues.push({
      index: cues.length + 1,
      startMs: parseTimestampToMs(startRaw),
      endMs: parseTimestampToMs(endToken),
      text: lines.slice(idx + 1).join("\n").trim(),
    });
  }
  return cues;
}

export function shiftSubtitles(cues, deltaMs) {
  return cues.map((cue) => ({
    ...cue,
    startMs: Math.max(0, cue.startMs + deltaMs),
    endMs: Math.max(100, cue.endMs + deltaMs),
  }));
}

export function cleanSubtitleTags(cues, { stripSdh = false } = {}) {
  return cues
    .map((cue) => {
      let text = cue.text.replace(/<[^>]+>/g, "").replace(/\{\\[^}]+\}/g, "");
      if (stripSdh) text = text.replace(/\[[^\]]*\]/g, "").replace(/\([^)]*\)/g, "");
      return { ...cue, text: text.replace(/\s{2,}/g, " ").trim() };
    })
    .filter((cue) => cue.text.length > 0);
}

export function serializeSrt(cues) {
  return cues
    .map((c, i) => `${i + 1}\n${formatMs(c.startMs, ",")} --> ${formatMs(c.endMs, ",")}\n${c.text}`)
    .join("\n\n");
}

export function serializeVtt(cues) {
  return (
    "WEBVTT\n\n" +
    cues
      .map((c, i) => `${i + 1}\n${formatMs(c.startMs, ".")} --> ${formatMs(c.endMs, ".")}\n${c.text}`)
      .join("\n\n")
  );
}

export function serializeTxt(cues) {
  return cues.map((c) => c.text).join("\n");
}

export function inspectMp4File(filePath) {
  const size = statSync(filePath).size;
  const fd = openSync(filePath, "r");
  const decoder = new TextDecoder();
  const tracks = [];
  let brand = "unknown";

  const readRange = (offset, length) => {
    const buf = Buffer.alloc(length);
    const bytesRead = readSync(fd, buf, 0, length, offset);
    return buf.subarray(0, bytesRead);
  };

  const scanMoov = (moov) => {
    const view = new DataView(moov.buffer, moov.byteOffset, moov.byteLength);
    const walk = (start, end) => {
      for (let at = start; at + 8 <= end; ) {
        let boxSize = view.getUint32(at);
        let hdr = 8;
        if (boxSize === 1 && at + 16 <= end) {
          boxSize = Number(view.getBigUint64(at + 8));
          hdr = 16;
        } else if (boxSize === 0) {
          boxSize = end - at;
        }
        if (boxSize < hdr || at + boxSize > end) break;
        const type = decoder.decode(moov.subarray(at + 4, at + 8));
        if (type === "hdlr" && at + hdr + 12 <= at + boxSize) {
          const handler = decoder.decode(moov.subarray(at + hdr + 8, at + hdr + 12));
          const kind =
            handler === "vide"
              ? "video"
              : handler === "soun"
                ? "audio"
                : ["sbtl", "text", "subt", "clcp", "tx3g"].includes(handler)
                  ? "subtitle"
                  : "other";
          tracks.push({ handler, kind });
        } else if (["trak", "mdia", "minf"].includes(type)) {
          walk(at + hdr, at + boxSize);
        }
        at += boxSize;
      }
    };
    walk(0, moov.byteLength);
  };

  try {
    let at = 0;
    let boxes = 0;
    while (at + 8 <= size && boxes++ < 256) {
      const hdr = readRange(at, 16);
      if (hdr.byteLength < 8) break;
      const view = new DataView(hdr.buffer, hdr.byteOffset, hdr.byteLength);
      let boxSize = view.getUint32(0);
      let headerLen = 8;
      if (boxSize === 1 && hdr.byteLength >= 16) {
        boxSize = Number(view.getBigUint64(8));
        headerLen = 16;
      } else if (boxSize === 0) {
        boxSize = size - at;
      }
      if (boxSize < headerLen || at + boxSize > size) break;
      const type = decoder.decode(hdr.subarray(4, 8));
      if (type === "ftyp" && boxSize >= headerLen + 4) {
        brand = decoder.decode(readRange(at + headerLen, 4)).trim();
      }
      if (type === "moov" && boxSize <= 16 * 1024 * 1024) {
        scanMoov(readRange(at + headerLen, boxSize - headerLen));
        break;
      }
      at += boxSize;
    }
  } finally {
    closeSync(fd);
  }

  return {
    filePath,
    sizeBytes: size,
    brand,
    tracks,
    hasSoftSubtitles: tracks.some((t) => t.kind === "subtitle"),
  };
}
