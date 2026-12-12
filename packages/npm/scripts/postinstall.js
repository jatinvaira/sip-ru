#!/usr/bin/env node
"use strict";

const fs = require("fs");
const https = require("https");
const path = require("path");
const pkg = require("../package.json");

const REPO = "jatinvaira/sip-ru";

function assetForPlatform() {
  if (process.platform === "win32" && process.arch === "x64") {
    return {
      asset: "calld-x86_64-pc-windows-msvc.exe",
      dest: "calld.exe",
    };
  }
  if (process.platform === "linux" && process.arch === "x64") {
    return {
      asset: "calld-x86_64-unknown-linux-gnu",
      dest: "calld",
    };
  }
  return null;
}

function download(url, destPath, redirectsLeft = 5) {
  return new Promise((resolve, reject) => {
    https
      .get(
        url,
        { headers: { "User-Agent": "family-sip-npm-installer" } },
        (res) => {
          if (
            res.statusCode >= 300 &&
            res.statusCode < 400 &&
            res.headers.location
          ) {
            if (redirectsLeft <= 0) {
              return reject(new Error("Too many redirects"));
            }
            res.resume();
            return resolve(
              download(res.headers.location, destPath, redirectsLeft - 1),
            );
          }
          if (res.statusCode !== 200) {
            res.resume();
            return reject(
              new Error(`HTTP ${res.statusCode} downloading ${url}`),
            );
          }
          const tmp = `${destPath}.tmp`;
          const file = fs.createWriteStream(tmp);
          res.pipe(file);
          file.on("finish", () => {
            file.close(() => {
              fs.renameSync(tmp, destPath);
              if (process.platform !== "win32") {
                fs.chmodSync(destPath, 0o755);
              }
              resolve();
            });
          });
          file.on("error", (err) => {
            try {
              fs.unlinkSync(tmp);
            } catch (_) {}
            reject(err);
          });
        },
      )
      .on("error", reject);
  });
}

async function main() {
  const target = assetForPlatform();
  if (!target) {
    console.warn(
      `[family-sip] Prebuilt binary not available for ${process.platform}/${process.arch}. Build from source: https://github.com/${REPO}`,
    );
    return;
  }

  const binDir = path.join(__dirname, "..", "bin");
  fs.mkdirSync(binDir, { recursive: true });
  const destPath = path.join(binDir, target.dest);
  const url = `https://github.com/${REPO}/releases/download/v${pkg.version}/${target.asset}`;

  try {
    console.log(`[family-sip] Downloading ${target.asset} (v${pkg.version})...`);
    await download(url, destPath);
    console.log(`[family-sip] Installed to ${destPath}`);
  } catch (err) {
    console.warn(`[family-sip] Binary download failed: ${err.message}`);
    console.warn(
      `[family-sip] You can download it manually from https://github.com/${REPO}/releases`,
    );
  }
}

main();
