export const SHA = 'a'.repeat(64);

export const releaseFor = (version: string) => ({
  tag_name: `v${version}`,
  draft: false,
  prerelease: false,
  body: 'Fixes',
  assets: [
    `Tmoney-v${version}.apk`,
    `Tmoney-v${version}.apk.sha256`,
    'tmoney-update.json',
  ].map(name => ({
    name,
    size: name.endsWith('.apk') ? 1000 : 100,
    browser_download_url: `https://github.com/Tusher-ProX/TMoney-App/releases/download/v${version}/${name}`,
  })),
});

export const manifestFor = (
  version: string,
  minimum = '1.0.0',
  versionCode = 5,
) => ({
  schemaVersion: 1,
  applicationId: 'com.tmoney.app',
  version,
  versionCode,
  releaseChannel: 'stable',
  minimumSupportedVersion: minimum,
  apkAssetName: `Tmoney-v${version}.apk`,
  sha256: SHA,
  releaseNotes: 'Fixes',
});
