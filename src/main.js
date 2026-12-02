import './style.css'
// import heroImg from './assets/hero.png'
// import javascriptLogo from './assets/javascript.svg'
// import viteLogo from './assets/vite.svg'
// import { setupCounter } from './counter.js'
import { auth, db } from './firebase.js';

import { 
  //signUp,
   logIn, logOut, watchAuth } from './auth.js';
// import { watch } from 'rolldown/utils';
// import { log } from 'firebase/crashlytics';

import { getCandidateDocs, getExamFor } from './db.js';
const exam_list = document.querySelector("#exam-list");

const email_element = document.querySelector("#email");
const password_element = document.querySelector("#password");
const error_element = document.querySelector("#error-msg");
const auth_section = document.querySelector("#auth-section");
const app_section = document.querySelector("#app-section");
const user_info =  document.querySelector("#user-info");

console.log(auth, db);

// async function handleSignUp() {
//   error_element.textContent = "";

//   try {
//     await signUp(email_element.value, password_element.value);
//   } catch (e) {
//     error_element.textContent = e.code;
//   }
// }

async function handleLogIn() {
  error_element.textContent = "";

  try {
    await logIn(email_element.value, password_element.value);
  } catch (e) {
    error_element.textContent = e.code;
  }
}

async function handleLogOut() {
  error_element.textContent = "";

  try {
    await logOut(email_element.value, password_element.value);
  } catch (e) {
    error_element.textContent = e.code;
  }
}

function handleAuthChange(user) {
  if (user) {
    auth_section.hidden = true;
    app_section.hidden = false;
    user_info.textContent = "Signed in as " + user.email;
    showMyExams(user.uid);
    // window.location.href = "templates/landingPage.html"; just a test incase we want multi-page
  } else {
    auth_section.hidden = false;
    app_section.hidden = true;
    user_info.textContent = "";
  }
}

async function showMyExams(uid) {
  exam_list.textContent = "Loading...";
  try {
    const candidates = await getCandidateDocs(uid);
    console.log("My candidate docs:", candidates);
    exam_list.textContent = "";
    if (candidates.length === 0) {
      exam_list.textContent = "No exams assigned.";
      return;
    }
    for (const cand of candidates) {
      const exam = await getExamFor(cand.ref);

      // ---- changed part starts here ----
      const examId = cand.ref.parent.parent.id;
      const name = exam ? exam.scheduled_exam_name : "Exam " + examId;

      const li = document.createElement("li");
      const link = document.createElement("a");
      link.href = `/quiz.html?exam=${encodeURIComponent(examId)}&cand=${encodeURIComponent(cand.id)}`;
      link.textContent = `${name} (exam ${examId}, candidate ${cand.id})`;
      li.append(link);
      exam_list.append(li);
      // ---- changed part ends here ----
    }
  } catch (e) {
    console.error(e);
    error_element.textContent = e.code;
  }
}

//Tested with signup, but commented out incase it is not needed and remeber to removefully.
// document.querySelector("#signup-btn").addEventListener("click", handleSignUp);
document.querySelector("#login-btn").addEventListener("click", handleLogIn);
document.querySelector("#logout-btn").addEventListener("click", handleLogOut);


// Some explaination on how the auth change workflow happens. 
// Firstly, the below function "watchAth(handleAuthChange)" is what registers to firebase that on any authchanges, call the function anmed "handleAthChange". Technically what registers this s the onAuthStateChanged but the wrapper in auth.js called watchAuth only job is to call onAuthStateCHanged.
// The a user logs in, logs out or signs up the clalback function is triggered. Firebase is what calls the callback parameter/ function in thiscase it is "handleAuthChange".
// Firebase triggers the callbakc function with user if there is a valid user or null if there is not. we simply use this parameter to determine if to show/ hidethe app and login forms respectively.
watchAuth(handleAuthChange)