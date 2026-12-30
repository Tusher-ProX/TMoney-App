/* Builds the three release assets from the signed APK (TM-UPD-003). Fails on any inconsistency.
 * Usage: node scripts/release-assets.js <apk> <packageName> <versionName> <versionCode> <outDir>
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const fail = message => {
  console.error(`Release blocked: ${message}`);
  process.exit(1);
};

const [apk, packageName, versionName, versionCodeText, outDir] = process.argv.slice(2);
const { version } = read('package.json');
const config = read('update-release.json');
const versionCode = Number(versionCodeText);
const semver = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const newer = (a, b) => {
  const [x, y] = [a, b].map(v => v.split('.').map(Number));
  const i = x.findIndex((part, index) => part !== y[index]);
  return i !== -1 && x[i] > y[i];
};

if (packageName !== 'com.tmoney.app') fail(`wrong application ID ${packageName}`);
if (!semver.test(version) || versionName !== version) fail(`APK version ${versionName} != package.json ${version}`);
if (!Number.isInteger(versionCode) || versionCode <= 0) fail(`bad versionCode ${versionCodeText}`);
const minimum = config.minimumSupportedVersion;
if (!semver.test(minimum) || newer(minimum, version)) fail(`bad minimumSupportedVersion ${minimum}`);
const notes = String(config.releaseNotes || '').trim();
if (!notes) fail('releaseNotes is empty in update-release.json');

const name = `Tmoney-v${version}.apk`;
const bytes = fs.readFileSync(apk);
const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');

fs.mkdirSync(outDir, { recursive: true });
const write = (file, content) => fs.writeFileSync(path.join(outDir, file), content);
write(name, bytes);
write(`${name}.sha256`, `${sha256}  ${name}\n`);
write(
  'tmoney-update.json',
  JSON.stringify(
    {
      schemaVersion: 1,
      applicationId: packageName,
      version,
      versionCode,
      releaseChannel: 'stable',
      minimumSupportedVersion: minimum,
      apkAssetName: name,
      sha256,
      releaseNotes: notes,
    },
    null,
    2,
  ) + '\n',
);
fs.writeFileSync(path.join(outDir, 'notes.md'), notes + '\n');
console.log(`Prepared ${name} (versionCode ${versionCode})`);
