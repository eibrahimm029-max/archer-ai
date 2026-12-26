import { createApp } from './app.ts';
import { firestoreWriter } from './sync/firestore.ts';
import { firebaseVerifier } from './auth/firebase.ts';
import { loadConfig } from './config/config.ts';
import { filePersistence } from './persistence/persistence.ts';

const c = loadConfig(process.env);
createApp(c.secret, c.owner, { write: firestoreWriter(process.env.FIREBASE_SERVICE_ACCOUNT), firebase: firebaseVerifier(c.firebaseProjectId), origins: c.origins, persistence: c.dataFile ? filePersistence(c.dataFile) : undefined })
  .listen(c.port, () => console.log(`listening on ${c.port}${c.dataFile ? '' : ' (data is NOT saved)'}`));
