/**
 * ZenCalendar Tab - Clock & Greeting Engine
 * Handles real-time time tracking and dynamic time-of-day greetings.
 */

function updateDashboard() {
  const now = new Date();
  
  // 1. Extract and format the time (HH:MM)
  let hours = now.getHours();
  let minutes = now.getMinutes();
  
  // Add a leading zero if minutes are less than 10 (e.g., 05 instead of 5)
  minutes = minutes < 10 ? '0' + minutes : minutes;
  
  // Format hours for a standard 12-hour clock layout
  const displayHours = hours % 12 || 12; 
  
  // Update the clock DOM text element
  document.getElementById('clock').textContent = `${displayHours}:${minutes}`;

  // 2. Determine the appropriate greeting based on military time hours
  let greetingText = "Good evening"; // Fallback default
  
  if (hours >= 5 && hours < 12) {
    greetingText = "Good morning";
  } else if (hours >= 12 && hours < 17) {
    greetingText = "Good afternoon";
  } else if (hours >= 17 || hours < 5) {
    greetingText = "Good evening";
  }
  
  // Update the greeting DOM text element 
  // (Feel free to hardcode your name or leave it as "Friend")
  chrome.storage.local.get("profile", (result) => {
  const profile = result.profile;

  const name =
    profile?.given_name ||
    profile?.name ||
    "friend!";

  document.getElementById("greeting").textContent = `${greetingText}, ${name}.`;
});
}

// Run the function immediately when the tab opens so there is zero layout flash
updateDashboard();

// Set up an absolute, steady interval loop to refresh the clock every single second
setInterval(updateDashboard, 1000);