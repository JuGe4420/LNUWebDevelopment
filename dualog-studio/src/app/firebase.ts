import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDGVeCsCu3HpvfS7faE1rVbHTPKD4LSqz4",
  authDomain: "dualogstudio.firebaseapp.com",
  projectId: "dualogstudio",
  storageBucket: "dualogstudio.firebasestorage.app",
  messagingSenderId: "265378556857",
  appId: "1:265378556857:web:a8358d33e55f7b74596468"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);