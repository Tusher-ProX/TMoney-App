export type NetworkKind = 'wifi' | 'mobile' | 'other' | 'none';

export function toNetworkKind(type: string, connected: boolean): NetworkKind {
  if (!connected) {
    return 'none';
  }
  if (type === 'wifi' || type === 'ethernet') {
    return 'wifi';
  }
  return type === 'cellular' ? 'mobile' : 'other';
}

export const NETWORK_LABEL: Record<NetworkKind, string> = {
  wifi: 'Wi-Fi',
  mobile: 'Mobile data',
  other: 'Other network',
  none: 'Offline',
};

/** Anything that is not Wi-Fi or Ethernet is treated like mobile data. */
export function canDownload(
  kind: NetworkKind,
  allowMobile: boolean,
  allowOnce: boolean,
): boolean {
  return kind === 'wifi' || (kind !== 'none' && (allowMobile || allowOnce));
}
