import { db } from "./firebase";
import { collectionGroup, query, where, getDocs, getDoc } from "firebase/firestore";

export async function getCandidateDocs(firebase_uid) {
    const q = query(collectionGroup(db, ))
}