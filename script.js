// Grab the elements we need once, at the top of the file
const form = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const searchButton = document.getElementById("search-button");
const messageBox = document.getElementById("message");
const cityList = document.getElementById("city-list");

// Show message in the page's message area (isError adds red style)
function showMessage(text, isError = false) {
  messageBox.textContent = text;
  messageBox.classList.toggle("error", isError);
}

// Enable or disable search button so the user can't send two requests at once
function setLoading(isLoading) {
  searchButton.disabled = isLoading;
}

// Ask geocoding API for places matching the name - returns an array (empty if none)
async function searchCity(name) {
  // encodeURIComponent makes Persian letters and spaces safe inside a URL
  const url =
    "https://geocoding-api.open-meteo.com/v1/search?name=" +
    encodeURIComponent(name) +
    "&count=5&language=fa";

  const response = await fetch(url);
  const data = await response.json();

  // When nothing is found, the API replies 200 but without a "results" field
  return data.results || [];
}

// Runs when the form is submitted (button click or Enter key)
async function handleSubmit(event) {
  // Stop the browser from reloading the page
  event.preventDefault();

  const name = cityInput.value.trim();

  // Empty input: show a message and send no request
  if (name === "") {
    showMessage("لطفاً نام یک شهر را وارد کنید.", true);
    return;
  }

  // Clear the previous message and city list before a new search
  showMessage("");
  cityList.innerHTML = "";
  setLoading(true);

  try {
    const results = await searchCity(name);

    if (results.length === 0) {
      showMessage("شهری با این نام پیدا نشد", true);
    } else {
      console.log(results);
      showMessage(results.length + " نتیجه پیدا شد.");
    }
  } finally {
    setLoading(false);
  }
}

// Connect the submit event to our handler
form.addEventListener("submit", handleSubmit);