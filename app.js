// app.js - client for Matt's Fitness Tracker (sporty dark theme)
const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbxYD6nAD5KAYjErvrv78-dsVm3sNsYh_ntR0j3dTuDhjtVSuCq1NQWsz0jigRH9-D92/exec";
const SECRET = "matt2025secret";

// UI elements
const workoutDayEl = document.getElementById('workoutDay');
const exerciseEl = document.getElementById('exercise');
const setNumberEl = document.getElementById('setNumber');
const repsEl = document.getElementById('reps');
const weightEl = document.getElementById('weight');
const notesEl = document.getElementById('notes');
const submitBtn = document.getElementById('submitBtn');
const statusEl = document.getElementById('status');
const lastSyncEl = document.getElementById('lastSync');
const markCompleteBtn = document.getElementById('markComplete');

const historyListEl = document.getElementById('historyList');
const historyLimitEl = document.getElementById('historyLimit');
const refreshHistoryBtn = document.getElementById('refreshHistory');

function showStatus(msg, ok=true) {
  statusEl.textContent = msg;
  statusEl.className = ok ? 'status success' : 'status error';
  if (ok) {
    lastSyncEl.textContent = 'Last sync: ' + new Date().toLocaleString();
  }
}

// POST helper with offline queue
const QUEUE_KEY = 'matt_tracker_queue';

async function remotePost(payload) {
  try {
    const res = await fetch(WEB_APP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    return data;
  } catch (err) {
    throw err;
  }
}

async function postLog(payload) {
  try {
    const data = await remotePost(payload);
    if (data && data.status === 'success') {
      showStatus('Logged ✓');
      return true;
    } else {
      showStatus('Error: ' + (data && data.message ? data.message : 'unknown'), false);
      return false;
    }
  } catch (err) {
    // save to local queue
    const q = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
    q.push(payload);
    localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
    showStatus('Saved offline. Will sync when online.', true);
    return true;
  }
}

submitBtn.addEventListener('click', async () => {
  submitBtn.disabled = true;
  const exerciseName = exerciseEl.value === 'Other' ? (prompt('Enter exercise name:') || 'Other') : exerciseEl.value;
  const payload = {
    secret: SECRET,
    workoutDay: workoutDayEl.value,
    exercise: exerciseName,
    setNumber: setNumberEl.value,
    reps: repsEl.value,
    weight: weightEl.value,
    notes: notesEl.value
  };
  const ok = await postLog(payload);
  if (ok) {
    setNumberEl.value = parseInt(setNumberEl.value || '1') + 1;
    notesEl.value = '';
    loadHistory(); // refresh after successful log
  }
  submitBtn.disabled = false;
});

markCompleteBtn.addEventListener('click', async () => {
  markCompleteBtn.disabled = true;
  const payload = {
    secret: SECRET,
    workoutDay: workoutDayEl.value,
    exercise: 'WORKOUT_COMPLETE',
    setNumber: '',
    reps: '',
    weight: '',
    notes: 'Completed workout'
  };
  await postLog(payload);
  markCompleteBtn.disabled = false;
  loadHistory();
});

// Offline queue processing
async function sendQueue() {
  const q = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
  if (!q.length) return;
  for (let i=0;i<q.length;i++) {
    try {
      const data = await remotePost(q[i]);
      if (data && data.status === 'success') {
        q.splice(i,1); i--;
      } else {
        break;
      }
    } catch (err) {
      break;
    }
  }
  localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
}

window.addEventListener('online', sendQueue);
window.addEventListener('load', () => {
  sendQueue();
  loadHistory();
});

// HISTORY: fetch last N rows from the Apps Script GET endpoint
async function loadHistory() {
  historyListEl.textContent = 'Loading…';
  const limit = historyLimitEl.value || '50';
  try {
    const res = await fetch(WEB_APP_URL + '?action=history&limit=' + encodeURIComponent(limit));
    const data = await res.json();
    if (!data || !data.status || data.status !== 'success') {
      historyListEl.innerHTML = '<div class="error">Unable to load history</div>';
      return;
    }
    const rows = data.rows || [];
    if (!rows.length) {
      historyListEl.innerHTML = '<div class="muted">No history yet</div>';
      return;
    }
    // build table
    let html = '<table class="hist-table"><thead><tr><th>Date</th><th>Workout</th><th>Exercise</th><th>Reps</th><th>Weight</th><th>Notes</th></tr></thead><tbody>';
    rows.forEach(r=>{
      html += `<tr><td>${escapeHtml(r.Timestamp)}</td><td>${escapeHtml(r.WorkoutDay)}</td><td>${escapeHtml(r.Exercise)}</td><td>${escapeHtml(r.Reps)}</td><td>${escapeHtml(r.Weight)}</td><td>${escapeHtml(r.Notes)}</td></tr>`;
    });
    html += '</tbody></table>';
    historyListEl.innerHTML = html;
  } catch (err) {
    historyListEl.innerHTML = '<div class="error">Network error</div>';
  }
}

refreshHistoryBtn.addEventListener('click', loadHistory);
historyLimitEl.addEventListener('change', loadHistory);

function escapeHtml(s) {
  if (s === null || s === undefined) return '';
  return String(s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
}
