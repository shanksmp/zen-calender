const WALLPAPER_API_URL = "https://zen-calender-wallpaper.shashankmechana2001.workers.dev";

function loadDynamicWallpaper() {
  fetch(WALLPAPER_API_URL)
    .then(response => {
      // If Cloudflare returns a 4xx or 5xx error, force it into the catch block
      if (!response.ok) {
        throw new Error(`Cloudflare responded with status: ${response.status}`);
      }
      return response.json();
    })
    .then(data => {
      document.body.style.backgroundImage =
        `linear-gradient(rgba(0,0,0,0.4), rgba(0,0,0,0.4)), url('${data.imageUrl}')`;
    })
    .catch(error => {
      console.error("Failed to fetch wallpaper, activating local fallback:", error);
      
      // 1. Generate a random integer between 1 and 15
      const randomImageNumber = Math.floor(Math.random() * 15) + 1;
      
      // 2. Construct the local path (assuming they live in a 'backgrounds' folder)
      const fallbackImagePath = `images/${randomImageNumber}.jpg`;
      
      // 3. Apply the local image with the same protective text overlay
      document.body.style.backgroundImage =
        `linear-gradient(rgba(0,0,0,0.4), rgba(0,0,0,0.4)), url('${fallbackImagePath}')`;
    });
}

document.addEventListener("DOMContentLoaded", loadDynamicWallpaper);