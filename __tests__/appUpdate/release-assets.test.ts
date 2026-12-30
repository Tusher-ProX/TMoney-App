/** The release script and the app must agree on the format. */
import {
  buildUpdateInfo,
  parseManifest,
  parseRelease,
  parseSidecar,
} from '../../src/domain/appUpdate/release';
import { version } from '../../package.json';
import { releaseFor } from './fixtures';

declare const process: { getBuiltinModule(id: string): any; execPath: string };
declare const __dirname: string;

const fs = process.getBuiltinModule('node:fs');
const os = process.getBuiltinModule('node:os');
const path = process.getBuiltinModule('node:path');
const { execFileSync } = process.getBuiltinModule('node:child_process');

test('generated assets pass the app validator; a wrong package is blocked', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tmoney-'));
  const apk = path.join(dir, 'in.apk');
  fs.writeFileSync(apk, 'not really an apk');
  const script = path.join(__dirname, '../../scripts/release-assets.js');
  const run = (pkg: string) =>
    execFileSync(process.execPath, [script, apk, pkg, version, '7', dir], {
      stdio: 'pipe',
    });
  run('com.tmoney.app');
  const read = (name: string) => fs.readFileSync(path.join(dir, name), 'utf8');
  const release = parseRelease(JSON.stringify(releaseFor(version)));
  const info = buildUpdateInfo(
    release,
    parseManifest(read('tmoney-update.json')),
    parseSidecar(read(`Tmoney-v${version}.apk.sha256`), release.apk.name),
  );
  expect(info.versionCode).toBe(7);
  expect(() => run('com.example')).toThrow();
  fs.rmSync(dir, { recursive: true, force: true });
});
