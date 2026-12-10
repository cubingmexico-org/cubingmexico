// Copies the state flags (source of truth: apps/web/public/flags/states) into the
// public folder of the app it runs from. Run it with the app as the working directory.
import { cpSync, existsSync, lstatSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const appRoot = process.cwd();
const dest = join(appRoot, "public", "flags", "states");
const src = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "..",
  "apps",
  "web",
  "public",
  "flags",
  "states",
);

if (!existsSync(src)) {
  console.error(`Missing state flags source: ${src}`);
  process.exit(1);
}

if (join(appRoot, "public", "flags", "states") === src) {
  console.log("State flags source is the current app; nothing to sync.");
  process.exit(0);
}

// Drop any previous symlink or copy so Vercel never packs a link into itself.
rmSync(dest, { recursive: true, force: true });
mkdirSync(dirname(dest), { recursive: true });
cpSync(src, dest, { recursive: true });

const destStat = lstatSync(dest);
if (destStat.isSymbolicLink()) {
  console.error(`Expected a real directory at ${dest}, got a symlink`);
  process.exit(1);
}

console.log(`Synced state flags into ${dest}`);
