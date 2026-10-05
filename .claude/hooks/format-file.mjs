#!/usr/bin/env node
// Hook PostToolUse (Write|Edit): pasa el fichero tocado por Prettier y, si
// aplica, por ESLint --fix. Solo actua dentro de este proyecto.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const ROOT = path.resolve(import.meta.dirname, "..", "..");

const PRETTIER_EXTS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".json",
  ".md",
  ".mdx",
  ".css",
  ".yml",
  ".yaml",
  ".html",
]);

const ESLINT_EXTS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);

const SKIP_DIR_SEGMENTS = new Set(["node_modules", ".next", ".git"]);

function readStdin() {
  try {
    return readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

function main() {
  const raw = readStdin();
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    process.exit(0);
  }

  const filePath =
    payload?.tool_response?.filePath ?? payload?.tool_input?.file_path;

  if (!filePath) process.exit(0);

  const absPath = path.isAbsolute(filePath)
    ? filePath
    : path.resolve(ROOT, filePath);

  const relPath = path.relative(ROOT, absPath);

  // Fuera de la raiz del proyecto -> no tocar.
  if (relPath.startsWith("..") || path.isAbsolute(relPath)) process.exit(0);

  const segments = relPath.split(path.sep);
  if (segments.some((s) => SKIP_DIR_SEGMENTS.has(s))) process.exit(0);

  if (!existsSync(absPath)) process.exit(0);

  const ext = path.extname(absPath).toLowerCase();

  let output = "";
  let failed = false;

  if (PRETTIER_EXTS.has(ext)) {
    const prettierBin = path.join(
      ROOT,
      "node_modules",
      "prettier",
      "bin",
      "prettier.cjs",
    );
    if (existsSync(prettierBin)) {
      const result = spawnSync(
        process.execPath,
        [prettierBin, "--write", "--ignore-unknown", absPath],
        { cwd: ROOT, encoding: "utf8" },
      );
      if (result.status !== 0) {
        failed = true;
        output += `Prettier fallo en ${relPath}:\n${result.stdout}${result.stderr}\n`;
      }
    }
  }

  if (ESLINT_EXTS.has(ext)) {
    const eslintBin = path.join(
      ROOT,
      "node_modules",
      "eslint",
      "bin",
      "eslint.js",
    );
    if (existsSync(eslintBin)) {
      const result = spawnSync(
        process.execPath,
        [eslintBin, "--fix", absPath],
        { cwd: ROOT, encoding: "utf8" },
      );
      if (result.status !== 0) {
        failed = true;
        output += `ESLint encontro problemas en ${relPath} que no pudo arreglar solo:\n${result.stdout}${result.stderr}\n`;
      }
    }
  }

  if (failed) {
    process.stderr.write(output);
    process.exit(2);
  }

  process.exit(0);
}

main();
