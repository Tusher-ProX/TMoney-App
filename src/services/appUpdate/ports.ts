import { NetworkKind } from '../../domain/appUpdate/network';

export interface InstalledApp {
  version: string;
  versionCode: number;
}
export interface ApkInfo {
  packageName: string;
  version: string;
  versionCode: number;
  /** null when this Android version cannot read it; the system installer still enforces it. */
  signatureMatches: boolean | null;
}
export interface UpdatePlatform {
  installed(): Promise<InstalledApp>;
  getText(
    url: string,
    hosts: string[],
    headers: Record<string, string>,
    maxBytes: number,
  ): Promise<{ status: number; body: string }>;
  download(
    url: string,
    hosts: string[],
    expectedSize: number,
    allowMobile: boolean,
    onProgress: (received: number) => void,
  ): Promise<{ size: number; sha256: string }>;
  cancelDownload(): void;
  inspectApk(): Promise<ApkInfo>;
  canInstall(): Promise<boolean>;
  openInstallSettings(): Promise<void>;
  install(sha256: string): Promise<void>;
  deleteDownload(): Promise<void>;
}

export interface UpdatePreferences {
  allowMobileData: boolean;
  lastSuccessfulCheck: number | null;
  postponed: { version: string; at: number } | null;
  mandatory: {
    version: string;
    minimumSupportedVersion: string;
    notes: string;
  } | null;
  pendingInstall: string | null;
}
export interface PreferenceStore {
  load(): Promise<UpdatePreferences>;
  save(patch: Partial<UpdatePreferences>): Promise<UpdatePreferences>;
}
export type NetworkReader = () => Promise<NetworkKind>;
