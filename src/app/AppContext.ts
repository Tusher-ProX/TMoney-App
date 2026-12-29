import { createContext, useContext } from 'react';
import type { BackupService } from '../services/backupService';
import type { Services } from '../services';
import type { BackupEngine } from '../sync/policyEngine';

export interface AppServices {
  services: Services;
  backup: BackupService;
  engine: BackupEngine;
}
export const AppContext = createContext<AppServices | null>(null);
export const useApp = () => useContext(AppContext)!;
