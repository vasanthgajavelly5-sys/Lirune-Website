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
    version: "6.2.3",
    tag: "v6.2.3",
    name: "Lirune Reader 6.2.3 — Windows Security Release",
    releaseDate: "2026-12-30",
    releaseUrl: "https://github.com/vasanthgajavelly5-sys/Lirune/releases/tag/v6.2.3",
    installerUrl: "https://github.com/vasanthgajavelly5-sys/Lirune/releases/download/v6.2.3/Lirune.Reader-6.2.3-Setup.exe",
    installerFilename: "Lirune.Reader-6.2.3-Setup.exe",
    appxUrl: "",
    appxFilename: "",
    sha256: "ec19f1e6687936c5826e1a2bcc9a5427458df298192357e1bb1ef97757d5a7ce",
    appxSha256: "",
    requirements: "Windows 10 / 11 (64-bit)",
    storeId: "9PDNFZ146HDX",
    storeUrl: "https://apps.microsoft.com/detail/9PDNFZ146HDX?gl=IN&hl=en-US",
    highlights: [
      "Enabled production Electron security fuses (RunAsNode, NODE_OPTIONS, inspect CLI, embedded ASAR integrity, OnlyLoadAppFromAsar)",
      "Hardened CSP, external URL confirmation/validation, CSS/style & SVG/HTML sanitization, ID namespacing, and safe Launch-Lirune.bat quoting",
      "Resolved GitHub Dependabot/CodeQL alerts with zero open security findings"
    ]
  },
  android: {
    version: "5.2.3",
    tag: "android-v5.2.3",
    name: "Lirune Reader Android 5.2.3 — Security Release",
    releaseDate: "2026-12-30",
    releaseUrl: "https://github.com/vasanthgajavelly5-sys/Lirune/releases/tag/android-v5.2.3",
    apkUrl: "https://github.com/vasanthgajavelly5-sys/Lirune/releases/download/android-v5.2.3/Lirune-Reader-v5.2.3-release.apk",
    apkFilename: "Lirune-Reader-v5.2.3-release.apk",
    sha256: "9f656a07fbb6f77764c8e178d2694403cd304200b0d58bc63802fe52f5b7850b",
    requirements: "Android 7.0 (Nougat) or higher",
    highlights: [
      "Stripped SVG foreignObject elements and normalized control/whitespace in HTML/EPUB sanitizer",
      "Enforced strict native storage path containment inside app files/cache directories",
      "Signed V2 offline release APK with zero INTERNET permission and zero open security alerts"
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
