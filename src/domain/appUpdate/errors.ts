export type UpdateErrorCode =
  | 'NO_INTERNET'
  | 'SERVICE_UNAVAILABLE'
  | 'INVALID_METADATA'
  | 'DOWNLOAD_FAILED'
  | 'NETWORK_CHANGED'
  | 'CHECKSUM_MISMATCH'
  | 'INVALID_APK'
  | 'CANCELLED';

/** Messages from TM-UPD-005 §13. Internal details are never shown. */
export const UPDATE_MESSAGES: Record<UpdateErrorCode, string> = {
  NO_INTERNET: 'No internet connection. Please try again later.',
  SERVICE_UNAVAILABLE: 'Update service is temporarily unavailable.',
  INVALID_METADATA: 'Update information could not be verified.',
  DOWNLOAD_FAILED: 'Download failed. Please try again.',
  NETWORK_CHANGED: 'Network changed. Download paused for your safety.',
  CHECKSUM_MISMATCH: 'Downloaded file failed integrity verification.',
  INVALID_APK: 'This update package is not valid.',
  CANCELLED: 'Download cancelled.',
};

export class UpdateError extends Error {
  constructor(public code: UpdateErrorCode, public detail = '') {
    super(UPDATE_MESSAGES[code]);
    this.name = 'UpdateError';
  }
}
