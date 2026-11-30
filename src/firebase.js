
// This is our setup/ config fo the firebase app.
// Its purpose is to be our source file for connectiong to the firestore db, and authentication functions after we initialize the app.
// The firebas configcan be found by going tot he firebase console > setting > general and then copy the publicy allowd config which should be a matc for what is below.
// We import the following functions from firebase, and then makethemusuable to other files in our porject by adding the export keyword.


import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBVGzQl7nrp8uAc5mY5KqAh6RztLO45eU4",
  authDomain: "axis-external.firebaseapp.com",
  projectId: "axis-external",
  storageBucket: "axis-external.firebasestorage.app",
  messagingSenderId: "67389660095",
  appId: "1:67389660095:web:b568b85da7991b5a455f0a"
};

const app = initializeApp(firebaseConfig);

export const auth =  getAuth(app);

export const db = getFirestore(app);