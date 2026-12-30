/** Typed wrapper around the TmoneyUpdater Kotlin module. */
import { NativeEventEmitter, NativeModules } from 'react-native';
import { UpdateError, UpdateErrorCode } from '../../domain/appUpdate/errors';
import { UpdatePlatform } from './ports';

const native = () => {
  const module = NativeModules.TmoneyUpdater;
  if (!module) {
    throw new UpdateError('SERVICE_UNAVAILABLE', 'native updater missing');
  }
  return module;
};

export const androidPlatform: UpdatePlatform = {
  installed: () => native().installedInfo(),
  async getText(url, hosts, headers, maxBytes) {
    try {
      return await native().getText(url, hosts, headers, maxBytes);
    } catch (error) {
      throw new UpdateError((error as { code: UpdateErrorCode }).code);
    }
  },
  async download(url, hosts, expectedSize, allowMobile, onProgress) {
    const subscription = new NativeEventEmitter(native()).addListener(
      'tmoneyUpdateProgress',
      e => onProgress((e as { received: number }).received),
    );
    try {
      return await native().download(url, hosts, expectedSize, allowMobile);
    } finally {
      subscription.remove();
    }
  },
  cancelDownload: () => native().cancelDownload(),
  inspectApk: () => native().inspectApk(),
  canInstall: () => native().canInstall(),
  openInstallSettings: () => native().openInstallSettings(),
  install: sha256 => native().install(sha256),
  deleteDownload: () => native().deleteDownload(),
};
