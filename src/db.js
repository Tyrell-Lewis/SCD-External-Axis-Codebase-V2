import { db } from "./firebase";
import { collectionGroup, collection, doc, query, where, getDocs, getDoc, updateDoc, serverTimestamp, Timestamp } from "firebase/firestore";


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
  const snap = await getDocs(collection(candidate.ref, "candidate_exam_questions"));
  return snap.docs.map((d) => ({ id: d.id, ref: d.ref, ...d.data() }));
}

// Write only the response field on one of this person's answer docs
export function saveResponse(responseRef, value) {
  return updateDoc(responseRef, { response: value });
}

// true if timestamp a is earlier than timestamp b (compares seconds, then nanoseconds)
function isBefore(a, b) {
  return a.seconds < b.seconds || (a.seconds === b.seconds && a.nanoseconds < b.nanoseconds);
}

// Starting an exam happens in two writes, because Google must stamp the start time first
export async function startExam(candidate, exam) {
  // Write 1: Google stamps start_time (skipped if a previous attempt already did this)
  if (!candidate.start_time) {
    await updateDoc(candidate.ref, { start_time: serverTimestamp() });
  }

  // Read it back to learn exactly what Google stamped
  let snap = await getDoc(candidate.ref);
  const start = snap.data().start_time;

  // Write 2: end_time = start + duration, but never later than the exam's own end
  if (!snap.data().end_time) {
    const planned = new Timestamp(start.seconds + exam.duration_minutes * 60, start.nanoseconds);
    const end = isBefore(planned, exam.end_time) ? planned : exam.end_time;
    await updateDoc(candidate.ref, { end_time: end });
    snap = await getDoc(candidate.ref);
  }
  return { id: snap.id, ref: candidate.ref, ...snap.data() };
}

// Mark the exam as submitted. Google stamps the time.
export function submitExam(candidateRef) {
  return updateDoc(candidateRef, { is_submitted: true, submitted_time: serverTimestamp() });
}