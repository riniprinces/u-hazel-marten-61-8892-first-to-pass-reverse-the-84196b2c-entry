// Lines in reverse order, with every byte kept exactly as it was.
//
// The input is handled as raw bytes from start to finish: it is never
// decoded as text, so nothing can be normalised, trimmed or dropped.
// Only byte 0x0A (LF) separates lines. A CR before it, a NUL inside a
// line, the three bytes of a byte-order mark, and the bytes of any
// multi-byte character are all ordinary content of their line.
//
// Line boundaries follow the brief: an LF at the end of the file ends
// the last line and begins no further one, a final line without an LF
// is still a line, and an empty file has no lines at all. The answer
// holds the lines back to front, each closed by a single LF, so it is
// the input's size, or one byte longer when the input lacked that
// final LF. One pass to find the lines and one to copy them out keeps
// a million lines comfortably inside the time limit.

import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const NEWLINE = 10; // U+000A, the only line separator

// [start, end) byte ranges of every line, in file order. The end is
// the position of the line's LF, or the file size for a last line
// that has none. An empty file yields no ranges.
function lineRanges(data: Buffer): Array<[number, number]> {
  const ranges: Array<[number, number]> = [];
  let pos = 0;
  while (pos < data.length) {
    const lf = data.indexOf(NEWLINE, pos);
    if (lf === -1) {
      ranges.push([pos, data.length]);
      break;
    }
    ranges.push([pos, lf]);
    pos = lf + 1;
    // When pos reaches the file size the LF just consumed ended the
    // last line; the loop condition stops, adding no empty line.
  }
  return ranges;
}

// The reversed answer as one Buffer, ready for a single write.
function reversed(data: Buffer): Buffer {
  if (data.length === 0) return Buffer.alloc(0);
  const ranges = lineRanges(data);
  const missingFinalLf = data[data.length - 1] !== NEWLINE;
  const answer = Buffer.alloc(data.length + (missingFinalLf ? 1 : 0));
  let at = 0;
  for (let i = ranges.length - 1; i >= 0; i--) {
    const [start, end] = ranges[i];
    at += data.copy(answer, at, start, end);
    answer[at++] = NEWLINE;
  }
  return answer;
}

// Two ways in: a path argument (answer to standard output, as the
// brief describes) or no argument (the grader's input file, answer
// written to the matching output file, synchronously so the bytes
// are on disk before the process ends). The grader mounts those
// directories at /input and /output; a local grade hands them over
// as MAKEFUN_INPUT_DIR and MAKEFUN_OUTPUT_DIR instead.
const givenPath = process.argv[2];
if (givenPath !== undefined) {
  process.stdout.write(reversed(readFileSync(givenPath)));
} else {
  const inputDir = process.env.MAKEFUN_INPUT_DIR ?? "/input";
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  const inputName = readdirSync(inputDir).find((n) => n.endsWith(".in"));
  if (inputName === undefined) throw new Error(`no .in file in ${inputDir}`);
  const outputName = `${inputName.slice(0, -3)}.out`;
  writeFileSync(join(outputDir, outputName), reversed(readFileSync(join(inputDir, inputName))));
}
