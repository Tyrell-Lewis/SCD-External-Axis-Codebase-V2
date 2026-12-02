import { watchAuth } from "./auth.js";
import { getCandidate, getQuizData, saveResponse  } from "./db.js";

const status = document.querySelector("#status");
const questions_element = document.querySelector("#questions");
const save_status = document.querySelector("#save-status");

// Which exam and candidate did the link point at?
const params = new URLSearchParams(window.location.search);
const examId = params.get("exam");
const candId = params.get("cand");


async function save(item, value) {
  save_status.textContent = "Saving...";
  try {
    await saveResponse(item.ref, value);
    item.response = value;
    save_status.textContent = "Saved at " + new Date().toLocaleTimeString();
  } catch (e) {
    console.error(e);
    save_status.textContent = "Could not save: " + e.code;
  }
}

function line(tag, text) {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}

// One row: an input plus its label text
function choiceRow(input, text) {
  const row = document.createElement("div");
  const label = document.createElement("label");
  label.append(input, " " + text);
  row.append(label);
  return row;
}

function renderQuestion(item, number) {
  const box = document.createElement("fieldset");
  const q = item.question;

  let title = "Question " + number;
  if (q && q.points_worth) title += " (" + q.points_worth + " pts)";
  box.append(line("legend", title));

  if (!q) {
    box.append(line("p", "This question's content is missing."));
    return box;
  }

  box.append(line("p", q.description));

  if (q.question_type === "mcq") {
    for (const choice of (q.mcq_choices || [])) {
      const input = document.createElement("input");
      input.type = "radio";
      input.name = "q-" + item.id;      // same name = only one can be picked
      input.checked = String(item.response) === String(choice.choice_id);
      input.addEventListener("change", () => save(item, choice.choice_id));
      box.append(choiceRow(input, choice.choice_description));
    }
  } else if (q.question_type === "multiple_select") {
    const saved = Array.isArray(item.response) ? item.response.map(String) : [];
    const selected = new Set(saved);
    for (const choice of (q.multiple_select_choices || [])) {
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = selected.has(String(choice.choice_id));
      input.addEventListener("change", () => {
        if (input.checked) selected.add(String(choice.choice_id));
        else selected.delete(String(choice.choice_id));
        const value = q.multiple_select_choices
          .filter((c) => selected.has(String(c.choice_id)))
          .map((c) => c.choice_id);
        save(item, value);
      });
      box.append(choiceRow(input, choice.choice_description));
    }
  } else if (q.question_type === "essay") {
    const box_text = document.createElement("textarea");
    box_text.rows = 5;
    box_text.cols = 60;
    box_text.value = typeof item.response === "string" ? item.response : "";
    box_text.addEventListener("change", () => save(item, box_text.value));
    box.append(box_text);
  } else {
    box.append(line("p", "Unsupported question type: " + q.question_type));
  }
  return box;
}

function renderQuestions(items) {
  const ordered = [...items].sort((a, b) =>
    ((a.exam_section_id || 0) - (b.exam_section_id || 0)) ||
    ((a.exam_question_id || 0) - (b.exam_question_id || 0)));
  questions_element.replaceChildren();
  ordered.forEach((item, i) => questions_element.append(renderQuestion(item, i + 1)));
}

watchAuth(async (user) => {
  if (!user) { window.location.href = "/index.html"; return; }
  if (!examId || !candId) { window.location.href = "/index.html"; return; }

  try {
    const candidate = await getCandidate(examId, candId);
    if (!candidate || candidate.firebase_uid !== user.uid) {
      status.textContent = "This exam is not assigned to your account.";
      return;
    }
    const items = await getQuizData(candidate);
    console.log("Candidate:", candidate);
    console.log("Questions joined:", items);
    renderQuestions(items);
    status.textContent = `Loaded ${items.length} questions.`;
  } catch (e) {
    console.error(e);
    status.textContent = "Could not load: " + e.code;
  }
});