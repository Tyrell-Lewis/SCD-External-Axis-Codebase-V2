import { db } from "./firebase";
import { collectionGroup, query, where, getDocs, getDoc, collection, doc, updateDoc } from "firebase/firestore";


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

// One candidate doc, by its exact path (no searching needed once we know the ids)
export async function getCandidate(examId, candId) {
  const ref = doc(db, "scheduled_exams", examId, "scheduled_exam_candidates", candId);
  const snap = await getDoc(ref);
  return snap.exists() ? { id: snap.id, ref, ...snap.data() } : null;
}

// This person's questions, each joined to its shared content by question_id
export async function getQuizData(candidate) {
  const examRef = candidate.ref.parent.parent;
  const [sharedSnap, mineSnap] = await Promise.all([
    getDocs(collection(examRef, "scheduled_exam_questions")),
    getDocs(collection(candidate.ref, "candidate_exam_questions")),
  ]);

  const shared = new Map();
  sharedSnap.docs.forEach((d) => shared.set(String(d.data().question_id), d.data()));

  return mineSnap.docs.map((d) => ({
    id: d.id,
    ref: d.ref,
    ...d.data(),
    question: shared.get(String(d.data().question_id)) || null,
  }));
}

// Write only the response field on one of this person's answer docs
export function saveResponse(responseRef, value) {
  return updateDoc(responseRef, { response: value });
}