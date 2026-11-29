/**
 * Build-time script to fetch latest published stable releases from GitHub API.
 * Keeps Windows and Android release channels independent.
 * Never replaces stable downloads with unpublished local candidates or prereleases.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO = 'vasanthgajavelly5-sys/Lirune';
const OUT_FILE = path.resolve(__dirname, '../src/data/releases.json');

// Authoritative verified fallback matching published GitHub Releases
const VERIFIED_FALLBACK = {
  lastUpdated: new Date().toISOString(),
  windows: {
    version: "6.1.0",
    tag: "v6.1.0",
    name: "Lirune Reader 6.1.0 — Electron 45 Upgrade & Audited Release",
    releaseDate: "2026-11-29",
    releaseUrl: "https://github.com/vasanthgajavelly5-sys/Lirune/releases/tag/v6.1.0",
    installerUrl: "https://github.com/vasanthgajavelly5-sys/Lirune/releases/download/v6.1.0/Lirune.Reader-6.1.0-Setup.exe",
    installerFilename: "Lirune.Reader-6.1.0-Setup.exe",
    appxUrl: "https://github.com/vasanthgajavelly5-sys/Lirune/releases/download/v6.1.0/Lirune.Reader-6.1.0-Setup.appx",
    appxFilename: "Lirune.Reader-6.1.0-Setup.appx",
    sha256: "4283643cbcb5647de91cb54b8c479640a3fd6f7c1956a7611be80aa8c3a8dd7e",
    appxSha256: "0f3bd9bcaf7d467522aa212ad8ea701c0a2ca959445c7685dd46365ffc80753d",
    requirements: "Windows 10 / 11 (64-bit)",
    storeId: "9PDNFZ146HDX",
    storeUrl: "https://apps.microsoft.com/detail/9PDNFZ146HDX?gl=IN&hl=en-US",
    highlights: [
      "Electron 45.5.0 runtime with verified 9/9 E2E and 111 unit/integration tests",
      "Verified live cover loading across EPUB, CBZ, FB2, PDF, and Continue Reading",
      "Strict DOMPurify HTML sanitization and offline multi-format reader engine"
    ]
  },
  android: {
    version: "5.1.0",
    tag: "android-v5.1.0",
    name: "Lirune Reader v5.1.0 — Expo SDK 58 & Verified Cover Loading Release",
    releaseDate: "2026-11-29",
    releaseUrl: "https://github.com/vasanthgajavelly5-sys/Lirune/releases/tag/android-v5.1.0",
    apkUrl: "https://github.com/vasanthgajavelly5-sys/Lirune/releases/download/android-v5.1.0/Lirune-Reader-v5.1.0-release.apk",
    apkFilename: "Lirune-Reader-v5.1.0-release.apk",
    sha256: "d4e8de6ec4c93261406e35ab70d8532c31ce90dbf93ca3a51005a839dbb1eb00",
    requirements: "Android 7.0 (Nougat) or higher",
    highlights: [
      "Expo SDK 58 & React Native 0.88.1 upgrade with verified cover thumbnail loading",
      "Zero internet permissions: android.permission.INTERNET permanently stripped from release builds",
      "423/423 tests and 12-step Android emulator install/uninstall lifecycle verified"
    ]
  }
};

async function fetchReleases() {
  try {
    console.log(`[fetch-releases] Querying GitHub Releases API for ${REPO}...`);
    const headers = {
      'User-Agent': 'Lirune-Website-Builder/1.0'
    };
    if (process.env.GITHUB_TOKEN) {
      headers['Authorization'] = `token ${process.env.GITHUB_TOKEN}`;
    }
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases`, { headers });
    if (!res.ok) {
      console.warn(`[fetch-releases] GitHub API returned status ${res.status}. Using verified fallback manifest.`);
      fs.writeFileSync(OUT_FILE, JSON.stringify(VERIFIED_FALLBACK, null, 2), 'utf-8');
      return;
    }

    const releases = await res.json();
    if (!Array.isArray(releases) || releases.length === 0) {
      console.warn(`[fetch-releases] No releases found in GitHub response. Using verified fallback manifest.`);
      fs.writeFileSync(OUT_FILE, JSON.stringify(VERIFIED_FALLBACK, null, 2), 'utf-8');
      return;
    }

    // Identify latest stable Windows release (must have .exe or .appx, ignore prerelease & draft)
    const winRelease = releases.find(r => !r.prerelease && !r.draft && r.assets && r.assets.some(a => a.name.endsWith('.exe')));
    // Identify latest stable Android release (must have .apk, ignore prerelease & draft)
    const androidRelease = releases.find(r => !r.prerelease && !r.draft && r.assets && r.assets.some(a => a.name.endsWith('.apk')));

    const manifest = {
      lastUpdated: new Date().toISOString(),
      windows: { ...VERIFIED_FALLBACK.windows },
      android: { ...VERIFIED_FALLBACK.android }
    };

    if (winRelease) {
      const exeAsset = winRelease.assets.find(a => a.name.endsWith('.exe'));
      const appxAsset = winRelease.assets.find(a => a.name.endsWith('.appx'));
      const versionClean = winRelease.tag_name.replace(/^v/, '');
      manifest.windows.version = versionClean;
      manifest.windows.tag = winRelease.tag_name;
      manifest.windows.name = winRelease.name || `Lirune Reader ${versionClean}`;
      manifest.windows.releaseDate = winRelease.published_at.split('T')[0];
      manifest.windows.releaseUrl = winRelease.html_url;
      if (exeAsset) {
        manifest.windows.installerUrl = exeAsset.browser_download_url;
        manifest.windows.installerFilename = exeAsset.name;
      }
      if (appxAsset) {
        manifest.windows.appxUrl = appxAsset.browser_download_url;
        manifest.windows.appxFilename = appxAsset.name;
      }
    }

    if (androidRelease) {
      const apkAsset = androidRelease.assets.find(a => a.name.endsWith('.apk'));
      const versionClean = androidRelease.tag_name.replace(/^v/, '');
      manifest.android.version = versionClean;
      manifest.android.tag = androidRelease.tag_name;
      manifest.android.name = androidRelease.name || `Lirune Reader v${versionClean}`;
      manifest.android.releaseDate = androidRelease.published_at.split('T')[0];
      manifest.android.releaseUrl = androidRelease.html_url;
      if (apkAsset) {
        manifest.android.apkUrl = apkAsset.browser_download_url;
        manifest.android.apkFilename = apkAsset.name;
      }
    }

    fs.writeFileSync(OUT_FILE, JSON.stringify(manifest, null, 2), 'utf-8');
    console.log(`[fetch-releases] Wrote release manifest to ${OUT_FILE}:`);
    console.log(`  Windows: ${manifest.windows.tag} (${manifest.windows.installerFilename})`);
    console.log(`  Android: ${manifest.android.tag} (${manifest.android.apkFilename})`);
  } catch (err) {
    console.error(`[fetch-releases] Error querying GitHub:`, err.message);
    console.log(`[fetch-releases] Writing verified fallback manifest.`);
    fs.writeFileSync(OUT_FILE, JSON.stringify(VERIFIED_FALLBACK, null, 2), 'utf-8');
  }
}

fetchReleases();
