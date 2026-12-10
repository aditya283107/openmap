/* =====================================
   OPENMAP ROUTING MODULE
   Provider: OpenRouteService
===================================== */
const originSuggestions = document.getElementById("route-origin-suggestions");

const destinationSuggestions = document.getElementById(
  "route-destination-suggestions",
);

document.addEventListener("DOMContentLoaded", () => {
  const map = window.openMap;

  const routePanel = document.getElementById("route-panel");
  const routeForm = document.getElementById("route-form");
  const originInput = document.getElementById("route-origin");
  const destinationInput = document.getElementById("route-destination");
  const modeInput = document.getElementById("route-mode");
  const modeButtons = document.querySelectorAll("[data-route-mode]");

  const swapButton = document.getElementById("route-swap");
  const closeButton = document.getElementById("route-close");
  const submitButton = document.getElementById("route-submit");
  const clearButton = document.getElementById("route-clear");
  const locateButton = document.getElementById("route-locate");

  const statusElement = document.getElementById("route-status");
  const summaryElement = document.getElementById("route-summary");
  const distanceElement = document.getElementById("route-distance");
  const durationElement = document.getElementById("route-duration");

  const ROUTING_CONFIG = OPENMAP_CONFIG.ROUTING;

  const ROUTING_URL = ROUTING_CONFIG.BASE_URL;
  const API_KEY = ROUTING_CONFIG.API_KEY;

  // Overall wait for a search. The geocoder gives each provider 5 s, so this
  // leaves room for one fallback before we give up.
  const SEARCH_TIMEOUT_MS = 12000;

  // OpenRouteService allows a limited number of searches per day, so wait
  // for 3 characters and a short pause in typing before asking.
  const MIN_SEARCH_LENGTH = 3;
  const SEARCH_DEBOUNCE_MS = 450;

  const ROUTE_SOURCE_ID = "openmap-route-source";
  const ROUTE_LINE_ID = "openmap-route-line";
  const ROUTE_CASING_ID = "openmap-route-casing";

  // Route colours follow the dashboard's dark accent
  const ROUTE_COLOR = "#1d2025";
  const ROUTE_CASING_COLOR = "#ffffff";

  const selectedLocations = {
    origin: null,
    destination: null,
  };

  if (!map) {
    console.error("OpenMap: Map instance not found.");
    showStatus("Map connection failed.", true);
    return;
  }

  if (!API_KEY || API_KEY === "YOUR_OPENROUTESERVICE_API_KEY") {
    showStatus("Add your OpenRouteService API key in config.js.", true);
  }

  /* ---------------------------------
       STATUS
    --------------------------------- */

  function showStatus(message, isError = false) {
    statusElement.textContent = message;
    statusElement.classList.toggle("is-error", isError);
  }

  /* ---------------------------------
       TRAVEL MODE (segmented control)
    --------------------------------- */

  function syncModeButtons() {
    modeButtons.forEach((button) => {
      const isOn = button.dataset.routeMode === modeInput.value;
      button.classList.toggle("active", isOn);
      button.setAttribute("aria-pressed", String(isOn));
    });
  }

  modeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      modeInput.value = button.dataset.routeMode;
      syncModeButtons();
    });
  });

  syncModeButtons();

  /* ---------------------------------
       DISTANCE FORMAT
    --------------------------------- */

  function formatDistance(meters) {
    if (meters < 1000) {
      return `${Math.round(meters)} m`;
    }

    return `${(meters / 1000).toFixed(2)} km`;
  }

  /* ---------------------------------
       DURATION FORMAT
    --------------------------------- */

  function formatDuration(seconds) {
    const totalMinutes = Math.round(seconds / 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    if (hours === 0) {
      return `${minutes} min`;
    }

    if (minutes === 0) {
      return `${hours} hr`;
    }

    return `${hours} hr ${minutes} min`;
  }

  /* =====================================
   CURRENT LOCATION (starting point)
===================================== */

  const CURRENT_LOCATION_LABEL = "Your current location";

  let locating = false;
  let locateRequest = 0;

  function refreshLocateButton() {
    if (!locateButton) {
      return;
    }

    locateButton.disabled = locating;
    locateButton.classList.toggle("is-loading", locating);
    locateButton.classList.toggle(
      "is-active",
      !locating && Boolean(selectedLocations.origin?.isCurrentLocation),
    );
  }

  // Ignore any location lookup that is still running
  // (the user typed, picked a place or swapped the stops)
  function cancelLocate() {
    locateRequest++;
    locating = false;
    refreshLocateButton();
  }

  function describeLocationError(error) {
    switch (error.code) {
      case 1:
        return "Location permission denied. Allow location access for this site in your browser settings.";
      case 2:
        return "Your current location is unavailable.";
      case 3:
        return "Location request timed out. Please try again.";
      default:
        return "Unable to detect your location.";
    }
  }

  function useCurrentLocation() {
    if (!window.isSecureContext) {
      showStatus("Location needs a secure (https) connection.", true);
      return;
    }

    if (!navigator.geolocation) {
      showStatus("Geolocation is not supported by this browser.", true);
      return;
    }

    const request = ++locateRequest;

    locating = true;
    refreshLocateButton();
    showStatus("Finding your location...");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (request !== locateRequest) {
          return;
        }

        const { latitude, longitude, accuracy } = position.coords;

        selectedLocations.origin = {
          longitude,
          latitude,
          label: CURRENT_LOCATION_LABEL,
          name: CURRENT_LOCATION_LABEL,
          address: "",
          isCurrentLocation: true,
        };

        originInput.value = CURRENT_LOCATION_LABEL;

        locating = false;
        refreshLocateButton();

        if (accuracy > 1000) {
          showStatus(
            `Starting from your approximate location (about ${formatDistance(accuracy)} accuracy). Computers often give only a rough position.`,
          );
        } else {
          showStatus(
            `Starting point set to your current location (about ${formatDistance(accuracy)} accuracy).`,
          );
        }
      },

      (error) => {
        if (request !== locateRequest) {
          return;
        }

        console.error("OpenMap location error:", error);

        locating = false;
        refreshLocateButton();
        showStatus(describeLocationError(error), true);
      },

      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 10000,
      },
    );
  }

  if (locateButton) {
    locateButton.addEventListener("click", useCurrentLocation);
  }

  /* =====================================
   PLACE SEARCH (see geocoder.js)
===================================== */

  function buildLocationLabel(properties) {
    const placeName =
      properties.name ||
      properties.street ||
      properties.locality ||
      properties.city ||
      "Unnamed location";

    const address = [
      properties.locality,
      properties.district,
      properties.city,
      properties.county,
      properties.state,
      properties.postcode,
      properties.country,
    ]
      .filter(Boolean)
      .filter((value, index, array) => array.indexOf(value) === index)
      .filter((value) => value !== placeName);

    return {
      name: placeName,
      address: address.join(", "),
      fullLabel: [placeName, ...address].join(", "),
    };
  }

  async function searchLocations(query, signal) {
    if (!window.OpenMapGeocoder) {
      throw new Error(
        'geocoder.js is not loaded. Add <script src="geocoder.js"></script> to index.html.',
      );
    }

    const features = await window.OpenMapGeocoder.search(query, {
      signal,
      limit: 8,
      // Lean results towards the middle of India
      focus: { lat: 22.5937, lon: 78.9629 },
    });

    return features
      .filter((feature) => {
        const properties = feature.properties || {};

        const countryCode = (properties.countrycode || "").toUpperCase();

        const countryName = (properties.country || "").toLowerCase();

        if (countryCode && countryCode !== "IN") {
          return false;
        }

        if (countryName && countryName !== "india") {
          return false;
        }

        const coordinates = feature.geometry?.coordinates;

        return (
          Array.isArray(coordinates) &&
          coordinates.length >= 2 &&
          coordinates.every(Number.isFinite)
        );
      })
      .map((feature) => {
        const properties = feature.properties || {};
        const label = buildLocationLabel(properties);
        const coordinates = feature.geometry.coordinates;

        return {
          longitude: coordinates[0],
          latitude: coordinates[1],
          label: label.fullLabel,
          name: label.name,
          address: label.address,
        };
      });
  }

  function setupAutocomplete(input, suggestionsBox, locationKey, options = {}) {
    let debounceTimer;
    let activeController = null;
    let requestNumber = 0;

    function hideSuggestions() {
      suggestionsBox.style.display = "none";
      suggestionsBox.replaceChildren();
    }

    function showMessage(message) {
      suggestionsBox.replaceChildren();

      const messageElement = document.createElement("div");
      messageElement.className = "route-suggestion-message";
      messageElement.textContent = message;

      suggestionsBox.appendChild(messageElement);
      suggestionsBox.style.display = "block";
    }

    // "Use my current location" row, shown while the field is empty
    // and under a search error, so a route can still be started
    function appendCurrentLocationOption() {
      const svgNamespace = "http://www.w3.org/2000/svg";

      const icon = document.createElementNS(svgNamespace, "svg");
      icon.setAttribute("class", "icon");

      const iconUse = document.createElementNS(svgNamespace, "use");
      iconUse.setAttribute("href", "#i-locate");
      icon.appendChild(iconUse);

      const name = document.createElement("span");
      name.className = "route-suggestion-name";
      name.textContent = "Use my current location";

      const address = document.createElement("span");
      address.className = "route-suggestion-address";
      address.textContent = "Start from where you are now";

      const text = document.createElement("div");
      text.append(name, address);

      const button = document.createElement("button");
      button.type = "button";
      button.className = "route-suggestion-item route-suggestion-current";
      button.append(icon, text);

      button.addEventListener("click", () => {
        hideSuggestions();
        useCurrentLocation();
      });

      suggestionsBox.appendChild(button);
      suggestionsBox.style.display = "block";
    }

    function showCurrentLocationOption() {
      suggestionsBox.replaceChildren();
      appendCurrentLocationOption();
    }

    function maybeShowCurrentLocationOption() {
      if (options.offerCurrentLocation && input.value.trim().length < MIN_SEARCH_LENGTH) {
        showCurrentLocationOption();
      }
    }

    function selectLocation(location) {
      selectedLocations[locationKey] = location;

      input.value = location.label;

      hideSuggestions();

      if (options.onSelect) {
        options.onSelect();
      }
    }

    function displaySuggestions(locations) {
      suggestionsBox.replaceChildren();

      if (locations.length === 0) {
        showMessage("No matching locations found in India.");
        return;
      }

      locations.forEach((location) => {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "route-suggestion-item";

        const name = document.createElement("span");
        name.className = "route-suggestion-name";
        name.textContent = location.name;

        const address = document.createElement("span");
        address.className = "route-suggestion-address";
        address.textContent = location.address || "India";

        button.append(name, address);

        button.addEventListener("click", () => {
          selectLocation(location);
        });

        suggestionsBox.appendChild(button);
      });

      suggestionsBox.style.display = "block";
    }

    input.addEventListener("input", () => {
      selectedLocations[locationKey] = null;

      clearTimeout(debounceTimer);

      if (activeController) {
        activeController.abort();
        activeController = null;
      }

      const query = input.value.trim();
      const currentRequest = ++requestNumber;

      if (query.length < MIN_SEARCH_LENGTH) {
        hideSuggestions();
        maybeShowCurrentLocationOption();
        return;
      }

      debounceTimer = setTimeout(async () => {
        const controller = new AbortController();
        activeController = controller;

        // A search server can be slow or down; don't wait forever
        let timedOut = false;

        const timeoutId = setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, SEARCH_TIMEOUT_MS);

        showMessage("Searching locations...");

        try {
          const locations = await searchLocations(query, controller.signal);

          if (currentRequest !== requestNumber) {
            return;
          }

          displaySuggestions(locations);
        } catch (error) {
          // Aborted because the user kept typing: a newer search takes over
          if (error.name === "AbortError" && !timedOut) {
            return;
          }

          console.error("Location autocomplete error:", error);

          if (currentRequest === requestNumber) {
            showMessage(
              timedOut || error.timedOut
                ? "Location search is not responding. Try again in a moment."
                : "Unable to search locations. Try again in a moment.",
            );

            if (options.offerCurrentLocation) {
              appendCurrentLocationOption();
            }
          }
        } finally {
          clearTimeout(timeoutId);
        }
      }, SEARCH_DEBOUNCE_MS);
    });

    // Open on click, not on focus: on phones the panel is a bottom sheet,
    // so a list opened mid-tap moves the field and cancels the tap.
    input.addEventListener("click", maybeShowCurrentLocationOption);

    input.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        hideSuggestions();
      }

      if (event.key === "ArrowDown") {
        maybeShowCurrentLocationOption();
      }
    });

    document.addEventListener("click", (event) => {
      if (
        !input.contains(event.target) &&
        !suggestionsBox.contains(event.target)
      ) {
        hideSuggestions();
      }
    });
  }

  /* INITIALIZE BOTH LOCATION SEARCHES */

  setupAutocomplete(originInput, originSuggestions, "origin", {
    offerCurrentLocation: true,
    onSelect: cancelLocate,
  });

  setupAutocomplete(destinationInput, destinationSuggestions, "destination");

  // Typing in the starting point replaces the current location
  originInput.addEventListener("input", cancelLocate);

  /* ---------------------------------
       MAP STYLE READY
    --------------------------------- */

  function waitForMapStyle() {
    // The style is usable as soon as its layers exist,
    // even while tiles are still loading.
    if (map.getLayer("background")) {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      map.once("load", resolve);
    });
  }

  /* ---------------------------------
       ROUTE LAYERS
    --------------------------------- */

  async function prepareRouteLayers() {
    await waitForMapStyle();

    if (!map.getSource(ROUTE_SOURCE_ID)) {
      map.addSource(ROUTE_SOURCE_ID, {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: [],
        },
      });
    }

    const firstSymbolLayer = map
      .getStyle()
      .layers?.find((layer) => layer.type === "symbol")?.id;

    if (!map.getLayer(ROUTE_CASING_ID)) {
      map.addLayer(
        {
          id: ROUTE_CASING_ID,
          type: "line",
          source: ROUTE_SOURCE_ID,
          layout: {
            "line-cap": "round",
            "line-join": "round",
          },
          paint: {
            "line-color": ROUTE_CASING_COLOR,
            "line-width": 9,
          },
        },
        firstSymbolLayer,
      );
    }

    if (!map.getLayer(ROUTE_LINE_ID)) {
      map.addLayer(
        {
          id: ROUTE_LINE_ID,
          type: "line",
          source: ROUTE_SOURCE_ID,
          layout: {
            "line-cap": "round",
            "line-join": "round",
          },
          paint: {
            "line-color": ROUTE_COLOR,
            "line-width": 4.5,
          },
        },
        firstSymbolLayer,
      );
    }
  }

  /* ---------------------------------
       DRAW ROUTE
    --------------------------------- */

  // Keep the route clear of the floating panels
  function getRoutePadding() {
    if (window.innerWidth <= 760) {
      return {
        top: 80,
        bottom: Math.round(window.innerHeight * 0.56) + 90,
        left: 30,
        right: 30,
      };
    }

    const dashboard = document.getElementById("dashboard-panel");
    const dashboardOpen = dashboard && !dashboard.hidden;

    return {
      top: 90,
      bottom: 150,
      left: dashboardOpen ? 390 : 70,
      right: 410,
    };
  }

  async function drawRoute(geometry) {
    await prepareRouteLayers();

    const routeSource = map.getSource(ROUTE_SOURCE_ID);

    routeSource.setData({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: {},
          geometry,
        },
      ],
    });

    const coordinates = geometry.coordinates;

    const bounds = new maplibregl.LngLatBounds(coordinates[0], coordinates[0]);

    coordinates.forEach((coordinate) => {
      bounds.extend(coordinate);
    });

    map.fitBounds(bounds, {
      padding: getRoutePadding(),
      maxZoom: 15,
      duration: 1200,
    });
  }

  /* ---------------------------------
       OPENROUTESERVICE API
    --------------------------------- */

  async function calculateRoute(origin, destination, profile) {
    const endpoint = `${ROUTING_URL}${profile}/geojson`;

    const response = await fetch(endpoint, {
      method: "POST",

      headers: {
        Authorization: API_KEY,
        "Content-Type": "application/json",
        Accept: "application/geo+json, application/json",
      },

      body: JSON.stringify({
        coordinates: [
          [origin.longitude, origin.latitude],
          [destination.longitude, destination.latitude],
        ],
        instructions: false,
      }),
    });

    const responseData = await response.json().catch(() => null);

    if (!response.ok) {
      const errorMessage =
        responseData?.error?.message ||
        responseData?.error ||
        `Routing API error: HTTP ${response.status}`;

      throw new Error(
        typeof errorMessage === "string"
          ? errorMessage
          : JSON.stringify(errorMessage),
      );
    }

    const routeFeature = responseData?.features?.[0];

    if (
      !routeFeature?.geometry?.coordinates?.length ||
      !routeFeature.properties?.summary
    ) {
      throw new Error("Invalid route response from routing server.");
    }

    return routeFeature;
  }

  /* ---------------------------------
       CLEAR ROUTE
    --------------------------------- */

  function clearRoute() {
    const routeSource = map.getSource(ROUTE_SOURCE_ID);

    if (routeSource) {
      routeSource.setData({
        type: "FeatureCollection",
        features: [],
      });
    }

    summaryElement.style.display = "none";
    clearButton.style.display = "none";

    showStatus("Route cleared.");
  }

  /* ---------------------------------
       FORM SUBMISSION
    --------------------------------- */

  routeForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const originName = originInput.value.trim();
    const destinationName = destinationInput.value.trim();
    const selectedProfile = modeInput.value;

    if (!originName || !destinationName) {
      showStatus("Enter both locations.", true);
      return;
    }

    if (!API_KEY || API_KEY === "YOUR_OPENROUTESERVICE_API_KEY") {
      showStatus("Please configure your API key in config.js.", true);
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "Calculating...";

    summaryElement.style.display = "none";
    clearButton.style.display = "none";

    showStatus("Finding locations...");

    try {
      const origin = selectedLocations.origin;
      const destination = selectedLocations.destination;

      if (!origin || !destination) {
        showStatus(
          "Please select both locations from the suggestion list.",
          true,
        );
        return;
      }

      showStatus("Calculating route...");

      const routeFeature = await calculateRoute(
        origin,
        destination,
        selectedProfile,
      );

      await drawRoute(routeFeature.geometry);

      const summary = routeFeature.properties.summary;

      distanceElement.textContent = formatDistance(summary.distance);

      durationElement.textContent = formatDuration(summary.duration);

      summaryElement.style.display = "grid";
      clearButton.style.display = "block";

      const modeNames = {
        "driving-car": "Driving",
        "foot-walking": "Walking",
        "cycling-regular": "Cycling",
      };

      showStatus(
        `${modeNames[selectedProfile]} route: ${origin.label} to ${destination.label}`,
      );
    } catch (error) {
      console.error("OpenMap Routing Error:", error);
      showStatus(error.message || "Unable to calculate route.", true);
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "Find Route";
    }
  });

  /* ---------------------------------
       SWAP LOCATIONS
       (swaps the selected places too, so the
       route is calculated in the new direction)
    --------------------------------- */

  swapButton.addEventListener("click", () => {
    cancelLocate();

    const previousOrigin = originInput.value;

    originInput.value = destinationInput.value;
    destinationInput.value = previousOrigin;

    const previousSelection = selectedLocations.origin;

    selectedLocations.origin = selectedLocations.destination;
    selectedLocations.destination = previousSelection;

    refreshLocateButton();
  });

  /* ---------------------------------
       CLEAR BUTTON
    --------------------------------- */

  clearButton.addEventListener("click", clearRoute);

  /* ---------------------------------
       CLOSE PANEL
       (reopen from the toolbar, the "Plan route"
       button or the Routes switch)
    --------------------------------- */

  closeButton.addEventListener("click", () => {
    routePanel.hidden = true;
  });

  console.log("OpenMap multi-mode routing initialized.");
});
