/** One coordinator for the whole app; the UI only renders its state. */
import {
  DocumentDirectoryPath,
  exists,
  moveFile,
  readFile,
  unlink,
  writeFile,
} from '@dr.pogodin/react-native-fs';
import NetInfo from '@react-native-community/netinfo';
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { updatePreferenceRepository } from '../data/repositories/updatePreferenceRepository';
import { toNetworkKind } from '../domain/appUpdate/network';
import { androidPlatform } from '../services/appUpdate/androidPlatform';
import { createUpdateCoordinator } from '../services/appUpdate/updateCoordinator';

const PATH = `${DocumentDirectoryPath}/update-preferences.json`;

export const updater = createUpdateCoordinator({
  platform: androidPlatform,
  preferences: updatePreferenceRepository({
    read: async () => ((await exists(PATH)) ? readFile(PATH, 'utf8') : null),
    async write(content) {
      await writeFile(`${PATH}.tmp`, content, 'utf8');
      await unlink(PATH).catch(() => undefined);
      await moveFile(`${PATH}.tmp`, PATH);
    },
  }),
  network: async () => {
    const state = await NetInfo.fetch();
    return toNetworkKind(state.type, state.isConnected === true);
  },
  clock: Date.now,
});

export const useUpdate = () =>
  useSyncExternalStore(updater.subscribe, updater.getSnapshot);

export const useSettingsSheet = create<{
  open: boolean;
  setOpen: (open: boolean) => void;
}>(set => ({
  open: false,
  setOpen: open => set({ open }),
}));
