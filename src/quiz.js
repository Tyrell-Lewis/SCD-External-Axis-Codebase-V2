import { watchAuth } from "./auth.js";
import { getCandidate, getExamFor, startExam, getQuizData, saveResponse, submitExam } from "./db.js";

const status = document.querySelector("#status");
const save_status = document.querySelector("#save-status");
const timer_element = document.querySelector("#timer");
const start_section = document.querySelector("#start-section");
const questions_element = document.querySelector("#questions");
const submit_btn = document.querySelector("#submit-btn");

// Which exam and candidate did the link point at?
const params = new URLSearchParams(window.location.search);
const examId = params.get("exam");
const candId = params.get("cand");

let timerInterval = null;
let candidateRef = null;
let orderedItems = [];          // the questions in the order they are shown
let finished = false;           // true once submitted or time is up: nothing can change any more
let submitting = false;         // true while a submit is in progress
const pendingSaves = new Set(); // saves that have been sent but not finished yet

// ---------- small helpers ----------
function line(tag, text) {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}

function choiceRow(input, text) {
  const row = document.createElement("div");
  const label = document.createElement("label");
  label.append(input, " " + text);
  row.append(label);
  return row;
}

function setInputsDisabled(disabled) {
  document.querySelectorAll("#questions input, #questions textarea")
    .forEach((el) => (el.disabled = disabled));
}

// Final state: no more changes. Used for both "submitted" and "time's up".
function lockEverything() {
  finished = true;
  clearInterval(timerInterval);
  setInputsDisabled(true);
  submit_btn.hidden = true;
}

// Has this question been answered?
function isAnswered(item) {
  const r = item.response;
  if (item.question_type === "mcq") return r !== null && r !== undefined;
  if (item.question_type === "multiple_select") return Array.isArray(r) && r.length > 0;
  return typeof r === "string" && r.trim() !== "";   // essay
}

// ---------- saving ----------
async function save(item, value) {
  if (finished) return;
  save_status.textContent = "Saving...";

  // Start the save, and remember it so Submit can wait for it to finish
  const job = saveResponse(item.ref, value)
    .then(() => {
      item.response = value;
      item.saveFailed = false;
      save_status.textContent = "Saved at " + new Date().toLocaleTimeString();
    })
    .catch((e) => {
      item.saveFailed = true;
      console.error(e);
      save_status.textContent = e.code === "permission-denied"
        ? "Could not save. Your time may be up."
        : "Could not save: " + e.code;
    });

  pendingSaves.add(job);
  await job;
  pendingSaves.delete(job);
}

// ---------- drawing the questions ----------
function renderQuestion(item, number) {
  const box = document.createElement("fieldset");

  let title = "Question " + number;
  if (item.points_worth) title += " (" + item.points_worth + " pts)";
  box.append(line("legend", title));
  box.append(line("p", item.description));

  if (item.question_type === "mcq") {
    for (const choice of (item.mcq_choices || [])) {
      const input = document.createElement("input");
      input.type = "radio";
      input.name = "q-" + item.id;
      input.checked = String(item.response) === String(choice.choice_id);
      input.addEventListener("change", () => save(item, choice.choice_id));
      box.append(choiceRow(input, choice.choice_description));
    }
  } else if (item.question_type === "multiple_select") {
    const selected = new Set(Array.isArray(item.response) ? item.response.map(String) : []);
    for (const choice of (item.multiple_select_choices || [])) {
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = selected.has(String(choice.choice_id));
      input.addEventListener("change", () => {
        if (input.checked) selected.add(String(choice.choice_id));
        else selected.delete(String(choice.choice_id));
        const value = item.multiple_select_choices
          .filter((c) => selected.has(String(c.choice_id)))
          .map((c) => c.choice_id);
        save(item, value);
      });
      box.append(choiceRow(input, choice.choice_description));
    }
  } else if (item.question_type === "essay") {
    const text = document.createElement("textarea");
    text.rows = 5;
    text.cols = 60;
    text.maxLength = 5000;
    text.value = typeof item.response === "string" ? item.response : "";
    text.addEventListener("change", () => save(item, text.value));
    box.append(text);
  } else {
    box.append(line("p", "Unsupported question type: " + item.question_type));
  }
  return box;
}

function renderQuestions(items) {
  orderedItems = [...items].sort((a, b) =>
    ((a.exam_section_id || 0) - (b.exam_section_id || 0)) ||
    ((a.exam_question_id || 0) - (b.exam_question_id || 0)));
  questions_element.replaceChildren();
  orderedItems.forEach((item, i) => questions_element.append(renderQuestion(item, i + 1)));
}

// ---------- submitting ----------
async function handleSubmit() {
  if (finished || submitting) return;
  submitting = true;
  submit_btn.disabled = true;
  status.textContent = "";

  try {
    // 1. Wait for any answers still being saved (for example a text box just clicked out of)
    await Promise.allSettled([...pendingSaves]);

    if (orderedItems.some((item) => item.saveFailed)) {
      status.textContent = "Some answers could not be saved. Check your connection, then try again.";
      return;
    }

    // 2. Every question must be answered
    const missing = [];
    orderedItems.forEach((item, i) => { if (!isAnswered(item)) missing.push(i + 1); });
    if (missing.length > 0) {
      status.textContent = "Please answer every question before submitting. Unanswered: " + missing.join(", ");
      return;
    }

    // 3. Ask for confirmation
    const ok = confirm("Submit your answers? You will not be able to change them afterwards.");
    if (!ok || finished) return;   // cancelled, or time ran out while the box was open

    // 4. Lock the inputs and send the submission
    setInputsDisabled(true);
    try {
      await submitExam(candidateRef);
      lockEverything();
      timer_element.textContent = "";
      status.textContent = "Submitted. Your answers have been recorded.";
    } catch (e) {
      console.error(e);
      if (!finished) setInputsDisabled(false);   // let them try again if time remains
      status.textContent = "Could not submit: " + e.code + ". Your saved answers are safe, please try again.";
    }
  } finally {
    submitting = false;
    if (!finished) submit_btn.disabled = false;
  }
}

// ---------- the countdown (display only) ----------
// The real deadline is enforced by the rules using Google's clock.
function startTimer(endMs) {
  clearInterval(timerInterval);
  function update() {
    const left = endMs - Date.now();
    if (left <= 0) {
      lockEverything();
      timer_element.textContent = "Time's up.";
      status.textContent = "Time's up. No more answers are accepted.";
      return;
    }
    const s = Math.floor(left / 1000);
    timer_element.textContent = "Time left: " +
      String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
  }
  update();
  timerInterval = setInterval(update, 1000);
}

// ---------- the screens ----------
async function showQuiz(candidate) {
  candidateRef = candidate.ref;
  start_section.hidden = true;
  status.textContent = "Loading questions...";
  const items = await getQuizData(candidate);
  renderQuestions(items);
  status.textContent = "";
  submit_btn.hidden = false;
  submit_btn.onclick = handleSubmit;
  startTimer(candidate.end_time.toMillis());
}

function showStartScreen(candidate, exam) {
  document.querySelector("#exam-title").textContent = exam.scheduled_exam_name;
  document.querySelector("#exam-info").textContent =
    "Duration: " + exam.duration_minutes + " minutes. " +
    "The exam closes for everyone at " + exam.end_time.toDate().toLocaleString() + ".";
  start_section.hidden = false;
  status.textContent = "";

  const button = document.querySelector("#start-btn");
  button.onclick = async () => {
    button.disabled = true;
    status.textContent = "Starting...";
    try {
      const started = await startExam(candidate, exam);
      await showQuiz(started);
    } catch (e) {
      console.error(e);
      status.textContent = "Could not start: " + e.code;
      button.disabled = false;
    }
  };
}

// ---------- entry point ----------
watchAuth(async (user) => {
  if (!user || !examId || !candId) { window.location.href = "/index.html"; return; }
  try {
    const candidate = await getCandidate(examId, candId);
    if (!candidate || candidate.firebase_uid !== user.uid) {
      status.textContent = "This exam is not assigned to your account.";
      return;
    }
    if (candidate.is_submitted) {
      status.textContent = "You have already submitted this exam.";
      return;
    }
    const exam = await getExamFor(candidate.ref);
    if (!exam || !exam.start_time || !exam.end_time || !exam.duration_minutes) {
      status.textContent = "This exam has not been scheduled yet.";
      return;
    }

    if (candidate.end_time) {
      await showQuiz(candidate);          // already started: go straight back in
    } else {
      showStartScreen(candidate, exam);   // not started: show the Start button
    }
  } catch (e) {
    console.error(e);
    status.textContent = "Could not load: " + e.code;
  }
});