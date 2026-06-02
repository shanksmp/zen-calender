/**
 * ZenCalendar Tab - Simple Quotes Engine
 * Fetches a fresh quote on every new tab using clean async/await logic.
 */

const FALLBACK_QUOTES = [
  { text: "Focus on being productive instead of busy.", author: "Tim Ferriss" },
  { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
  { text: "Simplicity is the ultimate sophistication.", author: "Leonardo da Vinci" },
  { text: "Do what you can, with what you have, where you are.", author: "Theodore Roosevelt" }
];

async function fetchDailyQuote() {
  const apiUrl = 'https://dummyjson.com/quotes/random';
  const quoteElement = document.getElementById('daily-quote');

  if (!quoteElement) return;

  try {
    // 1. Fetch data from the API
    const response = await fetch(apiUrl, {
      method: 'GET',
      headers: { 'Accept': 'application/json' }
    });

    // 2. Throw an error if the server is down (like a 504 Gateway Timeout)
    if (!response.ok) {
      throw new Error(`API Error: ${response.status}`);
    }

    // 3. Parse the JSON
    const data = await response.json();

    // 4. Check if the quote exists AND is short enough for our UI
    if (data && data.quote && data.quote.length <= 130) {
      const author = data.author || "Unknown";
      
      // Inject the successful quote
      quoteElement.innerHTML = `"${data.quote}" <span style="display:block; font-size: 0.85em; opacity: 0.7; margin-top: 5px;">— ${author}</span>`;
      
    } else {
      // If it's too long, throw an error to intentionally trigger the catch block
      throw new Error("Quote was too long for the UI.");
    }

  } catch (error) {
    // 5. The Catch Block: Handles network failures OR quotes that were too long
    console.warn("Quote fetch failed, using fallback:", error.message);
    renderFallbackQuote(quoteElement);
  }
}

// Helper to inject a random hardcoded quote
function renderFallbackQuote(element) {
  const randomFallback = FALLBACK_QUOTES[Math.floor(Math.random() * FALLBACK_QUOTES.length)];
  element.innerHTML = `"${randomFallback.text}" <span style="display:block; font-size: 0.85em; opacity: 0.7; margin-top: 5px;">— ${randomFallback.author}</span>`;
}

// Fire the network worker instantly when the DOM is ready
document.addEventListener('DOMContentLoaded', fetchDailyQuote);