// ============================================================
// INDIA LOCAL MAP
// PostgreSQL + PostGIS + Martin + MapLibre
//
// LABEL HIERARCHY
//
// ZOOM 3-5   : States
// ZOOM 4-7   : Major Cities
// ZOOM 6-8   : Level-5 Areas
// ZOOM 7-10  : Districts
// ZOOM 8-12  : Towns + Major Rivers
// ZOOM 10-15 : Villages
// ZOOM 10+   : Road Names
// ZOOM 12+   : POIs
// ZOOM 13+   : Buildings
// ============================================================

const MARTIN_URL = "http://localhost:3000";

// Map labels are drawn with glyphs served by Martin.
// To use Inter on the map as well, add the Inter font files to
// Martin's font directory and change this to ["Inter Regular"].
const OPENMAP_FONT = ["Noto Sans Regular"];

const OPENMAP_HOME = {
    center: [78.9629, 22.5937],
    zoom: 4,
};

// Soft, light palette matching the dashboard design
const OPENMAP_COLORS = {
    background: "#edf0f3",
    land: "#f0e7d8",
    water: "#a9d4df",
    waterway: "#86bdd0",
    forest: "#c4d9ae",
    park: "#d4e7c3",
    building: "#e2dcd1",
    buildingOutline: "#d3cbbd",
    boundary: "#9aa1ab",
    majorRoad: "#f1c784",
    minorRoad: "#ffffff",
    railway: "#a2a7ae",
    labelStrong: "#1d2025",
    label: "#41464e",
    labelMuted: "#6a6f78",
    labelState: "#5a5f68",
    labelWater: "#3a7f95",
    halo: "#ffffff",
};

// ============================================================
// MAP
// ============================================================

const map = new maplibregl.Map({
    container: "map",

    attributionControl: false,

    style: {
        version: 8,

        glyphs: `${MARTIN_URL}/font/{fontstack}/{range}`,

        // ====================================================
        // SOURCES
        // ====================================================

        sources: {

            india_states: {
                type: "vector",
                tiles: [`${MARTIN_URL}/india_state_labels/{z}/{x}/{y}`],
                minzoom: 3,
                maxzoom: 10,
            },

            india_admin5: {
                type: "vector",
                tiles: [`${MARTIN_URL}/india_admin5_labels/{z}/{x}/{y}`],
                minzoom: 6,
                maxzoom: 10,
            },

            india_admin6: {
                type: "vector",
                tiles: [`${MARTIN_URL}/india_admin6_labels/{z}/{x}/{y}`],
                minzoom: 7,
                maxzoom: 12,
            },

            osm_polygon: {
                type: "vector",
                tiles: [`${MARTIN_URL}/planet_osm_polygon/{z}/{x}/{y}`],
                minzoom: 0,
                maxzoom: 14,
            },

            osm_line: {
                type: "vector",
                tiles: [`${MARTIN_URL}/planet_osm_line/{z}/{x}/{y}`],
                minzoom: 0,
                maxzoom: 14,
            },

            osm_roads: {
                type: "vector",
                tiles: [`${MARTIN_URL}/planet_osm_roads/{z}/{x}/{y}`],
                minzoom: 0,
                maxzoom: 14,
            },

            osm_point: {
                type: "vector",
                tiles: [`${MARTIN_URL}/planet_osm_point/{z}/{x}/{y}`],
                minzoom: 0,
                maxzoom: 14,
            },
        },

        // ====================================================
        // LAYERS
        // ====================================================

        layers: [

            // BACKGROUND

            {
                id: "background",
                type: "background",
                paint: {
                    "background-color": OPENMAP_COLORS.background,
                },
            },

            // LAND

            {
                id: "land",
                type: "fill",
                source: "osm_polygon",
                "source-layer": "planet_osm_polygon",

                filter: [
                    "any",
                    ["==", ["get", "natural"], "land"],
                    ["==", ["get", "landuse"], "residential"],
                    ["==", ["get", "landuse"], "farmland"],
                    ["==", ["get", "landuse"], "forest"],
                    ["==", ["get", "natural"], "wood"],
                    ["==", ["get", "natural"], "grassland"],
                ],

                paint: {
                    "fill-color": OPENMAP_COLORS.land,
                    "fill-opacity": 0.75,
                },
            },

            // WATER

            {
                id: "water",
                type: "fill",
                source: "osm_polygon",
                "source-layer": "planet_osm_polygon",

                filter: [
                    "any",
                    ["==", ["get", "natural"], "water"],
                    ["==", ["get", "water"], "lake"],
                    ["==", ["get", "water"], "reservoir"],
                    ["==", ["get", "landuse"], "reservoir"],
                ],

                paint: {
                    "fill-color": OPENMAP_COLORS.water,
                    "fill-opacity": 0.95,
                },
            },

            // FOREST

            {
                id: "forest",
                type: "fill",
                source: "osm_polygon",
                "source-layer": "planet_osm_polygon",

                filter: [
                    "any",
                    ["==", ["get", "landuse"], "forest"],
                    ["==", ["get", "natural"], "wood"],
                ],

                paint: {
                    "fill-color": OPENMAP_COLORS.forest,
                    "fill-opacity": 0.85,
                },
            },

            // PARKS

            {
                id: "parks",
                type: "fill",
                source: "osm_polygon",
                "source-layer": "planet_osm_polygon",

                filter: [
                    "any",
                    ["==", ["get", "leisure"], "park"],
                    ["==", ["get", "leisure"], "garden"],
                ],

                paint: {
                    "fill-color": OPENMAP_COLORS.park,
                    "fill-opacity": 0.9,
                },
            },

            // STATE BOUNDARIES

            {
                id: "state-boundaries",
                type: "line",
                source: "osm_polygon",
                "source-layer": "planet_osm_polygon",
                minzoom: 3,

                filter: [
                    "all",
                    ["==", ["get", "boundary"], "administrative"],
                    ["==", ["get", "admin_level"], "4"],
                ],

                layout: {
                    "line-join": "round",
                },

                paint: {
                    "line-color": OPENMAP_COLORS.boundary,
                    "line-dasharray": [3, 2],

                    "line-width": [
                        "interpolate",
                        ["linear"],
                        ["zoom"],
                        3, 0.6,
                        5, 0.9,
                        8, 1.3,
                        12, 1.6,
                    ],
                },
            },

            // RIVERS

            {
                id: "rivers",
                type: "line",
                source: "osm_line",
                "source-layer": "planet_osm_line",
                minzoom: 5,

                filter: [
                    "any",
                    ["==", ["get", "waterway"], "river"],
                    ["==", ["get", "waterway"], "stream"],
                    ["==", ["get", "waterway"], "canal"],
                ],

                layout: {
                    "line-cap": "round",
                    "line-join": "round",
                },

                paint: {
                    "line-color": OPENMAP_COLORS.waterway,

                    "line-width": [
                        "interpolate",
                        ["linear"],
                        ["zoom"],
                        5, 0.4,
                        8, 0.8,
                        11, 1.5,
                        14, 3,
                    ],
                },
            },

            // RAILWAYS

            {
                id: "railways",
                type: "line",
                source: "osm_line",
                "source-layer": "planet_osm_line",
                minzoom: 7,

                filter: ["==", ["get", "railway"], "rail"],

                paint: {
                    "line-color": OPENMAP_COLORS.railway,

                    "line-width": [
                        "interpolate",
                        ["linear"],
                        ["zoom"],
                        7, 0.7,
                        12, 1.2,
                        16, 2,
                    ],
                },
            },

            // MAJOR ROADS

            {
                id: "major-roads",
                type: "line",
                source: "osm_roads",
                "source-layer": "planet_osm_roads",
                minzoom: 5,

                filter: [
                    "match",
                    ["get", "highway"],
                    ["motorway", "trunk", "primary"],
                    true,
                    false,
                ],

                layout: {
                    "line-cap": "round",
                    "line-join": "round",
                },

                paint: {
                    "line-color": OPENMAP_COLORS.majorRoad,

                    "line-width": [
                        "interpolate",
                        ["linear"],
                        ["zoom"],
                        5, 0.6,
                        8, 1,
                        11, 1.8,
                        14, 3,
                        17, 5,
                    ],
                },
            },

            // MINOR ROADS

            {
                id: "minor-roads",
                type: "line",
                source: "osm_roads",
                "source-layer": "planet_osm_roads",
                minzoom: 8,

                filter: [
                    "match",
                    ["get", "highway"],
                    ["motorway", "trunk", "primary"],
                    false,
                    true,
                ],

                layout: {
                    "line-cap": "round",
                    "line-join": "round",
                },

                paint: {
                    "line-color": OPENMAP_COLORS.minorRoad,

                    "line-width": [
                        "interpolate",
                        ["linear"],
                        ["zoom"],
                        8, 0.3,
                        10, 0.6,
                        13, 1.2,
                        16, 2.4,
                    ],
                },
            },

            // BUILDINGS

            {
                id: "buildings",
                type: "fill",
                source: "osm_polygon",
                "source-layer": "planet_osm_polygon",
                minzoom: 13,

                filter: ["has", "building"],

                paint: {
                    "fill-color": OPENMAP_COLORS.building,
                    "fill-outline-color": OPENMAP_COLORS.buildingOutline,
                    "fill-opacity": 0.9,
                },
            },

            // BUILDING LABELS

            {
                id: "building-labels",
                type: "symbol",
                source: "osm_polygon",
                "source-layer": "planet_osm_polygon",
                minzoom: 14,
                maxzoom: 18,

                filter: [
                    "all",
                    ["has", "building"],
                    ["has", "name"],
                    ["!=", ["get", "name"], ""],
                ],

                layout: {
                    "text-field": ["get", "name"],
                    "text-font": OPENMAP_FONT,

                    "text-size": [
                        "interpolate",
                        ["linear"],
                        ["zoom"],
                        14, 7,
                        15, 8,
                        16, 9,
                        18, 11,
                    ],

                    "text-anchor": "center",
                    "text-allow-overlap": false,
                    "text-ignore-placement": false,
                },

                paint: {
                    "text-color": OPENMAP_COLORS.labelMuted,
                    "text-halo-color": OPENMAP_COLORS.halo,
                    "text-halo-width": 1,
                },
            },

            // STATE LABELS

            {
                id: "state-labels",
                type: "symbol",
                source: "india_states",
                "source-layer": "india_state_labels",
                minzoom: 3,
                maxzoom: 6,

                filter: ["has", "name"],

                layout: {
                    "text-field": ["get", "name"],
                    "text-font": OPENMAP_FONT,
                    "text-transform": "uppercase",
                    "text-letter-spacing": 0.12,
                    "text-max-width": 8,

                    "text-size": [
                        "interpolate",
                        ["linear"],
                        ["zoom"],
                        3, 8,
                        4, 9.5,
                        5, 11.5,
                    ],

                    "text-anchor": "center",
                    "text-allow-overlap": false,
                    "text-ignore-placement": false,
                },

                paint: {
                    "text-color": OPENMAP_COLORS.labelState,
                    "text-halo-color": OPENMAP_COLORS.halo,
                    "text-halo-width": 1.6,
                },
            },

            // MAJOR CITIES

            {
                id: "city-labels",
                type: "symbol",
                source: "osm_point",
                "source-layer": "planet_osm_point",
                minzoom: 4,
                maxzoom: 8,

                filter: [
                    "all",
                    ["has", "name"],
                    ["==", ["get", "place"], "city"],
                ],

                layout: {
                    "text-field": ["get", "name"],
                    "text-font": OPENMAP_FONT,

                    "text-size": [
                        "interpolate",
                        ["linear"],
                        ["zoom"],
                        4, 9,
                        5, 10,
                        6, 12,
                        7, 13,
                    ],

                    "text-offset": [0, 1],
                    "text-anchor": "top",
                    "text-allow-overlap": false,
                },

                paint: {
                    "text-color": OPENMAP_COLORS.labelStrong,
                    "text-halo-color": OPENMAP_COLORS.halo,
                    "text-halo-width": 1.6,
                },
            },

            // LEVEL 5 AREAS

            {
                id: "admin5-labels",
                type: "symbol",
                source: "india_admin5",
                "source-layer": "india_admin5_labels",
                minzoom: 6,
                maxzoom: 9,

                filter: ["has", "name"],

                layout: {
                    "text-field": ["get", "name"],
                    "text-font": OPENMAP_FONT,

                    "text-size": [
                        "interpolate",
                        ["linear"],
                        ["zoom"],
                        6, 7,
                        7, 8,
                        8, 10,
                    ],

                    "text-anchor": "center",
                    "text-allow-overlap": false,
                },

                paint: {
                    "text-color": OPENMAP_COLORS.labelMuted,
                    "text-halo-color": OPENMAP_COLORS.halo,
                    "text-halo-width": 1.2,
                },
            },

            // DISTRICT LABELS

            {
                id: "district-labels",
                type: "symbol",
                source: "india_admin6",
                "source-layer": "india_admin6_labels",
                minzoom: 7,
                maxzoom: 11,

                filter: ["has", "name"],

                layout: {
                    "text-field": ["get", "name"],
                    "text-font": OPENMAP_FONT,

                    "text-size": [
                        "interpolate",
                        ["linear"],
                        ["zoom"],
                        7, 7,
                        8, 8,
                        9, 10,
                        10, 12,
                    ],

                    "text-anchor": "center",
                    "text-allow-overlap": false,
                    "text-ignore-placement": false,
                },

                paint: {
                    "text-color": OPENMAP_COLORS.labelMuted,
                    "text-halo-color": OPENMAP_COLORS.halo,
                    "text-halo-width": 1.2,
                },
            },

            // TOWNS

            {
                id: "town-labels",
                type: "symbol",
                source: "osm_point",
                "source-layer": "planet_osm_point",
                minzoom: 8,
                maxzoom: 13,

                filter: [
                    "all",
                    ["has", "name"],
                    ["==", ["get", "place"], "town"],
                ],

                layout: {
                    "text-field": ["get", "name"],
                    "text-font": OPENMAP_FONT,

                    "text-size": [
                        "interpolate",
                        ["linear"],
                        ["zoom"],
                        8, 7,
                        10, 9,
                        12, 11,
                    ],

                    "text-offset": [0, 1],
                    "text-anchor": "top",
                    "text-allow-overlap": false,
                },

                paint: {
                    "text-color": OPENMAP_COLORS.label,
                    "text-halo-color": OPENMAP_COLORS.halo,
                    "text-halo-width": 1.2,
                },
            },

            // RIVER LABELS

            {
                id: "river-labels",
                type: "symbol",
                source: "osm_line",
                "source-layer": "planet_osm_line",
                minzoom: 8,
                maxzoom: 12,

                filter: [
                    "all",
                    ["has", "name"],
                    [
                        "any",
                        ["==", ["get", "waterway"], "river"],
                        ["==", ["get", "waterway"], "canal"],
                    ],
                ],

                layout: {
                    "text-field": ["get", "name"],
                    "text-font": OPENMAP_FONT,

                    "text-size": [
                        "interpolate",
                        ["linear"],
                        ["zoom"],
                        8, 8,
                        10, 10,
                        12, 12,
                    ],

                    "symbol-placement": "line",
                    "text-allow-overlap": false,
                },

                paint: {
                    "text-color": OPENMAP_COLORS.labelWater,
                    "text-halo-color": OPENMAP_COLORS.halo,
                    "text-halo-width": 1.2,
                },
            },

            // VILLAGES

            {
                id: "village-labels",
                type: "symbol",
                source: "osm_point",
                "source-layer": "planet_osm_point",
                minzoom: 10,
                maxzoom: 15,

                filter: [
                    "all",
                    ["has", "name"],
                    ["==", ["get", "place"], "village"],
                ],

                layout: {
                    "text-field": ["get", "name"],
                    "text-font": OPENMAP_FONT,

                    "text-size": [
                        "interpolate",
                        ["linear"],
                        ["zoom"],
                        10, 7,
                        12, 9,
                        15, 11,
                    ],

                    "text-offset": [0, 1],
                    "text-anchor": "top",
                    "text-allow-overlap": false,
                },

                paint: {
                    "text-color": OPENMAP_COLORS.labelMuted,
                    "text-halo-color": OPENMAP_COLORS.halo,
                    "text-halo-width": 1,
                },
            },

            // ROAD LABELS

            {
                id: "road-labels",
                type: "symbol",
                source: "osm_roads",
                "source-layer": "planet_osm_roads",
                minzoom: 10,
                maxzoom: 17,

                filter: [
                    "all",
                    ["has", "name"],
                    ["!=", ["get", "name"], ""],
                ],

                layout: {
                    "text-field": ["get", "name"],
                    "text-font": OPENMAP_FONT,

                    "text-size": [
                        "interpolate",
                        ["linear"],
                        ["zoom"],
                        10, 7,
                        12, 9,
                        15, 11,
                        17, 13,
                    ],

                    "symbol-placement": "line",
                    "text-allow-overlap": false,
                },

                paint: {
                    "text-color": OPENMAP_COLORS.label,
                    "text-halo-color": OPENMAP_COLORS.halo,
                    "text-halo-width": 1.3,
                },
            },

            // POI LABELS

            {
                id: "poi-labels",
                type: "symbol",
                source: "osm_point",
                "source-layer": "planet_osm_point",
                minzoom: 12,
                maxzoom: 18,

                filter: [
                    "all",
                    ["has", "name"],
                    ["!=", ["get", "name"], ""],
                    [
                        "match",
                        ["get", "place"],
                        ["city", "town", "village"],
                        false,
                        true,
                    ],
                ],

                layout: {
                    "text-field": ["get", "name"],
                    "text-font": OPENMAP_FONT,

                    "text-size": [
                        "interpolate",
                        ["linear"],
                        ["zoom"],
                        12, 7,
                        15, 9,
                        18, 11,
                    ],

                    "text-offset": [0, 1],
                    "text-anchor": "top",
                    "text-allow-overlap": false,
                },

                paint: {
                    "text-color": OPENMAP_COLORS.labelMuted,
                    "text-halo-color": OPENMAP_COLORS.halo,
                    "text-halo-width": 1,
                },
            },
        ],
    },

    // MAP POSITION

    center: OPENMAP_HOME.center,
    zoom: OPENMAP_HOME.zoom,
    minZoom: 2,
    maxZoom: 18,
});

// GLOBAL MAP REFERENCE
// Used by dashboard.js, layers.js and other modules.

window.openMap = map;

// ============================================================
// CONTROLS
// Zoom/compass sit bottom-right next to GPS and measure;
// scale and attribution sit bottom-left above the profile.
// ============================================================

map.addControl(
    new maplibregl.NavigationControl({ visualizePitch: true }),
    "bottom-right"
);

map.addControl(
    new maplibregl.AttributionControl({
        compact: true,
        customAttribution:
            '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
    }),
    "bottom-left"
);

map.addControl(
    new maplibregl.ScaleControl({
        maxWidth: 110,
        unit: "metric",
    }),
    "bottom-left"
);

// ============================================================
// VIEW: GLOBE / FLAT MAP
// Used by the Globe | Map switch in dashboard.js.
// The choice is remembered in localStorage.
// ============================================================

window.openMapView = (function () {

    const STORAGE_KEY = "openmap:projection";

    let projection = readSavedProjection();

    function readSavedProjection() {
        try {
            return localStorage.getItem(STORAGE_KEY) === "mercator"
                ? "mercator"
                : "globe";
        } catch (error) {
            return "globe";
        }
    }

    function isStyleReady() {
        return Boolean(map.getLayer("background"));
    }

    function applyProjection() {

        if (!isStyleReady() || typeof map.setProjection !== "function") {
            return;
        }

        map.setProjection({ type: projection });
    }

    function applyAtmosphere() {

        if (typeof map.setSky !== "function") {
            return;
        }

        try {
            map.setSky({
                "sky-color": "#dfe6ee",
                "horizon-color": "#f6f8fb",
                "fog-color": "#eef2f6",
                "sky-horizon-blend": 0.5,
                "horizon-fog-blend": 0.6,
                "fog-ground-blend": 0.9,
                "atmosphere-blend": [
                    "interpolate",
                    ["linear"],
                    ["zoom"],
                    0, 0.8,
                    5, 0.6,
                    7, 0,
                ],
            });
        } catch (error) {
            console.warn("Atmosphere is not supported:", error);
        }
    }

    function notify() {
        document.dispatchEvent(
            new CustomEvent("openmap:viewchange", {
                detail: { projection },
            })
        );
    }

    map.on("style.load", () => {
        applyProjection();
        applyAtmosphere();
        notify();
    });

    return {

        getProjection() {
            return projection;
        },

        setProjection(type) {

            projection = type === "mercator" ? "mercator" : "globe";

            try {
                localStorage.setItem(STORAGE_KEY, projection);
            } catch (error) {
                // Storage can be unavailable (private mode); ignore.
            }

            applyProjection();
            notify();
        },

        resetView() {
            map.flyTo({
                center: OPENMAP_HOME.center,
                zoom: OPENMAP_HOME.zoom,
                bearing: 0,
                pitch: 0,
                essential: true,
            });
        },
    };

})();

// ============================================================
// LOAD
// ============================================================

map.on("load", () => {

    console.log("==========================================");
    console.log("INDIA LOCAL MAP");
    console.log("MapLibre + Martin + PostGIS");
    console.log("==========================================");

    console.log("Z3-5   States");
    console.log("Z4-7   Major Cities");
    console.log("Z6-8   Level-5 Areas");
    console.log("Z7-10  Districts");
    console.log("Z8-12  Towns + Rivers");
    console.log("Z10-15 Villages");
    console.log("Z10+   Road Names");
    console.log("Z12+   POIs");
    console.log("Z13+   Buildings");

    console.log("==========================================");

});

// ============================================================
// ERROR HANDLER
// ============================================================

map.on("error", (event) => {
    console.error("MAP ERROR:", event.error || event);
});