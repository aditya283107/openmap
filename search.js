/* ============================================================
   OPENMAP LOCATION SEARCH
   Photon API + MapLibre GL JS
   Live Autocomplete
============================================================ */

// ============================================================
// ELEMENTS
// ============================================================

const searchInput = document.getElementById("search-input");
const searchForm = document.getElementById("search-form");
const searchResults = document.getElementById("search-results");
const searchClear = document.getElementById("search-clear");
const searchSuggestions = document.getElementById("search-suggestions");
const searchContainer = document.getElementById("search-container");
const searchClose = document.getElementById("search-close");

let searchMarker = null;

let searchController = null;
let autocompleteController = null;

let autocompleteTimer = null;
let autocompleteRequestId = 0;


// ============================================================
// BUILD LOCATION LABEL
// ============================================================

function buildSearchLabel(properties) {

    const name =
        properties.name ||
        properties.street ||
        properties.locality ||
        "Unnamed location";

    const address = [
        properties.locality,
        properties.district,
        properties.city,
        properties.county,
        properties.state,
        properties.country
    ]
        .filter(Boolean)
        .filter((value, index, array) =>
            array.indexOf(value) === index
        )
        .filter(value => value !== name);

    return {
        name,
        address: [...new Set(address)].join(", ")
    };
}


// ============================================================
// PHOTON API REQUEST
// ============================================================

async function fetchLocations(query, signal) {

    const apiUrl = new URL(
        OPENMAP_CONFIG.GEOCODING.BASE_URL
    );

    apiUrl.searchParams.set("q", query);

    apiUrl.searchParams.set(
        "limit",
        String(OPENMAP_CONFIG.GEOCODING.RESULT_LIMIT)
    );

    apiUrl.searchParams.set(
        "lang",
        OPENMAP_CONFIG.GEOCODING.LANGUAGE
    );

    apiUrl.searchParams.set(
        "countrycode",
        OPENMAP_CONFIG.GEOCODING.COUNTRY_CODE
    );

    const response = await fetch(apiUrl, { signal });

    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();

    return (data.features || []).filter(feature => {

        const coordinates = feature.geometry?.coordinates;

        return (
            Array.isArray(coordinates) &&
            coordinates.length >= 2 &&
            coordinates.every(Number.isFinite)
        );

    });
}


// ============================================================
// LIVE AUTOCOMPLETE SEARCH
// ============================================================

async function loadAutocompleteSuggestions(query, requestId) {

    if (autocompleteController) {
        autocompleteController.abort();
    }

    autocompleteController = new AbortController();

    searchSuggestions.replaceChildren();

    showSuggestionMessage("Searching locations...");

    try {

        const features = await fetchLocations(
            query,
            autocompleteController.signal
        );

        if (requestId !== autocompleteRequestId) {
            return;
        }

        displayAutocompleteSuggestions(features);

    } catch (error) {

        if (error.name === "AbortError") {
            return;
        }

        console.error("Photon autocomplete error:", error);

        if (requestId === autocompleteRequestId) {
            showSuggestionMessage("Unable to search locations.");
        }

    }
}


// ============================================================
// SHOW AUTOCOMPLETE MESSAGE
// ============================================================

function showSuggestionMessage(message) {

    searchSuggestions.replaceChildren();

    const messageElement = document.createElement("div");

    messageElement.className = "search-message";
    messageElement.textContent = message;

    searchSuggestions.appendChild(messageElement);

    searchSuggestions.style.display = "block";
}


// ============================================================
// DISPLAY AUTOCOMPLETE SUGGESTIONS
// ============================================================

function displayAutocompleteSuggestions(features) {

    searchSuggestions.replaceChildren();

    if (features.length === 0) {

        showSuggestionMessage("No locations found.");

        return;
    }

    features.forEach(feature => {

        const properties = feature.properties || {};
        const label = buildSearchLabel(properties);

        const result = document.createElement("button");

        result.type = "button";
        result.className = "search-suggestion";

        const title = document.createElement("span");

        title.className = "search-suggestion-title";
        title.textContent = label.name;

        const address = document.createElement("span");

        address.className = "search-suggestion-address";
        address.textContent = label.address || "India";

        result.append(title, address);

        result.addEventListener("click", () => {

            selectSearchLocation(feature);

        });

        searchSuggestions.appendChild(result);

    });

    searchSuggestions.style.display = "block";
}


// ============================================================
// HANDLE INPUT TYPING
// ============================================================

if (searchInput) {

    searchInput.addEventListener("input", () => {

        clearTimeout(autocompleteTimer);

        autocompleteRequestId++;

        if (autocompleteController) {
            autocompleteController.abort();
        }

        const query = searchInput.value.trim();

        searchResults.style.display = "none";

        if (query.length < 2) {

            searchSuggestions.style.display = "none";
            searchSuggestions.replaceChildren();

            return;
        }

        const currentRequestId = autocompleteRequestId;

        autocompleteTimer = setTimeout(() => {

            loadAutocompleteSuggestions(
                query,
                currentRequestId
            );

        }, 350);

    });

}


// ============================================================
// SEARCH LOCATIONS
// FORM SUBMISSION
// ============================================================

async function searchLocations(query) {

    if (searchController) {
        searchController.abort();
    }

    searchController = new AbortController();

    searchResults.replaceChildren();

    const loadingMessage = document.createElement("div");

    loadingMessage.className = "search-message";
    loadingMessage.textContent = "Searching locations...";

    searchResults.appendChild(loadingMessage);

    searchResults.style.display = "block";

    try {

        const features = await fetchLocations(
            query,
            searchController.signal
        );

        displaySearchResults(features);

    } catch (error) {

        if (error.name === "AbortError") {
            return;
        }

        console.error("Photon search error:", error);

        searchResults.replaceChildren();

        const errorMessage = document.createElement("div");

        errorMessage.className = "search-message";
        errorMessage.textContent = "Unable to search locations.";

        searchResults.appendChild(errorMessage);

    }
}


// ============================================================
// DISPLAY SEARCH RESULTS
// ============================================================

function displaySearchResults(features) {

    searchResults.replaceChildren();

    if (features.length === 0) {

        const message = document.createElement("div");

        message.className = "search-message";
        message.textContent = "No locations found.";

        searchResults.appendChild(message);

        return;
    }

    features.forEach(feature => {

        const properties = feature.properties || {};
        const label = buildSearchLabel(properties);

        const result = document.createElement("div");

        result.className = "search-result";

        const title = document.createElement("div");

        title.className = "search-result-title";
        title.textContent = label.name;

        const address = document.createElement("div");

        address.className = "search-result-address";
        address.textContent = label.address;

        result.append(title, address);

        result.addEventListener("click", () => {

            selectSearchLocation(feature);

        });

        searchResults.appendChild(result);

    });

}


// ============================================================
// SELECT LOCATION
// ============================================================

function selectSearchLocation(feature) {

    const coordinates = feature.geometry.coordinates;

    const longitude = Number(coordinates[0]);
    const latitude = Number(coordinates[1]);

    if (
        !Number.isFinite(longitude) ||
        !Number.isFinite(latitude)
    ) {
        return;
    }

    const properties = feature.properties || {};
    const label = buildSearchLabel(properties);

    map.flyTo({

        center: [longitude, latitude],

        zoom: 15,

        speed: 1.2,

        essential: true

    });

    if (searchMarker) {
        searchMarker.remove();
    }

    searchMarker = new maplibregl.Marker({
        color: "#1d2025"
    })
        .setLngLat([longitude, latitude])
        .setPopup(
            new maplibregl.Popup().setText(label.name)
        )
        .addTo(map);

    searchInput.value = label.name;

    searchSuggestions.style.display = "none";
    searchResults.style.display = "none";

}


// ============================================================
// FORM SUBMISSION
// ============================================================

if (searchForm) {

    searchForm.addEventListener("submit", event => {

        event.preventDefault();

        const query = searchInput.value.trim();

        if (query.length < 2) {

            searchResults.replaceChildren();

            const message = document.createElement("div");

            message.className = "search-message";
            message.textContent = "Enter at least 2 characters.";

            searchResults.appendChild(message);

            searchResults.style.display = "block";

            return;
        }

        clearTimeout(autocompleteTimer);

        autocompleteRequestId++;

        if (autocompleteController) {
            autocompleteController.abort();
        }

        searchSuggestions.style.display = "none";

        searchLocations(query);

    });

}


// ============================================================
// CLEAR SEARCH
// ============================================================

if (searchClear) {

    searchClear.addEventListener("click", () => {

        searchInput.value = "";

        searchResults.style.display = "none";
        searchSuggestions.style.display = "none";

        searchResults.replaceChildren();
        searchSuggestions.replaceChildren();

        clearTimeout(autocompleteTimer);

        autocompleteRequestId++;

        if (searchController) {
            searchController.abort();
        }

        if (autocompleteController) {
            autocompleteController.abort();
        }

        searchInput.focus();

    });

}


// ============================================================
// CLOSE SEARCH PANEL
// ============================================================

if (searchClose) {

    searchClose.addEventListener("click", () => {

        if (searchContainer) {
            searchContainer.hidden = true;
        }

        searchSuggestions.style.display = "none";
        searchResults.style.display = "none";

        searchSuggestions.replaceChildren();
        searchResults.replaceChildren();

        clearTimeout(autocompleteTimer);

        autocompleteRequestId++;

        if (searchController) {
            searchController.abort();
        }

        if (autocompleteController) {
            autocompleteController.abort();
        }

    });

}


// ============================================================
// CLOSE SEARCH DROPDOWNS WHEN CLICKING OUTSIDE
// ============================================================

document.addEventListener("click", event => {

    if (
        searchContainer &&
        !searchContainer.contains(event.target)
    ) {

        searchSuggestions.style.display = "none";
        searchResults.style.display = "none";

    }

});


// ============================================================
// KEYBOARD SUPPORT
// ============================================================

if (searchInput) {

    searchInput.addEventListener("keydown", event => {

        if (event.key === "Escape") {

            searchSuggestions.style.display = "none";
            searchResults.style.display = "none";

        }

    });

}


console.log("OpenMap location search initialized.");