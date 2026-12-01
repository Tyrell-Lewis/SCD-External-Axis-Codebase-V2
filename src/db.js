import { db } from "./firebase";
import { collectionGroup, query, where, getDocs, getDoc } from "firebase/firestore";


//This function is responsible for searching all collection/sub-collections for the given name an only for persons who have access given the passed in firebase_uid
export async function getCandidateDocs(firebase_uid) {
    const q = query(collectionGroup(db, "scheduled_exam_candidates"), where("firebase_uid", "==", firebase_uid));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => ({ id: d.id, ref: d.ref, ...d.data() }));
}


// The exam doc that sits two levels above a candidate doc
export async function getExamFor(candidateRef) {
  const examRef = candidateRef.parent.parent;
  const snap = await getDoc(examRef);
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}