/**
 * ZenCalendar - Background Service Worker
 * Handles Zen Mode timers and blocking distracting websites.
 */

const DISTRACTING_SITES = [
  "facebook.com",
  "www.facebook.com",

  "instagram.com",
  "www.instagram.com",

  "twitter.com",
  "www.twitter.com",
  "x.com",
  "www.x.com",

  "reddit.com",
  "www.reddit.com",

  "tiktok.com",
  "www.tiktok.com",

  "snapchat.com",
  "www.snapchat.com",

  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
  "music.youtube.com",
  "https://www.youtube.com/",

  "netflix.com",
  "www.netflix.com",

  "twitch.tv",
  "www.twitch.tv",

  "amazon.com",
  "www.amazon.com",
  "smile.amazon.com",
  "amazon.in",
  "www.amazon.in"
];

const BLOCK_RULES = DISTRACTING_SITES.map((domain, index) => ({
  id: index + 1,
  priority: 1,
  action: { type: "block" },
  condition: {
    urlFilter: `||${domain}^`,
    resourceTypes: ["main_frame"]
  }
}));

chrome.runtime.onInstalled.addListener(() => {
  console.log("ZenCalendar service worker installed.");
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("Message received in background:", message);

  if (message.action === "START_FOCUS") {
    startZenMode(message.duration)
      .then(() => {
        sendResponse({ status: "started" });
      })
      .catch((error) => {
        console.error("Failed to start Zen Mode:", error);
        sendResponse({ status: "error", message: error.message });
      });

    return true;
  }

  if (message.action === "STOP_FOCUS") {
    stopZenMode()
      .then(() => {
        sendResponse({ status: "stopped" });
      })
      .catch((error) => {
        console.error("Failed to stop Zen Mode:", error);
        sendResponse({ status: "error", message: error.message });
      });

    return true;
  }
});

async function startZenMode(durationMinutes) {
  const duration = parseInt(durationMinutes, 10);

  if (!duration || duration <= 0) {
    throw new Error("Invalid focus duration.");
  }

  const rules = await chrome.declarativeNetRequest.getDynamicRules();
  console.log("Active rule domains:", rules.map(rule => rule.condition.urlFilter));

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: BLOCK_RULES.map(rule => rule.id),
    addRules: BLOCK_RULES
  });

  chrome.alarms.create("zenModeTimer", {
    delayInMinutes: duration
  });

  await chrome.storage.local.set({
    isFocusModeActive: true,
    focusEndTime: Date.now() + duration * 60 * 1000
  });

  console.log("Zen Mode started. Blocking rules applied.");
}

async function stopZenMode() {
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: BLOCK_RULES.map(rule => rule.id)
  });

  chrome.alarms.clear("zenModeTimer");

  await chrome.storage.local.set({
    isFocusModeActive: false,
    focusEndTime: null
  });

  console.log("Zen Mode stopped. Blocking rules removed.");
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "zenModeTimer") {
    stopZenMode();

    chrome.notifications.create({
      type: "basic",
      iconUrl: "images/icon-128.png",
      title: "Zen Mode Complete",
      message: "Great focus session! The internet is unlocked.",
      priority: 2
    });
  }
});