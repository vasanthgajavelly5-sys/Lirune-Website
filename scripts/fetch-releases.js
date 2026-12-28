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
    version: "6.2.2",
    tag: "v6.2.2",
    name: "Lirune Reader 6.2.2 — Windows Release",
    releaseDate: "2026-12-28",
    releaseUrl: "https://github.com/vasanthgajavelly5-sys/Lirune/releases/tag/v6.2.2",
    installerUrl: "https://github.com/vasanthgajavelly5-sys/Lirune/releases/download/v6.2.2/Lirune.Reader-6.2.2-Setup.exe",
    installerFilename: "Lirune.Reader-6.2.2-Setup.exe",
    appxUrl: "",
    appxFilename: "",
    sha256: "a10b155a23a192b89a82d67f0292e326100f16dff48e12a4f76e5160b00049af",
    appxSha256: "",
    requirements: "Windows 10 / 11 (64-bit)",
    storeId: "9PDNFZ146HDX",
    storeUrl: "https://apps.microsoft.com/detail/9PDNFZ146HDX?gl=IN&hl=en-US",
    highlights: [
      "Inline collections filter beside All, accessible collection checklists, and idle-hidden scroll-border shading",
      "Centered standalone image viewer, pinned library controls, and spacing before question greetings",
      "Minimized/warm-launch external open serialization and zero open Dependabot, CodeQL, or secret alerts"
    ]
  },
  android: {
    version: "5.2.2",
    tag: "android-v5.2.2",
    name: "Lirune Reader Android 5.2.2 — Release",
    releaseDate: "2026-12-28",
    releaseUrl: "https://github.com/vasanthgajavelly5-sys/Lirune/releases/tag/android-v5.2.2",
    apkUrl: "https://github.com/vasanthgajavelly5-sys/Lirune/releases/download/android-v5.2.2/Lirune-Reader-v5.2.2-release.apk",
    apkFilename: "Lirune-Reader-v5.2.2-release.apk",
    sha256: "02a33508b0ed6f91fd065224e04cdb7ae1f44b29086742169adf7e6aa9084f49",
    requirements: "Android 7.0 (Nougat) or higher",
    highlights: [
      "Minimized warm-launch external document switching fix and dedicated Collections view with rename",
      "Responsive reader controls overflow menu, unobstructed selection/Define bar, and >= 48dp touch targets",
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
