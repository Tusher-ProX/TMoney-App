/** Device file access for JSON export/import and safety snapshots. */
import {
  CachesDirectoryPath,
  DocumentDirectoryPath,
  exists,
  readFile,
  stat,
  unlink,
  writeFile,
} from '@dr.pogodin/react-native-fs';
import {
  errorCodes,
  isErrorWithCode,
  keepLocalCopy,
  pick,
  saveDocuments,
  types,
} from '@react-native-documents/picker';
import { ImportError } from '../domain/errors';
import { BackupScope } from '../domain/types';
import { MAX_IMPORT_CHARS } from './backupValidation';

const snapshotPath = (scope: BackupScope) =>
  `${DocumentDirectoryPath}/safety-${scope}.json`;

export const saveSafetySnapshot = (scope: BackupScope, content: string) =>
  writeFile(snapshotPath(scope), content, 'utf8');

export async function readSafetySnapshot(
  scope: BackupScope,
): Promise<string | null> {
  return (await exists(snapshotPath(scope)))
    ? readFile(snapshotPath(scope), 'utf8')
    : null;
}

const cancelled = (error: unknown) =>
  isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED;

/** Returns false if the user cancelled. */
export async function exportToFile(
  fileName: string,
  content: string,
): Promise<boolean> {
  const temp = `${CachesDirectoryPath}/${fileName}`;
  await writeFile(temp, content, 'utf8');
  try {
    const [result] = await saveDocuments({
      sourceUris: [`file://${temp}`],
      mimeType: 'application/json',
      fileName,
    });
    if (result.error) {
      throw new Error(result.error);
    }
    return true;
  } catch (error) {
    if (cancelled(error)) {
      return false;
    }
    throw error;
  } finally {
    await unlink(temp).catch(() => undefined);
  }
}

/** Returns null if the user cancelled. */
export async function pickJsonFile(): Promise<string | null> {
  try {
    const [file] = await pick({
      type: [types.json, types.plainText, types.allFiles],
    });
    const [copy] = await keepLocalCopy({
      files: [{ uri: file.uri, fileName: 'import.json' }],
      destination: 'cachesDirectory',
    });
    if (copy.status !== 'success') {
      throw new Error(copy.copyError);
    }
    const path = decodeURIComponent(copy.localUri.replace('file://', ''));
    try {
      if ((await stat(path)).size > MAX_IMPORT_CHARS) {
        throw new ImportError('too_large', 'The file is larger than 20 MB.');
      }
      return await readFile(path, 'utf8');
    } finally {
      await unlink(path).catch(() => undefined);
    }
  } catch (error) {
    if (cancelled(error)) {
      return null;
    }
    throw error;
  }
}
