// Grab the elements we need once, at the top of the file
const form = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const searchButton = document.getElementById("search-button");
const messageBox = document.getElementById("message");
const cityList = document.getElementById("city-list");
const currentSection = document.getElementById("current-weather");
const forecastSection = document.getElementById("forecast");

// Show message in the page's message area (isError adds red style)
function showMessage(text, isError = false) {
  messageBox.textContent = text;
  messageBox.classList.toggle("error", isError);
}

// Enable or disable search button so the user can't send two requests at once
function setLoading(isLoading) {
  searchButton.disabled = isLoading;
}

// The weather-code table (WMO codes). 
const WEATHER_GROUPS = [
  { codes: [0], text: "صاف", icon: "01" },
  { codes: [1, 2], text: "کمی ابری", icon: "02" },
  { codes: [3], text: "ابری", icon: "03" },
  { codes: [45, 48], text: "مه", icon: "50" },
  { codes: [51, 53, 55, 56, 57], text: "نم نم باران", icon: "09" },
  { codes: [61, 63, 65, 66, 67], text: "باران", icon: "10" },
  { codes: [71, 73, 75, 77], text: "برف", icon: "13" },
  { codes: [80, 81, 82], text: "رگبار باران", icon: "09" },
  { codes: [85, 86], text: "رگبار برف", icon: "13" },
  { codes: [95, 96, 99], text: "رعد و برق", icon: "11" }
];

// Turn a weather code into { text, icon }
function getWeatherInfo(code) {
  const group = WEATHER_GROUPS.find(function (g) {
    return g.codes.includes(code);
  });
  return group || { text: "نامشخص", icon: "" };
}

// Build an <img> for a weather group
function createWeatherIcon(info, isDay = 1) {
  // Unknown code: no image exists, so show a plain symbol
  if (!info.icon) {
    return document.createTextNode("❓");
  }
  const img = document.createElement("img");
  img.src = "https://openweathermap.org/img/wn/" + info.icon + (isDay ? "d" : "n") + "@2x.png";
  img.alt = info.text;
  img.className = "weather-icon";
  return img;
}

// Saved data younger than this (30 minutes, in milliseconds) is shown without a new request
const CACHE_MAX_AGE_MS = 30 * 60 * 1000;

// Build the storage key from the coordinates, not from the typed text
function getCacheKey(place) {
  return "weather:" + place.latitude + "," + place.longitude;
}

// Read a saved entry { savedAt, data } from localStorage
function readCache(key) {
  try {
    const text = localStorage.getItem(key);
    return text ? JSON.parse(text) : null;
  } catch (error) {
    return null;
  }
}

// Save the weather data together with the time it was received
function saveCache(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data: data }));
  } catch (error) {
  }
}

// Build the on-page note shown when the data came from the cache
function describeCacheAge(savedAt) {
  const minutes = Math.floor((Date.now() - savedAt) / 60000);
  const when = minutes === 0 ? "کمتر از یک دقیقه" : minutes + " دقیقه";
  return "داده از حافظه‌ی موقت آمده و " + when + " پیش گرفته شده است.";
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

// Ask the forecast API for the current weather and 7-day forecast of a coordinate pair
async function fetchWeather(latitude, longitude) {
  const url =
    "https://api.open-meteo.com/v1/forecast?latitude=" + latitude +
    "&longitude=" + longitude +
    "&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day" +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max" +
    "&timezone=auto&forecast_days=7";

  const response = await fetch(url);
  // response.ok is false for HTTP errors like 429 or 500
  if (!response.ok) {
    throw new Error("Weather request failed: " + response.status);
  }
  return response.json();
}

// Draw the big current-weather card for the chosen place
function renderCurrentWeather(place, weather) {
  const current = weather.current;
  const units = weather.current_units;
  const info = getWeatherInfo(current.weather_code);

  // Put the data into the card
  currentSection.innerHTML =
    '<h2 class="city-name"></h2>' +
    '<div class="current-icon"></div>' +
    '<div class="current-text">' + info.text + "</div>" +
    '<div class="current-temp">' + current.temperature_2m + " " + units.temperature_2m + "</div>" +
    '<ul class="current-details">' +
      '<li>دمای احساسی: <span dir="ltr">' + current.apparent_temperature + " " + units.apparent_temperature + "</span></li>" +
      '<li>رطوبت: <span dir="ltr">' + current.relative_humidity_2m + " " + units.relative_humidity_2m + "</span></li>" +
      '<li>سرعت باد: <span dir="ltr">' + current.wind_speed_10m + " " + units.wind_speed_10m + "</span></li>" +
    "</ul>";

  // City and country come from the server, so set them as plain text, not HTML
  currentSection.querySelector(".city-name").textContent =
    place.name + (place.country ? "، " + place.country : "");
      // Put the weather picture in the card; is_day picks the day or night version of it
    currentSection.querySelector(".current-icon").appendChild(createWeatherIcon(info, current.is_day));

  currentSection.classList.toggle("night", current.is_day === 0);
  currentSection.classList.add("visible");
}

// Draw seven small cards, one per day, from the "daily" object of arrays
function renderForecast(weather) {
  const daily = weather.daily;
  const units = weather.daily_units;
  forecastSection.innerHTML = "";

  // Day i is stored at index i of every array inside "daily"
  daily.time.forEach(function (date, i) {
    const info = getWeatherInfo(daily.weather_code[i]);

    const dayName = i === 0
      ? "امروز"
      : new Date(date).toLocaleDateString("fa-IR", { weekday: "long", timeZone: "UTC" });

    const card = document.createElement("div");
    card.className = "forecast-card";
    card.innerHTML =
      '<div class="forecast-day">' + dayName + "</div>" +
      '<div class="forecast-icon"></div>' +
      "<div>بیشترین: " + '<span class="num">' + daily.temperature_2m_max[i] + units.temperature_2m_max + "</span></div>" +
      "<div>کمترین: " + '<span class="num">' + daily.temperature_2m_min[i] + units.temperature_2m_min + "</span></div>" +
      "<div>بارش: " + '<span class="num">' + daily.precipitation_probability_max[i] + units.precipitation_probability_max + "</span></div>";

    // Same picture helper as the main card; forecast days always use the day picture
    card.querySelector(".forecast-icon").appendChild(createWeatherIcon(info));
    forecastSection.appendChild(card);
  });
}

// Build a readable label
function describePlace(place) {
  return [place.name, place.admin1, place.country]
    .filter(Boolean)
    .join("، ");
}

// Called when a city is chosen: use fresh cached data if there is any, otherwise ask the API
async function selectCity(place) {
  cityList.innerHTML = "";
  showMessage("");
  setLoading(true);

  try {
    const key = getCacheKey(place);
    const cached = readCache(key);
    let weather;

    if (cached && Date.now() - cached.savedAt < CACHE_MAX_AGE_MS) {
      // Fresh enough: no request, and tell the user where the data came from
      weather = cached.data;
      renderCurrentWeather(place, weather);
      renderForecast(weather);
      showMessage(describeCacheAge(cached.savedAt));
    } else {
      // Missing or too old: fetch new data and replace the saved copy
      weather = await fetchWeather(place.latitude, place.longitude);
      saveCache(key, weather);
      renderCurrentWeather(place, weather);
      renderForecast(weather);
    }
  } finally {
    // Re-enable the button whether the request worked or not
    setLoading(false);
  }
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
  currentSection.classList.remove("visible");
  forecastSection.innerHTML = "";
  setLoading(true);

  try {
    const results = await searchCity(name);

    if (results.length === 0) {
      showMessage("شهری با این نام پیدا نشد", true);
    } else if (results.length === 1) {
      await selectCity(results[0]);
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