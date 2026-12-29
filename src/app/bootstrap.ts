import NetInfo from '@react-native-community/netinfo';
import { migrate } from '../data/migrations';
import { openDeviceDatabase } from '../data/opSqlite';
import { backupService } from '../services/backupService';
import { createContext } from '../services/context';
import { saveSafetySnapshot } from '../services/files';
import { createServices } from '../services';
import { useStore } from '../store/useApp';
import { firebaseCloud } from '../sync/firebaseBackup';
import { BackupEngine, createBackupEngine } from '../sync/policyEngine';
import { version } from '../../package.json';
import { AppServices } from './AppContext';

export async function bootstrap(): Promise<
  AppServices & { db: ReturnType<typeof openDeviceDatabase> }
> {
  const db = openDeviceDatabase();
  await migrate(db);
  let engine: BackupEngine | null = null;
  const context = createContext(db, {
    changed: feature => {
      useStore.getState().refresh();
      engine?.onChange(feature).catch(() => undefined);
    },
  });
  const services = createServices(context);
  await services.options.seedDefaults();
  const backup = backupService(context, version, saveSafetySnapshot);
  engine = createBackupEngine({
    db,
    backup,
    cloud: firebaseCloud,
    clock: context.clock,
    onStatus: () => useStore.getState().refresh(),
    network: async () => {
      const state = await NetInfo.fetch();
      return { connected: state.isConnected === true, type: state.type };
    },
  });
  return { db, services, backup, engine };
}
