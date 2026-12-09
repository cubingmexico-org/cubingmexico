import { cpSync, existsSync, lstatSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const organizerRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const dest = join(organizerRoot, "public", "flags", "states");
const src = join(organizerRoot, "..", "web", "public", "flags", "states");

if (!existsSync(src)) {
  console.error(`Missing state flags source: ${src}`);
  process.exit(1);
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
