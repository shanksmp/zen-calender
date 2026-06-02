/**
 * ZenCalendar Tab - Google Calendar Integration Engine
 * Authenticates users natively via Chrome Identity and renders today's agenda.
 */

// 1. Core initialization wrapper
async function initCalendar() {
  try {
    // FIXED: Properly grab the token string without object destructuring
    const authResponse = await chrome.identity.getAuthToken({ interactive: true });
    const token = typeof authResponse === 'object' ? authResponse.token : authResponse;

    // If no token exists, show the login screen
    if (!token) return showLoginPrompt();

    // SUCCESS: We are logged in! Reveal the Sign Out footer
    const footer = document.getElementById('calendar-footer');
    if (footer) footer.style.display = 'flex';

    // Fire profile + events in parallel
    const [profile, events] = await Promise.all([
      getUserProfile(token),
      fetchTodayEvents(token),
    ]);

    // renderUserHeader(profile); // (Keep this commented out if you haven't built it yet)

  } catch (error) {
    showLoginPrompt();
  }
}

// 2. Display a polished login action if the user isn't authenticated yet
function showLoginPrompt() {
  // HIDDEN: Hide the Sign Out footer because we are not logged in
  const footer = document.getElementById('calendar-footer');
  if (footer) footer.style.display = 'none';

  const container = document.getElementById('calendar-body');
  container.innerHTML = `
    <div class="loading-state" style="padding-top: 60px;">
      <p style="margin-bottom: 15px; opacity: 0.8; font-style: normal;">Sync your schedule to complete your dashboard.</p>
      <button id="auth-calendar-btn" style="
        background: #38bdf8;
        color: #111827;
        border: none;
        padding: 10px 20px;
        border-radius: 8px;
        font-weight: 600;
        cursor: pointer;
        box-shadow: 0 4px 12px rgba(56, 189, 248, 0.3);
        transition: transform 0.1s ease;
      ">Connect Google Calendar</button>
    </div>
  `;

  document.getElementById('auth-calendar-btn').addEventListener('click', async () => {
    try {
      const authResponse = await chrome.identity.getAuthToken({ interactive: true });
      const token = typeof authResponse === 'object' ? authResponse.token : authResponse;

      if (token) {
        // If login is successful, re-run the init sequence to load events and show the footer
        initCalendar();
      }
    } catch (error) {
      console.error("Auth failed:", error);
      alert("Authentication failed. Make sure your client ID is correct in manifest.json and your email is in the Test Users list!");
    }
  });
}

async function getUserProfile(token) {
  const cached = await chrome.storage.local.get('profile');
  if (cached.profile) return cached.profile;

  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`userinfo ${res.status}`);
  const profile = await res.json();
  await chrome.storage.local.set({ profile });

  return profile;
}
// --- Sidebar Toggle Logic ---
function initSidebarToggle() {
  const sidebar = document.querySelector('.calendar-sidebar');
  const closeBtn = document.getElementById('toggle-sidebar-btn'); // The 'X' inside the sidebar
  const fabToggleBtn = document.getElementById('calendar-toggle-fab'); // The new floating icon

  // 1. Close using the 'X'
  if (sidebar && closeBtn) {
    closeBtn.addEventListener('click', () => {
      sidebar.classList.add('collapsed');
    });
  }

  // 2. Toggle using the new floating button
  if (sidebar && fabToggleBtn) {
    fabToggleBtn.addEventListener('click', () => {
      sidebar.classList.toggle('collapsed');
    });
  }
}
// --- Sign Out Logic ---
function initSignOut() {
  const signOutBtn = document.getElementById('sign-out-btn');
  const footer = document.getElementById('calendar-footer');

  if (signOutBtn) {
    signOutBtn.addEventListener('click', async () => {
      try {
        // 1. Grab the current token silently
        const authResponse = await chrome.identity.getAuthToken({ interactive: false });
        const token = typeof authResponse === 'object' ? authResponse.token : authResponse;

        if (token) {
          // 2. Tell Chrome to forget the token
          await chrome.identity.removeCachedAuthToken({ token: token });

          // 3. Ping Google's servers to actively revoke the token access
          await fetch(`https://accounts.google.com/o/oauth2/revoke?token=${token}`);
        }
      } catch (error) {
        console.warn("Sign out clean-up issue:", error);
      }

      // 4. Hide the footer and show the login prompt again
      if (footer) footer.style.display = 'none';
      showLoginPrompt();
    });
  }
}

// Run it on load
document.addEventListener('DOMContentLoaded', initSignOut);
// Ensure it runs when the DOM is ready
document.addEventListener('DOMContentLoaded', initSidebarToggle);



// 3. Query the Google Calendar REST API
async function fetchTodayEvents(token) {
  const now = new Date();
  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);

  const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events` +
    `?timeMin=${now.toISOString()}` +
    `&timeMax=${endOfDay.toISOString()}` +
    `&singleEvents=true` +
    `&orderBy=startTime`;

  try {
    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });



    // ───── replace your old 401 check + json parse with this block ─────
    if (!response.ok) {
      if (response.status === 401) {
        await chrome.identity.removeCachedAuthToken({ token });
        return initCalendar();
      }
      throw new Error(`Calendar API ${response.status}`);
    }
    const data = await response.json();
    const items = data.items ?? [];
    // ───── end replacement ─────

    const activeEvents = items.filter(event => {
      if (event.attendees) {
        const selfAttendee = event.attendees.find(a => a.self);
        if (selfAttendee && selfAttendee.responseStatus === 'declined') {
          return false;
        }
      }
      return true;
    });

    renderEvents(activeEvents);

  } catch (err) {
    console.error("API Fetch Error:", err);
    document.getElementById('calendar-body').innerHTML = `
      <div class="loading-state"><p>Failed to load schedule. Try restarting the tab.</p></div>
    `;
  }
}

// 4. Transform raw JSON items into clean HTML nodes
// 4. Transform raw JSON items into clean HTML nodes
function renderEvents(events) {
  const bodyContainer = document.getElementById('calendar-body');

  bodyContainer.innerHTML = '<div class="events-list" id="events-list"></div>';
  const listContainer = document.getElementById('events-list');

  if (!events || events.length === 0) {
    listContainer.innerHTML = `
      <div class="loading-state" style="padding-top: 40px; font-style: normal;">
        <p>🎉 Your schedule is completely clear for the rest of the day!</p>
      </div>
    `;
    return;
  }

  events.forEach(event => {
    const isAllDay = !event.start.dateTime;
    let timeDisplay = "All Day";
    let fullTimeRange = "All Day";

    // Setup formatting options for 12-hour time
    const timeOpts = { hour: 'numeric', minute: '2-digit' };

    if (!isAllDay) {
      const startTime = new Date(event.start.dateTime);
      const endTime = new Date(event.end.dateTime); // Grab the end time too!

      timeDisplay = startTime.toLocaleTimeString([], timeOpts);
      fullTimeRange = `${timeDisplay} – ${endTime.toLocaleTimeString([], timeOpts)}`;
    }

    // Extract richer details
    const hasMeetLink = event.hangoutLink ? event.hangoutLink : null;
    const description = event.description ? event.description : null;

    // Try to get the organizer's display name, fallback to their email prefix
    // --- Upgraded Organizer Logic ---
    let organizer = null;

    // 1. If you created it, just say "You"
    if (event.creator && event.creator.self) {
      organizer = "You";
    } else {
      // 2. Check all the hidden couch cushions for a real name
      const fromOrganizer = event.organizer?.displayName;
      const fromCreator = event.creator?.displayName;
      const organizerEmail = event.organizer?.email || event.creator?.email;
      const fromAttendee = event.attendees?.find(a => a.email === organizerEmail)?.displayName;

      const foundName = fromOrganizer || fromCreator || fromAttendee;

      // 3. Fallback: Use the found name, OR the email prefix, OR "Someone"
      organizer = foundName || organizerEmail?.split('@')[0] || 'Someone';
    }
    const eventCard = document.createElement('div');
    eventCard.className = 'event-item';

    // Build the new structured HTML
    let cardHTML = `
      <div class="event-summary">
        <div class="summary-left">
          <span class="event-time">${timeDisplay}</span>
          <span class="event-title">${escapeHTML(event.summary || 'Untitled Event')}</span>
        </div>
        <div class="summary-chevron">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
        </div>
      </div>
      
      <div class="event-details-wrapper">
        <div class="event-details-inner">
          
          <div class="detail-row">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
            <span>${fullTimeRange}</span>
          </div>
    `;

    if (organizer) {
      cardHTML += `
          <div class="detail-row">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
            <span>${escapeHTML(organizer)}</span>
          </div>
      `;
    }

    if (hasMeetLink) {
      cardHTML += `
          <a href="${hasMeetLink}" target="_blank" class="meet-action-btn">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 7l-7 5 7 5V7z"></path><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect></svg>
            Join Google Meet
          </a>
      `;
    }

    if (description) {
      // 1. First, make the text safe from XSS
      const safeDesc = escapeHTML(description);
      // 2. Then, find any raw URLs and turn them into clickable tags
      const linkedDesc = linkify(safeDesc);

      cardHTML += `<div class="event-desc">${linkedDesc}</div>`;
    }

    cardHTML += `
        </div>
      </div>
    `; // Close inner and wrapper

    eventCard.innerHTML = cardHTML;

    // --- NEW: Hover + Pin Logic ---

    // 1. Hovering always expands the card
    eventCard.addEventListener('mouseenter', () => {
      eventCard.classList.add('expanded');
    });

    // 2. Leaving only collapses the card IF it is not currently pinned
    eventCard.addEventListener('mouseleave', () => {
      if (!eventCard.classList.contains('pinned')) {
        eventCard.classList.remove('expanded');
      }
    });

    // 3. Clicking toggles the "pinned" state
    eventCard.addEventListener('click', () => {
      const isPinned = eventCard.classList.toggle('pinned');

      if (isPinned) {
        // Ensure it visually stays open when pinned
        eventCard.classList.add('expanded');
      } else {
        // If they click to unpin it, force it to collapse immediately 
        eventCard.classList.remove('expanded');
      }
    });

    listContainer.appendChild(eventCard);
  });
}

function escapeHTML(str) {
  return str.replace(/[&<>'"]/g,
    tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
  );
}
function linkify(text) {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  return text.replace(urlRegex, function (url) {
    return `<a href="${url}" target="_blank" class="desc-link">${url}</a>`;
  });
}
document.addEventListener('DOMContentLoaded', initCalendar);