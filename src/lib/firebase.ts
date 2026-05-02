import { initializeApp } from 'firebase/app';
import { getAuth, setPersistence, browserLocalPersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import { doc, getDocFromServer } from 'firebase/firestore';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, (firebaseConfig as any).firestoreDatabaseId);
export const auth = getAuth(app);
auth.useDeviceLanguage(); // Use device language or set to 'ar' explicitly
export const storage = getStorage(app);

// Connectivity check as per instructions
async function testConnection() {
  try {
    await setPersistence(auth, browserLocalPersistence);
    // Use a slight delay to ensure persistence is initialized
    setTimeout(async () => {
      try {
        // Just try a simple read to check connectivity
        await getDocFromServer(doc(db, 'test', 'handshake'));
        console.log("Firebase: Connected.");
      } catch (error: any) {
        // All these are "success" in terms of connectivity (the server responded)
        if (error.code === 'not-found' || error.code === 'permission-denied') {
          console.log("Firebase: Connected (checked).");
        } else {
          console.warn("Firebase connectivity check issue:", error.message);
        }
      }
    }, 2000);
  } catch (error: any) {
    console.error("Firebase init issue:", error.message);
  }
}
testConnection();
