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

// Build a readable label
function describePlace(place) {
  return [place.name, place.admin1, place.country]
    .filter(Boolean)
    .join("، ");
}

// Called when a city is chosen (by the list, or automatically when there is one result)
function selectCity(place) {
  cityList.innerHTML = "";
  console.log("Selected:", place.name, place.latitude, place.longitude);
  showMessage("شهر انتخاب شد: " + describePlace(place));
}

// Show one button per result so the user can pick the right city
function renderCityList(places) {
  cityList.innerHTML = "";

  places.forEach(function (place) {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = describePlace(place);
    button.addEventListener("click", function () {
      selectCity(place);
    });
    item.appendChild(button);
    cityList.appendChild(item);
  });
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
    } else if (results.length === 1) {
      selectCity(results[0]);
    } else {
      showMessage("لطفاً یکی از شهرها را انتخاب کنید.");
      renderCityList(results);
    }
  } finally {
    setLoading(false);
  }
}

// Connect the submit event to our handler
form.addEventListener("submit", handleSubmit);