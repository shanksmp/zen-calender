/**
 * ZenCalendar Tab - Focus Mode Engine
 * Manages countdown state and persistent UI across new tabs.
 */

const elements = {
  trigger: document.getElementById('focusTrigger'),
  menu: document.getElementById('focusMenu'),
  setupMode: document.getElementById('setupMode'),
  activeMode: document.getElementById('activeMode'),
  timerDisplay: document.getElementById('timerDisplay'),
  durationInput: document.getElementById('focusDuration'),
  noteInput: document.getElementById('focusNote'),
  startBtn: document.getElementById('startFocusBtn'),
  stopBtn: document.getElementById('stopFocusBtn'),
  currentNote: document.getElementById('currentNoteDisplay'),
  arrowIcon: document.getElementById('dropdownArrow')
};

let timerInterval;

// Toggle Dropdown
elements.trigger.addEventListener('click', (e) => {
  // Prevent toggling if they are clicking inside the menu
  if (!elements.menu.contains(e.target)) {
    elements.menu.classList.toggle('hidden');
    const isExpanded = !elements.menu.classList.contains('hidden');
    elements.trigger.setAttribute('aria-expanded', isExpanded);
    elements.arrowIcon.style.transform = isExpanded ? 'rotate(180deg)' : 'rotate(0deg)';
  }
});

// Close dropdown if clicking outside
// Close dropdown if clicking outside BOTH the trigger AND the menu
document.addEventListener('click', (e) => {
  const clickedOutsideTrigger = !elements.trigger.contains(e.target);
  const clickedOutsideMenu = !elements.menu.contains(e.target);
  
  if (clickedOutsideTrigger && clickedOutsideMenu && !elements.menu.classList.contains('hidden')) {
    elements.menu.classList.add('hidden');
    elements.arrowIcon.style.transform = 'rotate(0deg)';
  }
});

// Start Focus Session
elements.startBtn.addEventListener('click', () => {
  const durationMins = parseInt(elements.durationInput.value) || 25;
  const note = elements.noteInput.value.trim() || "Deep Work";
  
  const endTime = Date.now() + durationMins * 60 * 1000;

  chrome.storage.local.set({ 
    focusActive: true, 
    endTime: endTime, 
    focusNote: note 
  }, () => {
    startTimerUI(endTime, note);
  });
});
document.addEventListener('DOMContentLoaded', () => {
  const startBtn = document.getElementById('startFocusBtn');
  const stopBtn = document.getElementById('stopFocusBtn');
  const durationInput = document.getElementById('focusDuration');
  const noteInput = document.getElementById('focusNote');

  const setupMode = document.getElementById('setupMode');
  const activeMode = document.getElementById('activeMode');
  const noteDisplay = document.getElementById('currentNoteDisplay');
  const timerDisplay = document.getElementById('timerDisplay');

  if (startBtn) {
    startBtn.addEventListener('click', async () => {
      const minutes = durationInput.value || 25;
      const note = noteInput.value || "Deep Work";

      // 1. Send the message to the background worker to block sites
      chrome.runtime.sendMessage({ action: "START_FOCUS", duration: minutes });

      // 2. Update the UI
      setupMode.classList.add('hidden');
      activeMode.classList.remove('hidden');
      noteDisplay.innerText = `Focusing on: ${note}`;
      timerDisplay.classList.remove('hidden');
      timerDisplay.innerText = `| ${minutes}m left`; // You can build a ticking countdown interval here later!
    });
  }

  if (stopBtn) {
    stopBtn.addEventListener('click', async () => {
      // 1. Tell background worker to unlock sites early
      chrome.runtime.sendMessage({ action: "STOP_FOCUS" });

      // 2. Update the UI
      activeMode.classList.add('hidden');
      setupMode.classList.remove('hidden');
      timerDisplay.classList.add('hidden');
    });
  }
});
// End Focus Session Early
elements.stopBtn.addEventListener('click', () => {
  endFocusSession();
});

function endFocusSession() {
  chrome.storage.local.set({ focusActive: false }, () => {
    clearInterval(timerInterval);
    elements.timerDisplay.classList.add('hidden');
    elements.timerDisplay.textContent = "";
    elements.setupMode.classList.remove('hidden');
    elements.activeMode.classList.add('hidden');
  });
}
const trigger = document.getElementById('focusTrigger');
const menu = document.getElementById('focusMenu');

trigger.addEventListener('click', () => {
  // Toggle our new animation class
  menu.classList.toggle('is-visible');
  
  // Also remove the old 'hidden' class if it's there
  menu.classList.remove('hidden'); 
  
  // Update aria attributes for accessibility
  const isExpanded = menu.classList.contains('is-visible');
  trigger.setAttribute('aria-expanded', isExpanded);
});
function startTimerUI(endTime, note) {
  elements.setupMode.classList.add('hidden');
  elements.activeMode.classList.remove('hidden');
  elements.timerDisplay.classList.remove('hidden');
  elements.currentNote.textContent = `Focusing on: ${note}`;
  elements.menu.classList.add('hidden'); // Auto-close menu on start

  function updateTick() {
    const timeLeft = endTime - Date.now();

    if (timeLeft <= 0) {
      clearInterval(timerInterval);
      elements.timerDisplay.textContent = " | Done!";
      endFocusSession();
      return;
    }

    const minutes = Math.floor(timeLeft / 1000 / 60);
    const seconds = Math.floor((timeLeft / 1000) % 60);
    elements.timerDisplay.textContent = ` | ${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  }

  clearInterval(timerInterval);
  updateTick();
  timerInterval = setInterval(updateTick, 1000);
}

// Initialization Check on Tab Load
document.addEventListener('DOMContentLoaded', () => {
  chrome.storage.local.get(['focusActive', 'endTime', 'focusNote'], (data) => {
    if (data.focusActive && data.endTime > Date.now()) {
      startTimerUI(data.endTime, data.focusNote);
    } else {
      // Clear out stale data if the timer expired while the browser was closed
      chrome.storage.local.set({ focusActive: false });
    }
  });
});