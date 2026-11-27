#!/usr/bin/env node
/**
 * Validates all themes in ./themes and installs them into local Kettu themes directory.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { validateThemeFile } from "./validate.mjs";

function getKettuThemesDir() {
  if (process.platform === "darwin") {
    return path.join(os.homedir(), "Library", "Application Support", "Kettu", "themes");
  }
  if (process.platform === "win32") {
    return path.join(process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"), "Kettu", "themes");
  }
  return path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config"), "Kettu", "themes");
}

const themesDir = path.resolve(process.cwd(), "themes");
const targetDir = getKettuThemesDir();
fs.mkdirSync(targetDir, { recursive: true });

const files = fs.readdirSync(themesDir).filter(f => f.endsWith(".json"));
if (files.length === 0) {
  console.error("No theme JSON files found in ./themes");
  process.exit(1);
}

for (const file of files) {
  const src = path.join(themesDir, file);
  const res = validateThemeFile(src);
  if (!res.ok) {
    console.error(`✕ Refusing to install ${file} due to validation errors:`);
    for (const e of res.errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  const dest = path.join(targetDir, `${res.id}.json`);
  fs.copyFileSync(src, dest);
  console.log(`✓ Installed "${res.name}" -> ${dest}`);
}
