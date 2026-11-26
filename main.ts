// Funniest One-Line Performance Review — make.fun text bounty entry.
//
// Reads entry.txt (the single-line performance review), validates it
// against the competition gate (1–140 Unicode code points, one line,
// no leading/trailing whitespace), and writes it byte-identical to
// $MAKEFUN_OUTPUT_DIR/entry.txt (default /output).
//
// Zero dependencies. Runs on Node 22 (native TypeScript support).

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";

// The competition gate, from the kit's competition.yaml / RULES.txt:
// /output/entry.txt must be UTF-8 text of 1 to 140 characters.
const MAX_CHARS = 140;
const MIN_CHARS = 1;

function fail(message: string): never {
  console.error(`error: ${message}`);
  process.exit(1);
}

interface ValidatedEntry {
  text: string;
  charCount: number;
  bytes: number;
}

// Decode and validate the raw entry bytes against the competition gate.
// Returns the decoded text plus its code-point count and byte length.
function validateEntry(raw: Buffer, sourcePath: string): ValidatedEntry {
  // Strict UTF-8 decode: invalid bytes fail loudly instead of being
  // silently replaced.
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(raw);
  } catch {
    fail(`entry.txt at ${sourcePath} is not valid UTF-8`);
  }

  // Exactly one line: no CR or LF anywhere in the text.
  if (text.includes("\n") || text.includes("\r")) {
    fail("entry must be exactly one line (no CR/LF characters)");
  }

  // Count Unicode code points, not UTF-16 code units, so astral
  // characters count as one character each, matching the gate.
  const charCount = [...text].length;
  if (charCount < MIN_CHARS || charCount > MAX_CHARS) {
    fail(
      `entry is ${charCount} characters, outside the gate of ` +
        `${MIN_CHARS}–${MAX_CHARS}`,
    );
  }

  if (text.trim().length === 0) {
    fail("entry must not be blank or whitespace-only");
  }

  if (text !== text.trim()) {
    fail("entry must not have leading or trailing whitespace");
  }

  return { text, charCount, bytes: raw.length };
}

// Compare two buffers byte by byte, reporting the first mismatch so a
// failed round-trip is diagnosable instead of a bare true/false.
function assertByteIdentical(actual: Buffer, expected: Buffer, path: string): void {
  if (actual.length !== expected.length) {
    fail(
      `output at ${path} is ${actual.length} bytes, ` +
        `expected ${expected.length}`,
    );
  }
  for (let i = 0; i < actual.length; i++) {
    if (actual[i] !== expected[i]) {
      fail(`output at ${path} differs from the source at byte ${i}`);
    }
  }
}

function main(): void {
  // Resolve entry.txt relative to this file, never relative to the CWD,
  // so the program works no matter where it is invoked from.
  const here = dirname(fileURLToPath(import.meta.url));
  const sourcePath = resolve(here, "entry.txt");

  const raw = readFileSync(sourcePath);
  const entry = validateEntry(raw, sourcePath);

  // Output directory: env override, else the harness default /output.
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outputDir, { recursive: true });
  const outputPath = join(outputDir, "entry.txt");

  // Write the raw bytes unchanged — no re-encoding, no added newline.
  writeFileSync(outputPath, raw);

  // Read the output back and verify it is byte-identical to the source.
  const written = readFileSync(outputPath);
  assertByteIdentical(written, raw, outputPath);

  console.log(`source: ${sourcePath}`);
  console.log(`output: ${outputPath}`);
  console.log(`characters: ${entry.charCount}`);
  console.log(`bytes: ${entry.bytes}`);
  console.log(`entry: ${entry.text}`);
}

main();
