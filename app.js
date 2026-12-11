"use strict";

/* SIGNUP_ENDPOINT: live capture for the free 1-Page Annual Fee Audit.
   FormSubmit AJAX delivers each signup to info@skillbinder.com (SkillBinder's
   own inbox). On success the visitor is sent to /thanks.html, which delivers
   the free audit PDF. See README.md in this folder for the full wiring notes. */
const SIGNUP_ENDPOINT = "https://formsubmit.co/ajax/info@skillbinder.com";

const MODES = {
  business:  { spend: 20000, currentRate: 1.0, targetRate: 2.0, fee: 95,
               note: "Business mode: for owners putting serious spend on one card." },
  household: { spend: 2500,  currentRate: 1.0, targetRate: 2.5, fee: 0,
               note: "Household mode: everyday family spending, on cards you already use." }
};
const STORAGE_KEY = "rewardwise-leak-calculator-v1";

const els = {
  spend: document.getElementById("spend"),
  currentRate: document.getElementById("current-rate"),
  targetRate: document.getElementById("target-rate"),
  fee: document.getElementById("fee"),
  error: document.getElementById("form-error"),
  headline: document.getElementById("result-headline"),
  outCurrent: document.getElementById("out-current"),
  outTarget: document.getElementById("out-target"),
  outGain: document.getElementById("out-gain"),
  outFive: document.getElementById("out-five"),
  barCurrent: document.getElementById("bar-current"),
  barTarget: document.getElementById("bar-target"),
  modeNote: document.getElementById("mode-note"),
  modeBusiness: document.getElementById("mode-business"),
  modeHousehold: document.getElementById("mode-household")
};

let mode = "business";

function money(n) {
  return "$" + Math.round(n).toLocaleString("en-US");
}

function readInputs() {
  const values = {
    spend: parseFloat(els.spend.value),
    currentRate: parseFloat(els.currentRate.value),
    targetRate: parseFloat(els.targetRate.value),
    fee: parseFloat(els.fee.value)
  };
  const fields = [
    [els.spend, values.spend, "Monthly card spend"],
    [els.currentRate, values.currentRate, "Current reward rate"],
    [els.targetRate, values.targetRate, "Target reward rate"],
    [els.fee, values.fee, "Annual fee"]
  ];
  let problem = "";
  for (const [el, v] of fields) {
    const bad = Number.isNaN(v) || v < 0;
    el.setAttribute("aria-invalid", bad ? "true" : "false");
    if (bad && !problem) problem = "Please enter numbers of zero or more in every field.";
  }
  for (const [el, v, label] of [[els.currentRate, values.currentRate, "Current reward rate"],
                                [els.targetRate, values.targetRate, "Target reward rate"]]) {
    if (!Number.isNaN(v) && v > 10) {
      el.setAttribute("aria-invalid", "true");
      problem = label + " cannot be more than 10%.";
    }
  }
  return { values, problem };
}

function calculate() {
  const { values, problem } = readInputs();
  if (problem) {
    els.error.textContent = problem;
    els.error.hidden = false;
    els.headline.textContent = "Check the numbers above to see your result.";
    return;
  }
  els.error.hidden = true;
  const currentAnnual = values.spend * 12 * values.currentRate / 100;
  const targetAnnual  = values.spend * 12 * values.targetRate / 100;
  const gain = targetAnnual - currentAnnual - values.fee;
  const fiveYear = gain * 5;

  if (gain <= 0) {
    els.headline.textContent = "Your current card is already the better deal";
  } else {
    els.headline.textContent = "You are leaving " + money(gain) + " a year on the table";
  }
  els.outCurrent.textContent = money(currentAnnual);
  els.outTarget.textContent  = money(targetAnnual);
  els.outGain.textContent    = money(gain);
  els.outFive.textContent    = money(fiveYear);

  const max = Math.max(currentAnnual, targetAnnual, 1);
  els.barCurrent.style.width = (currentAnnual / max * 100) + "%";
  els.barTarget.style.width  = (targetAnnual / max * 100) + "%";

  save(values);
}

function save(values) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode, values }));
  } catch (e) { /* storage unavailable — calculator still works */ }
}

function restore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || !MODES[data.mode] || !data.values) return false;
    setMode(data.mode, false);
    els.spend.value = data.values.spend;
    els.currentRate.value = data.values.currentRate;
    els.targetRate.value = data.values.targetRate;
    els.fee.value = data.values.fee;
    return true;
  } catch (e) {
    return false;
  }
}

function setMode(next, resetValues) {
  mode = next;
  els.modeBusiness.setAttribute("aria-pressed", mode === "business" ? "true" : "false");
  els.modeHousehold.setAttribute("aria-pressed", mode === "household" ? "true" : "false");
  els.modeNote.textContent = MODES[mode].note;
  if (resetValues) {
    const d = MODES[mode];
    els.spend.value = d.spend;
    els.currentRate.value = d.currentRate;
    els.targetRate.value = d.targetRate;
    els.fee.value = d.fee;
  }
  calculate();
}

for (const el of [els.spend, els.currentRate, els.targetRate, els.fee]) {
  el.addEventListener("input", calculate);
}
els.modeBusiness.addEventListener("click", () => setMode("business", true));
els.modeHousehold.addEventListener("click", () => setMode("household", true));
document.getElementById("reset-btn").addEventListener("click", () => setMode(mode, true));
document.getElementById("print-btn").addEventListener("click", () => window.print());
document.getElementById("calc-form").addEventListener("submit", (e) => e.preventDefault());

document.getElementById("signup-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const status = document.getElementById("signup-status");
  const email = document.getElementById("email").value.trim();
  if (!email) {
    status.textContent = "Please enter your email address.";
    return;
  }
  try {
    const res = await fetch(SIGNUP_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        email,
        _subject: "RewardWise — free 1-Page Annual Fee Audit signup",
        _template: "table",
        source: "rewardwise-1pct-leak-calculator",
        page: "https://rewardwise.app/"
      })
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data || !(data.success === true || data.success === "true")) {
      throw new Error("signup failed");
    }
    status.textContent = "Thanks — your free audit is ready on the next screen.";
    window.location.href = "/thanks.html";
  } catch (err) {
    status.textContent = "That did not go through. Please try again.";
  }
});

if (!restore()) {
  setMode("business", true);
} else {
  calculate();
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("service-worker.js").catch(() => {});
  });
}
