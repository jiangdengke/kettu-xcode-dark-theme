#!/usr/bin/env node
/**
 * Validates Kettu theme JSON files against Kettu's exact schema,
 * 113-token whitelist, font whitelist, color parser, and WCAG contrast matrix.
 */
import fs from "node:fs";
import path from "node:path";

const THEME_MAX_BYTES = 262144;
const VERSION_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const CODE_THEME_RE = /^[a-z0-9-]{1,64}$/;
const CONTROL_RE = /[\u0000-\u001f\u007f]/;

const TOKENS = new Set([
  "bg-app", "bg-sidebar", "bg-surface", "bg-subtle", "bg-code-inline",
  "bg-code-block", "bg-hover", "bg-selected", "bg-raised", "queue-back",
  "border-default", "border-subtle", "border-strong",
  "text-primary", "text-secondary", "text-tertiary", "text-placeholder", "text-disabled", "icon-default",
  "attention", "attention-dot", "danger", "success", "merged", "info", "warning", "link", "link-hover",
  "danger-tint", "danger-border", "success-tint", "info-tint", "warning-tint", "info-tint-hover",
  "focus", "selection", "edit-ring", "edit-selection",
  "primary-from", "primary-to", "primary-hover-from", "primary-hover-to",
  "primary-ring", "primary-highlight", "primary-foreground",
  "switch-on", "switch-thumb", "track", "control-on", "send",
  "scrollbar-thumb", "scrim", "viewer-scrim",
  "toast", "toast-foreground", "toast-success", "toast-warning", "toast-info", "toast-muted",
  "mark", "checker",
  "agent-opencode", "agent-pi", "agent-other",
  "heat-hue", "heat-0",
  "context-1", "context-2", "context-3", "context-4", "context-5", "context-6", "context-7",
  "limit-ok", "limit-warn", "limit-bad",
  "usage-green", "usage-blue", "usage-orange", "usage-red",
  "syntax-keyword", "syntax-string", "syntax-number", "syntax-function", "syntax-type", "syntax-comment",
  "diff-add", "diff-add-word", "diff-del", "diff-del-word",
  "code-success", "code-danger", "code-inline",
  "terminal-background", "terminal-foreground", "terminal-cursor", "terminal-selection",
  "ansi-black", "ansi-red", "ansi-green", "ansi-yellow", "ansi-blue", "ansi-magenta", "ansi-cyan", "ansi-white",
  "ansi-bright-black", "ansi-bright-red", "ansi-bright-green", "ansi-bright-yellow",
  "ansi-bright-blue", "ansi-bright-magenta", "ansi-bright-cyan", "ansi-bright-white"
]);

const THEME_FONTS = {
  ui: ["system", "inter", "source-serif-4", "jetbrains-mono"],
  prose: ["system", "inter", "source-serif-4", "jetbrains-mono"],
  code: ["system", "jetbrains-mono"]
};

// Exact mirror of Kettu's contrast_pairs_default
const CONTRAST_GROUPS = [
  { fg: "text-primary", on: ["bg-app", "bg-sidebar", "bg-surface", "bg-subtle", "bg-code-inline", "bg-code-block", "bg-hover", "bg-selected", "bg-raised", "danger-tint", "success-tint", "info-tint", "warning-tint"], minRatio: 4.5 },
  { fg: "text-secondary", on: ["bg-app", "bg-sidebar", "bg-surface", "bg-subtle", "bg-code-block", "bg-hover", "bg-selected", "bg-raised"], minRatio: 4.5 },
  { fg: "text-tertiary", on: ["bg-app", "bg-sidebar", "bg-surface", "bg-subtle", "bg-code-block", "bg-hover", "bg-raised"], minRatio: 4.5 },
  { fg: "text-placeholder", on: ["bg-surface", "bg-app", "bg-sidebar"], minRatio: 4.5 },
  { fg: "attention", on: ["bg-app", "bg-sidebar", "bg-surface"], minRatio: 4.5 },
  { fg: "code-inline", on: ["bg-code-inline"], minRatio: 4.5 },
  { fg: "danger", on: ["bg-app", "bg-sidebar", "bg-surface", "bg-subtle", "bg-code-block", "bg-hover", "danger-tint"], minRatio: 4.5 },
  { fg: "success", on: ["bg-app", "bg-sidebar", "bg-surface", "bg-code-block", "success-tint"], minRatio: 4.5 },
  { fg: "info", on: ["bg-app", "bg-sidebar", "bg-surface", "info-tint", "info-tint-hover"], minRatio: 4.5 },
  { fg: "merged", on: ["bg-app", "bg-sidebar", "bg-surface", "bg-subtle", "bg-hover", "bg-selected"], minRatio: 4.5 },
  { fg: "warning", on: ["bg-app", "bg-sidebar", "bg-surface", "warning-tint"], minRatio: 4.5 },
  { fg: "link", on: ["bg-app", "bg-surface", "bg-subtle"], minRatio: 4.5 },
  { fg: "link-hover", on: ["bg-app", "bg-surface", "bg-subtle"], minRatio: 4.5 },
  { fg: "switch-on", on: ["bg-app", "bg-sidebar", "bg-surface"], minRatio: 3.0 },
  { fg: "control-on", on: ["bg-app", "bg-sidebar", "bg-surface"], minRatio: 3.0 },
  { fg: "send", on: ["bg-surface"], minRatio: 3.0 },
  { fg: "on-fill", on: ["send"], minRatio: 3.0 },
  { fg: "syntax-keyword", on: ["bg-code-block", "bg-app"], minRatio: 4.5 },
  { fg: "syntax-string", on: ["bg-code-block", "bg-app"], minRatio: 4.5 },
  { fg: "syntax-number", on: ["bg-code-block", "bg-app"], minRatio: 4.5 },
  { fg: "syntax-function", on: ["bg-code-block", "bg-app"], minRatio: 4.5 },
  { fg: "syntax-type", on: ["bg-code-block", "bg-app"], minRatio: 4.5 },
  { fg: "syntax-comment", on: ["bg-code-block", "bg-app"], minRatio: 4.5 },
  { fg: "code-success", on: ["bg-code-block", "bg-app"], minRatio: 4.5 },
  { fg: "code-danger", on: ["bg-code-block", "bg-app"], minRatio: 4.5 },
  { fg: "bg-surface", on: ["text-primary", "attention"], minRatio: 4.5 },
  { fg: "primary-foreground", on: ["primary-from", "primary-hover-from"], minRatio: 4.5 },
  { fg: "bg-app", on: ["text-primary"], minRatio: 4.5 },
  { fg: "toast-foreground", on: ["toast"], minRatio: 4.5 },
  { fg: "terminal-foreground", on: ["terminal-background"], minRatio: 4.5 }
];

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

function parseColor(value) {
  if (typeof value !== "string" || value.length > 100) return null;
  const s = value.trim().toLowerCase();
  if (s === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  const hex = /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.exec(s)?.[1];
  if (hex) {
    const full = hex.length <= 4 ? [...hex].map(c => c + c).join("") : hex;
    const byte = i => parseInt(full.slice(i, i + 2), 16) / 255;
    return { r: byte(0), g: byte(2), b: byte(4), a: full.length === 8 ? byte(6) : 1 };
  }
  const m = /^(rgba?)\(([\d\sa-z.%+,/-]*)\)$/.exec(s);
  if (m) {
    const args = m[2];
    let parts, alphaPart;
    if (args.includes(",")) {
      if (args.includes("/")) return null;
      parts = args.split(",").map(p => p.trim());
      if (parts.length === 4) alphaPart = parts.pop();
    } else {
      const [main = "", alpha, extra] = args.split("/");
      if (extra !== undefined) return null;
      parts = main.trim().split(/\s+/);
      alphaPart = alpha?.trim();
    }
    if (parts.length !== 3) return null;
    const num = (str, scale) => {
      const mm = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+))(%?)$/.exec(str);
      if (!mm) return null;
      const v = parseFloat(mm[1]);
      return mm[2] === "%" ? (v / 100) * scale : v;
    };
    const [r, g, b] = parts.map(p => num(p, 255));
    const a = alphaPart === undefined ? 1 : num(alphaPart, 1);
    if ([r, g, b, a].some(v => v === null || Number.isNaN(v))) return null;
    return { r: clamp(r / 255), g: clamp(g / 255), b: clamp(b / 255), a: clamp(a) };
  }
  return null;
}

function composite(fg, bg) {
  const mix = (t, b) => t * fg.a + b * (1 - fg.a);
  return { r: mix(fg.r, bg.r), g: mix(fg.g, bg.g), b: mix(fg.b, bg.b), a: 1 };
}

function relLum(c) {
  const ch = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
}

function contrastRatio(c1, c2) {
  const l1 = relLum(c1), l2 = relLum(c2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function slug(name) {
  return name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48).replace(/-+$/, "");
}

export function validateThemeFile(filePath) {
  const errors = [];
  const warnings = [];
  const text = fs.readFileSync(filePath, "utf8");
  if (Buffer.byteLength(text, "utf8") > THEME_MAX_BYTES) {
    errors.push(`File exceeds 256 KiB limit`);
    return { ok: false, errors, warnings };
  }
  let raw;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    errors.push(`Invalid JSON: ${e.message}`);
    return { ok: false, errors, warnings };
  }

  if (raw.kettuTheme !== 1) errors.push(`"kettuTheme" must be 1`);
  if (typeof raw.name !== "string" || !raw.name.trim() || raw.name.trim().length > 64 || CONTROL_RE.test(raw.name)) {
    errors.push(`Invalid "name"`);
  } else if (slug(raw.name) === "kettu") {
    errors.push(`Theme name slug cannot be reserved "kettu"`);
  }
  if (raw.author !== undefined && (typeof raw.author !== "string" || !raw.author.trim() || raw.author.length > 100)) {
    errors.push(`Invalid "author"`);
  }
  if (raw.version !== undefined && (typeof raw.version !== "string" || !VERSION_RE.test(raw.version))) {
    errors.push(`Invalid SemVer "version": ${raw.version}`);
  }
  if (raw.fonts !== undefined) {
    for (const [role, face] of Object.entries(raw.fonts)) {
      if (!Object.hasOwn(THEME_FONTS, role)) warnings.push(`Ignored font role: fonts.${role}`);
      else if (!THEME_FONTS[role].includes(face)) errors.push(`Invalid font for fonts.${role}: ${face}`);
    }
  }

  let tokenCounts = {};
  let minContrast = Infinity;

  for (const mode of ["light", "dark"]) {
    const variant = raw[mode];
    if (!variant || typeof variant !== "object") {
      errors.push(`Missing required "${mode}" variant`);
      continue;
    }
    if (variant.code !== undefined && (typeof variant.code !== "string" || !CODE_THEME_RE.test(variant.code))) {
      errors.push(`Invalid ${mode}.code`);
    }
    const colors = variant.colors ?? {};
    tokenCounts[mode] = 0;
    for (const [tok, val] of Object.entries(colors)) {
      if (!TOKENS.has(tok)) {
        warnings.push(`Unknown/ignored token: ${mode}.colors.${tok}`);
        continue;
      }
      if (!parseColor(val)) {
        errors.push(`Invalid color at ${mode}.colors.${tok}: ${val}`);
      } else {
        tokenCounts[mode]++;
      }
    }

    // Check WCAG contrast pairs (exact mirror of Kettu's worst-case compositing over bg-app/bg-sidebar/bg-surface)
    const resolve = (tok) => {
      if (tok === "on-fill") return { r: 1, g: 1, b: 1, a: 1 };
      return colors[tok] ? parseColor(colors[tok]) : null;
    };
    const baseSurfaces = ["bg-app", "bg-sidebar", "bg-surface"]
      .map(resolve)
      .filter(c => c !== null && c.a === 1);

    for (const group of CONTRAST_GROUPS) {
      const fgRaw = resolve(group.fg);
      if (!fgRaw) continue;
      for (const bgKey of group.on) {
        const bgRaw = resolve(bgKey);
        if (!bgRaw || bgRaw.a === 0) continue;
        const candidates = bgRaw.a < 1 ? baseSurfaces.map(b => composite(bgRaw, b)) : [bgRaw];
        if (candidates.length === 0) continue;
        const ratio = Math.min(...candidates.map(bgComp => contrastRatio(composite(fgRaw, bgComp), bgComp)));
        if (ratio < minContrast) minContrast = ratio;
        if (ratio < group.minRatio) {
          errors.push(`Low contrast [${mode}]: --${group.fg} (${colors[group.fg] ?? "#fff"}) on --${bgKey} (${colors[bgKey]}) = ${ratio.toFixed(2)}:1 < ${group.minRatio}:1`);
        }
      }
    }
  }

  return {
    ok: errors.length === 0,
    name: raw.name,
    id: raw.name ? slug(raw.name) : path.basename(filePath, ".json"),
    tokenCounts,
    minContrast,
    errors,
    warnings
  };
}

// CLI execution
if (import.meta.url === `file://${process.argv[1]}`) {
  const themesDir = path.resolve(process.cwd(), "themes");
  const args = process.argv.slice(2);
  const files = args.length
    ? args.map(p => path.resolve(process.cwd(), p))
    : fs.readdirSync(themesDir).filter(f => f.endsWith(".json")).map(f => path.join(themesDir, f));

  let allOk = true;
  for (const file of files) {
    const res = validateThemeFile(file);
    const rel = path.relative(process.cwd(), file);
    if (res.ok) {
      console.log(`✓ ${rel} (${res.name}) — light: ${res.tokenCounts.light}/113 tokens, dark: ${res.tokenCounts.dark}/113 tokens, min contrast: ${res.minContrast.toFixed(2)}:1`);
    } else {
      allOk = false;
      console.error(`✕ ${rel} FAILED:`);
      for (const e of res.errors) console.error(`  - ${e}`);
    }
    for (const w of res.warnings) console.warn(`  ! ${w}`);
  }
  process.exit(allOk ? 0 : 1);
}
