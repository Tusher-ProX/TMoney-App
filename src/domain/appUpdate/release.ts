/** Validation of the GitHub release, manifest and checksum sidecar (TM-UPD-003). All input is untrusted. */
import { UpdateError } from './errors';
import { compareVersions, isVersion } from './version';

export const APPLICATION_ID = 'com.tmoney.app';
export const REPOSITORY = 'Tusher-ProX/TMoney-App';
export const LATEST_RELEASE_URL = `https://api.github.com/repos/${REPOSITORY}/releases/latest`;
export const API_HEADERS = {
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
};
export const API_HOSTS = ['api.github.com'];
/** Exact hosts only. release-assets is where github.com currently redirects asset downloads. */
export const DOWNLOAD_HOSTS = [
  'github.com',
  'release-assets.githubusercontent.com',
  'objects.githubusercontent.com',
];
export const MANIFEST_NAME = 'tmoney-update.json';
export const MAX_APK_BYTES = 300 * 1024 * 1024;

export const apkName = (version: string) => `Tmoney-v${version}.apk`;

export interface Asset {
  name: string;
  size: number;
  url: string;
}
export interface Release {
  version: string;
  notes: string;
  apk: Asset;
  sidecar: Asset;
  manifest: Asset;
}
export interface Manifest {
  version: string;
  versionCode: number;
  minimumSupportedVersion: string;
  sha256: string;
  releaseNotes: string;
}
export interface UpdateInfo {
  version: string;
  versionCode: number;
  minimumSupportedVersion: string;
  sha256: string;
  notes: string;
  apk: Asset;
}

const fail = (detail: string) => new UpdateError('INVALID_METADATA', detail);

function parseJson(text: string): Record<string, any> {
  try {
    const value = JSON.parse(text);
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return value;
    }
  } catch {
    // reported below
  }
  throw fail('not a JSON object');
}

export function parseRelease(body: string): Release {
  const json = parseJson(body);
  if (json.draft !== false || json.prerelease !== false) {
    throw fail('not a stable release');
  }
  const tag = typeof json.tag_name === 'string' ? json.tag_name : '';
  const version = tag.slice(1);
  if (!tag.startsWith('v') || !isVersion(version)) {
    throw fail('bad tag');
  }
  if (!Array.isArray(json.assets)) {
    throw fail('no assets');
  }
  const asset = (name: string): Asset => {
    const found = json.assets.filter((a: any) => a?.name === name);
    const item = found[0];
    const expected = `https://github.com/${REPOSITORY}/releases/download/${tag}/${name}`;
    if (
      found.length !== 1 ||
      !Number.isInteger(item.size) ||
      item.size <= 0 ||
      typeof item.browser_download_url !== 'string' ||
      item.browser_download_url.toLowerCase() !== expected.toLowerCase()
    ) {
      throw fail(`asset ${name} is missing or invalid`);
    }
    return { name, size: item.size, url: item.browser_download_url };
  };
  const apk = asset(apkName(version));
  if (apk.size > MAX_APK_BYTES) {
    throw fail('APK too large');
  }
  return {
    version,
    notes: typeof json.body === 'string' ? json.body : '',
    apk,
    sidecar: asset(`${apkName(version)}.sha256`),
    manifest: asset(MANIFEST_NAME),
  };
}

export function parseManifest(text: string): Manifest {
  const m = parseJson(text);
  const ok =
    m.schemaVersion === 1 &&
    m.applicationId === APPLICATION_ID &&
    isVersion(m.version) &&
    Number.isInteger(m.versionCode) &&
    m.versionCode > 0 &&
    m.releaseChannel === 'stable' &&
    isVersion(m.minimumSupportedVersion) &&
    compareVersions(m.minimumSupportedVersion, m.version) <= 0 &&
    m.apkAssetName === apkName(m.version) &&
    typeof m.sha256 === 'string' &&
    /^[0-9a-fA-F]{64}$/.test(m.sha256);
  if (!ok) {
    throw fail('manifest rejected');
  }
  return {
    version: m.version,
    versionCode: m.versionCode,
    minimumSupportedVersion: m.minimumSupportedVersion,
    sha256: m.sha256.toLowerCase(),
    releaseNotes: typeof m.releaseNotes === 'string' ? m.releaseNotes : '',
  };
}

export function parseSidecar(text: string, fileName: string): string {
  const match = /^([0-9a-fA-F]{64}) [ *](\S+)\s*$/.exec(text);
  if (!match || match[2] !== fileName) {
    throw fail('checksum file rejected');
  }
  return match[1].toLowerCase();
}

/** Cross-checks all three sources. */
export function buildUpdateInfo(
  release: Release,
  manifest: Manifest,
  sidecarSha: string,
): UpdateInfo {
  if (manifest.version !== release.version || manifest.sha256 !== sidecarSha) {
    throw fail('release assets do not agree');
  }
  return {
    version: manifest.version,
    versionCode: manifest.versionCode,
    minimumSupportedVersion: manifest.minimumSupportedVersion,
    sha256: manifest.sha256,
    notes: (release.notes.trim() || manifest.releaseNotes).slice(0, 4000),
    apk: release.apk,
  };
}
