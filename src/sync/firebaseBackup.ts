/** Firebase is optional. Everything is loaded lazily so the app works without it. */
import googleConfig from '../config/google.json';
import { CloudStore } from './policyEngine';

export function firebaseAvailable(): boolean {
  if (!googleConfig.webClientId) {
    return false;
  }
  try {
    return require('@react-native-firebase/app').getApps().length > 0;
  } catch {
    return false;
  }
}

const auth = () => require('@react-native-firebase/auth');
const storage = () => require('@react-native-firebase/storage');
const fs = () => require('@dr.pogodin/react-native-fs');
const path = (uid: string, scope: string) =>
  `users/${uid}/backups/${scope}.json`;

export function currentUser(): { uid: string; email: string | null } | null {
  return firebaseAvailable() ? auth().getAuth().currentUser : null;
}

export function watchUser(listener: () => void): () => void {
  return firebaseAvailable()
    ? auth().onAuthStateChanged(auth().getAuth(), listener)
    : () => undefined;
}

export async function signInWithGoogle(): Promise<void> {
  const { GoogleSignin } = require('@react-native-google-signin/google-signin');
  GoogleSignin.configure({ webClientId: googleConfig.webClientId });
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const result = await GoogleSignin.signIn();
  if (result.type !== 'success') {
    return;
  }
  const credential = auth().GoogleAuthProvider.credential(result.data.idToken);
  await auth().signInWithCredential(auth().getAuth(), credential);
}

export async function signOutGoogle(): Promise<void> {
  const { GoogleSignin } = require('@react-native-google-signin/google-signin');
  GoogleSignin.configure({ webClientId: googleConfig.webClientId });
  await GoogleSignin.signOut();
  await auth().signOut(auth().getAuth());
}

export const firebaseCloud: CloudStore = {
  userId: () => currentUser()?.uid ?? null,
  async upload(uid, scope, content) {
    const { getStorage, ref, uploadString } = storage();
    await uploadString(ref(getStorage(), path(uid, scope)), content, 'raw', {
      contentType: 'application/json',
    });
  },
  async download(uid, scope) {
    const { getStorage, ref, writeToFile } = storage();
    const file = `${fs().CachesDirectoryPath}/restore-${scope}.json`;
    try {
      await writeToFile(ref(getStorage(), path(uid, scope)), file);
      return await fs().readFile(file, 'utf8');
    } finally {
      await fs()
        .unlink(file)
        .catch(() => undefined);
    }
  },
};
