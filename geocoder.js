/* ============================================================
   OPENMAP GEOCODER
   One place-search function shared by the Search tool and the
   Route planner.

   - Tries OpenRouteService place search (Pelias) first, using the
     same API key as routing.
   - Falls back to Photon (photon.komoot.io) if that fails.
   - Always returns Photon-style GeoJSON features, so the code that
     draws the suggestion lists does not care which one answered.

   Optional settings in config.js, inside GEOCODING (all have defaults):
     PROVIDERS   ["ORS", "PHOTON"]  order to try
     ORS_URL     "https://api.heigit.org/pelias/v1/"
     TIMEOUT_MS  5000               wait per provider before giving up
============================================================ */

(function () {
  "use strict";

  const CONFIG = typeof OPENMAP_CONFIG !== "undefined" ? OPENMAP_CONFIG : {};
  const GEO = CONFIG.GEOCODING || {};
  const ROUTING = CONFIG.ROUTING || {};

  const ORS_URL = (GEO.ORS_URL || "https://api.heigit.org/pelias/v1/").replace(
    /\/+$/,
    "",
  );
  const PHOTON_URL = GEO.BASE_URL || "https://photon.komoot.io/api/";
  const COUNTRY = String(GEO.COUNTRY_CODE || "IN").toUpperCase();
  const LANGUAGE = GEO.LANGUAGE || "en";
  const TIMEOUT_MS = Number(GEO.TIMEOUT_MS) > 0 ? Number(GEO.TIMEOUT_MS) : 5000;

  const PROVIDER_ORDER = (
    Array.isArray(GEO.PROVIDERS) && GEO.PROVIDERS.length
      ? GEO.PROVIDERS
      : ["ORS", "PHOTON"]
  ).map((name) => String(name).toUpperCase());

  const MIN_QUERY_LENGTH = 2;

  const CACHE_TTL_MS = 10 * 60 * 1000;
  const CACHE_MAX_ENTRIES = 200;

  // Pelias says "IND"; the rest of the app expects "IN".
  // Only India is listed. If GEOCODING.COUNTRY_CODE is ever changed to
  // another country, add its pair here too.
  const ALPHA3_TO_ALPHA2 = { IND: "IN" };

  const cache = new Map();
  const downUntil = {};

  let lastProvider = null;

  /* =====================================
     ERRORS
  ===================================== */

  class GeocoderError extends Error {
    constructor(provider, message, status, timedOut) {
      super(message);
      this.name = "GeocoderError";
      this.provider = provider;
      this.status = status || 0;
      this.timedOut = Boolean(timedOut);
    }
  }

  function abortError() {
    return new DOMException("The search was cancelled.", "AbortError");
  }

  /* =====================================
     FETCH WITH TIMEOUT
  ===================================== */

  async function fetchJson(url, provider, callerSignal) {
    if (callerSignal && callerSignal.aborted) {
      throw abortError();
    }

    const controller = new AbortController();
    let timedOut = false;

    const onCallerAbort = () => controller.abort();

    if (callerSignal) {
      callerSignal.addEventListener("abort", onCallerAbort, { once: true });
    }

    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, TIMEOUT_MS);

    try {
      const response = await fetch(url, { signal: controller.signal });

      if (!response.ok) {
        throw new GeocoderError(provider, `HTTP ${response.status}`, response.status);
      }

      return await response.json();
    } catch (error) {
      if (timedOut) {
        throw new GeocoderError(provider, "timed out", 0, true);
      }

      if (error instanceof GeocoderError || error.name === "AbortError") {
        throw error;
      }

      // fetch() rejects with a TypeError for network and CORS failures
      throw new GeocoderError(provider, error.message || "network error");
    } finally {
      clearTimeout(timer);

      if (callerSignal) {
        callerSignal.removeEventListener("abort", onCallerAbort);
      }
    }
  }

  /* =====================================
     OPENROUTESERVICE (PELIAS)
  ===================================== */

  async function searchOrs(text, options) {
    const apiKey = ROUTING.API_KEY;

    if (!apiKey || apiKey === "YOUR_OPENROUTESERVICE_API_KEY") {
      throw new GeocoderError("ORS", "no OpenRouteService API key");
    }

    const url = new URL(`${ORS_URL}/autocomplete`);

    url.searchParams.set("api_key", apiKey);
    url.searchParams.set("text", text);
    url.searchParams.set("size", String(options.limit));
    url.searchParams.set("boundary.country", COUNTRY);
    url.searchParams.set("lang", LANGUAGE);

    if (options.focus) {
      url.searchParams.set("focus.point.lat", String(options.focus.lat));
      url.searchParams.set("focus.point.lon", String(options.focus.lon));
    }

    const data = await fetchJson(url, "ORS", options.signal);

    return (data.features || []).map(peliasToPhoton);
  }

  function peliasToPhoton(feature) {
    const p = feature.properties || {};
    const geometry = feature.geometry || {};

    return {
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: geometry.coordinates,
      },
      properties: {
        name: p.name,
        housenumber: p.housenumber,
        street: p.street,
        district: p.neighbourhood || p.borough,
        city: p.locality || p.localadmin,
        county: p.county,
        state: p.region,
        postcode: p.postalcode,
        country: p.country,
        // An unlisted country keeps its 3-letter code, so it fails the country check
        countrycode: ALPHA3_TO_ALPHA2[p.country_a] || p.country_a || undefined,
      },
    };
  }

  /* =====================================
     PHOTON
  ===================================== */

  async function searchPhoton(text, options) {
    const url = new URL(PHOTON_URL);

    url.searchParams.set("q", text);
    url.searchParams.set("limit", String(options.limit));
    url.searchParams.set("lang", LANGUAGE);
    url.searchParams.set("countrycode", COUNTRY);

    if (options.focus) {
      url.searchParams.set("lat", String(options.focus.lat));
      url.searchParams.set("lon", String(options.focus.lon));
    }

    const data = await fetchJson(url, "PHOTON", options.signal);

    return data.features || [];
  }

  const PROVIDER_FUNCTIONS = {
    ORS: searchOrs,
    PHOTON: searchPhoton,
  };

  /* =====================================
     PROVIDER HEALTH
  ===================================== */

  function isDown(name) {
    return (downUntil[name] || 0) > Date.now();
  }

  function markDown(name, error) {
    let pauseMs = 60 * 1000;

    if (error.status === 401 || error.status === 403) {
      pauseMs = 10 * 60 * 1000;
    } else if (error.status === 429) {
      pauseMs = 2 * 60 * 1000;
    }

    downUntil[name] = Date.now() + pauseMs;
  }

  // Healthy providers first; ones that just failed are still tried last
  function orderedProviders() {
    const known = PROVIDER_ORDER.filter((name) => PROVIDER_FUNCTIONS[name]);
    const healthy = known.filter((name) => !isDown(name));
    const resting = known.filter((name) => isDown(name));

    return [...healthy, ...resting];
  }

  /* =====================================
     CLEAN-UP + CACHE
  ===================================== */

  function keepUsable(features) {
    return features.filter((feature) => {
      const coordinates = feature && feature.geometry && feature.geometry.coordinates;

      if (
        !Array.isArray(coordinates) ||
        coordinates.length < 2 ||
        !coordinates.every(Number.isFinite)
      ) {
        return false;
      }

      const countryCode = String(
        (feature.properties || {}).countrycode || "",
      ).toUpperCase();

      return !countryCode || countryCode === COUNTRY;
    });
  }

  function cacheGet(key) {
    const entry = cache.get(key);

    if (!entry) {
      return null;
    }

    if (Date.now() - entry.time > CACHE_TTL_MS) {
      cache.delete(key);
      return null;
    }

    return entry.features;
  }

  function cacheSet(key, features) {
    if (cache.size >= CACHE_MAX_ENTRIES) {
      cache.delete(cache.keys().next().value);
    }

    cache.set(key, { time: Date.now(), features });
  }

  /* =====================================
     PUBLIC SEARCH
  ===================================== */

  async function search(query, options = {}) {
    const text = String(query || "")
      .replace(/\s+/g, " ")
      .trim();

    if (text.length < MIN_QUERY_LENGTH) {
      return [];
    }

    const limit = Number(options.limit) > 0 ? Number(options.limit) : GEO.RESULT_LIMIT || 5;

    const focus =
      options.focus &&
      Number.isFinite(options.focus.lat) &&
      Number.isFinite(options.focus.lon)
        ? options.focus
        : null;

    const cacheKey = [
      text.toLowerCase(),
      limit,
      focus ? `${focus.lat},${focus.lon}` : "",
    ].join("|");

    const cached = cacheGet(cacheKey);

    if (cached) {
      return cached.slice();
    }

    const order = orderedProviders();
    const failures = [];

    let foundNothing = false;

    for (let i = 0; i < order.length; i++) {
      const name = order[i];

      if (options.signal && options.signal.aborted) {
        throw abortError();
      }

      try {
        const features = keepUsable(
          await PROVIDER_FUNCTIONS[name](text, {
            limit,
            focus,
            signal: options.signal,
          }),
        );

        lastProvider = name;

        if (features.length > 0) {
          cacheSet(cacheKey, features);
          return features.slice();
        }

        // Nothing found. Ask the next provider only if it looks healthy,
        // so a dead server never delays a plain "no results".
        const next = order[i + 1];

        foundNothing = true;

        if (!next || isDown(next)) {
          return [];
        }
      } catch (error) {
        // The caller cancelled (the user kept typing): not a failure
        if (error.name === "AbortError") {
          throw error;
        }

        markDown(name, error);
        failures.push(error);

        console.warn(`OpenMap geocoder: ${name} failed (${error.message}).`);
      }
    }

    if (foundNothing) {
      return [];
    }

    const summary = new GeocoderError(
      "ALL",
      failures.map((failure) => `${failure.provider}: ${failure.message}`).join("; ") ||
        "no search provider is available",
    );

    summary.timedOut =
      failures.length > 0 && failures.every((failure) => failure.timedOut);

    throw summary;
  }

  window.OpenMapGeocoder = {
    search,
    clearCache: () => cache.clear(),
    get lastProvider() {
      return lastProvider;
    },
  };
})();