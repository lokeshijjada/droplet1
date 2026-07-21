import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyAPZUDFYWKiEuBTJiAc1TjIaZPoXYllJIc",
  authDomain: "gen-lang-client-0253072562.firebaseapp.com",
  projectId: "gen-lang-client-0253072562",
  storageBucket: "gen-lang-client-0253072562.firebasestorage.app",
  messagingSenderId: "1026336295450",
  appId: "1:1026336295450:web:92fb4940294216f1a65fa3"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
