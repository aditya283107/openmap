/* ============================================================
   OPENMAP DASHBOARD CONTROLLER
   Toolbar · floating panels · live map insights · places
   view switch · legend · export · quick navigation
   MapLibre + Martin + PostGIS
============================================================ */

document.addEventListener("DOMContentLoaded", () => {

    const map = window.openMap;

    if (!map) {
        console.warn(
            "OpenMap instance was not found. Check app.js script order."
        );
        return;
    }

    const byId = (id) => document.getElementById(id);

    const mobileQuery = window.matchMedia("(max-width: 760px)");

    // ========================================================
    // ELEMENTS
    // ========================================================

    const toolButtons = document.querySelectorAll(".tool-btn[data-tool]");
    const dashboardPanel = byId("dashboard-panel");

    // Every panel that lives in the right-hand column
    const panels = {
        map: byId("places-panel"),
        search: byId("search-container"),
        routing: byId("route-panel"),
        layers: byId("map-layers-panel"),
    };

    const viewButtons = document.querySelectorAll("[data-view]");
    const jumpChips = document.querySelectorAll("[data-jump]");
    const legend = byId("legend");
    const legendButton = byId("legend-open");
    const fullscreenButton = byId("fullscreen-toggle");
    const exportButton = byId("export-map");

    const statFeatures = byId("stat-features");
    const statZoom = byId("stat-zoom");
    const statProjection = byId("stat-projection");
    const statChart = byId("stat-chart");
    const statCenter = byId("stat-center");
    const statCursor = byId("stat-cursor");
    const layerStatus = byId("layer-status");

    const placesList = byId("places-list");
    const placesFoot = byId("places-foot");
    const placeTabButtons = document.querySelectorAll("[data-place-tab]");

    let dashboardVisible = !mobileQuery.matches;

    // ========================================================
    // HELPERS
    // ========================================================

    const numberFormat = new Intl.NumberFormat("en-IN");

    const compactFormat = new Intl.NumberFormat("en", {
        notation: "compact",
        maximumFractionDigits: 1,
    });

    function createElement(tag, className, text) {

        const element = document.createElement(tag);

        if (className) {
            element.className = className;
        }

        if (text !== undefined && text !== null) {
            element.textContent = text;
        }

        return element;
    }

    function createIcon(symbolId) {

        const namespace = "http://www.w3.org/2000/svg";

        const svg = document.createElementNS(namespace, "svg");
        svg.setAttribute("class", "icon");
        svg.setAttribute("aria-hidden", "true");

        const use = document.createElementNS(namespace, "use");
        use.setAttribute("href", `#${symbolId}`);

        svg.appendChild(use);

        return svg;
    }

    function debounce(callback, wait) {

        let timer = null;

        return (...args) => {
            clearTimeout(timer);
            timer = setTimeout(() => callback(...args), wait);
        };
    }

    function capitalize(text) {
        return text.charAt(0).toUpperCase() + text.slice(1);
    }

    function formatCoordinate(lat, lng, digits = 4) {

        const northSouth = lat >= 0 ? "N" : "S";
        const eastWest = lng >= 0 ? "E" : "W";

        return `${Math.abs(lat).toFixed(digits)}° ${northSouth}, ` +
            `${Math.abs(lng).toFixed(digits)}° ${eastWest}`;
    }

    function toRadians(degrees) {
        return (degrees * Math.PI) / 180;
    }

    // Great-circle distance in kilometres
    function distanceKm(from, to) {

        const earthRadius = 6371;

        const dLat = toRadians(to.lat - from.lat);
        const dLng = toRadians(to.lng - from.lng);

        const a =
            Math.sin(dLat / 2) ** 2 +
            Math.cos(toRadians(from.lat)) *
            Math.cos(toRadians(to.lat)) *
            Math.sin(dLng / 2) ** 2;

        return 2 * earthRadius * Math.asin(Math.sqrt(a));
    }

    // Initial compass bearing in degrees (0 = north)
    function bearingDegrees(from, to) {

        const lat1 = toRadians(from.lat);
        const lat2 = toRadians(to.lat);
        const dLng = toRadians(to.lng - from.lng);

        const y = Math.sin(dLng) * Math.cos(lat2);

        const x =
            Math.cos(lat1) * Math.sin(lat2) -
            Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);

        return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    }

    function formatKm(kilometres) {

        if (kilometres < 0.05) {
            return "At centre";
        }

        if (kilometres < 1) {
            return `${Math.round(kilometres * 1000)} m`;
        }

        if (kilometres < 100) {
            return `${kilometres.toFixed(1)} km`;
        }

        return `${numberFormat.format(Math.round(kilometres))} km`;
    }

    function isMapReady() {
        return Boolean(map.getLayer("background"));
    }

    function isLayerVisible(layerId) {
        return (
            Boolean(map.getLayer(layerId)) &&
            map.getLayoutProperty(layerId, "visibility") !== "none"
        );
    }

    function measurementActive() {
        return (
            typeof window.isMeasuring === "function" &&
            window.isMeasuring()
        );
    }

    // ========================================================
    // RIGHT-HAND PANELS
    // ========================================================

    function getActiveTool() {

        for (const [name, panel] of Object.entries(panels)) {
            if (panel && !panel.hidden) {
                return name;
            }
        }

        return measurementActive() ? "distance" : null;
    }

    function syncToolState() {

        const activeTool = getActiveTool();

        toolButtons.forEach((button) => {

            const tool = button.dataset.tool;

            const isOn = tool === "dashboard"
                ? dashboardVisible
                : tool === activeTool;

            button.classList.toggle("active", isOn);
            button.setAttribute("aria-pressed", String(isOn));
        });

        const routesButton = document.querySelector('[data-view="routes"]');

        if (routesButton) {
            routesButton.classList.toggle("is-on", activeTool === "routing");
        }
    }

    function closeFloatingPanels({ keepMeasurement = false } = {}) {

        Object.values(panels).forEach((panel) => {
            if (panel) {
                panel.hidden = true;
            }
        });

        // Measurement shares the right-hand column, so it is
        // finished when another panel takes its place.
        if (
            !keepMeasurement &&
            measurementActive() &&
            typeof window.stopMeasurement === "function"
        ) {
            window.stopMeasurement();
        }

        syncToolState();
    }

    function openPanel(name, { focus = true } = {}) {

        closeFloatingPanels();

        if (name === "layers") {

            if (typeof window.openMapLayersPanel === "function") {
                window.openMapLayersPanel();
            } else {
                console.warn("Map layers panel is not available.");
            }

        } else if (panels[name]) {

            panels[name].hidden = false;

        }

        if (focus && !mobileQuery.matches) {

            if (name === "search") {
                byId("search-input")?.focus();
            }

            if (name === "routing") {
                byId("route-origin")?.focus();
            }
        }

        if (name === "map") {
            refreshPlaces();
        }

        syncToolState();
    }

    function togglePanel(name) {

        if (panels[name] && !panels[name].hidden) {
            closeFloatingPanels();
        } else {
            openPanel(name);
        }
    }

    // Keep the toolbar in sync when a panel closes itself
    // (each panel's own × button lives in its module).

    const panelObserver = new MutationObserver(syncToolState);

    Object.values(panels).forEach((panel) => {
        if (panel) {
            panelObserver.observe(panel, {
                attributes: true,
                attributeFilter: ["hidden"],
            });
        }
    });

    byId("places-close")?.addEventListener("click", () => {
        panels.map.hidden = true;
    });

    // Measurement started from the map control also takes
    // over the right-hand column.

    document.addEventListener("openmap:measurement", (event) => {

        if (event.detail?.active) {
            Object.values(panels).forEach((panel) => {
                if (panel) {
                    panel.hidden = true;
                }
            });
        }

        syncToolState();
    });

    // ========================================================
    // DASHBOARD (LEFT COLUMN)
    // ========================================================

    function setDashboardVisible(visible) {

        dashboardVisible = visible;

        if (dashboardPanel) {
            dashboardPanel.hidden = !visible;
        }

        if (visible) {
            updateInsights();
        }

        syncToolState();
    }

    // ========================================================
    // TOOLBAR NAVIGATION
    // ========================================================

    toolButtons.forEach((button) => {

        button.addEventListener("click", () => {

            const tool = button.dataset.tool;

            switch (tool) {

                // ---------------------------------------------
                // DASHBOARD
                // ---------------------------------------------

                case "dashboard":

                    setDashboardVisible(!dashboardVisible);

                    return;

                // ---------------------------------------------
                // PLACES, SEARCH, ROUTE PLANNER, LAYERS
                // ---------------------------------------------

                case "map":
                case "search":
                case "routing":
                case "layers":

                    togglePanel(tool);

                    break;

                // ---------------------------------------------
                // DISTANCE MEASUREMENT
                // ---------------------------------------------

                case "distance":

                    closeFloatingPanels({ keepMeasurement: true });

                    if (typeof window.toggleMeasurement === "function") {
                        window.toggleMeasurement();
                    } else {
                        console.warn(
                            "Distance measurement function is unavailable."
                        );
                    }

                    break;

                // ---------------------------------------------
                // GPS LOCATION
                // ---------------------------------------------

                case "gps": {

                    const gpsButton =
                        document.querySelector(".gps-control");

                    if (gpsButton) {
                        gpsButton.click();
                    } else {
                        console.warn("GPS control button was not found.");
                    }

                    break;
                }

                // ---------------------------------------------
                // ACCOUNT SETTINGS
                // ---------------------------------------------

                case "settings":

                    if (typeof window.openAccountSettings === "function") {
                        window.openAccountSettings();
                    } else {
                        console.warn(
                            "Account settings function is unavailable."
                        );
                    }

                    break;

                default:
                    break;
            }

            // On phones the dashboard makes room for the tool
            if (mobileQuery.matches) {
                setDashboardVisible(false);
            }

            syncToolState();

        });

    });

    // ========================================================
    // INSIGHTS: FEATURES IN VIEW
    // ========================================================

    const FEATURE_GROUPS = [
        { key: "states", label: "States", short: "State", layers: ["state-labels"] },
        { key: "districts", label: "Districts", short: "Dist", layers: ["admin5-labels", "district-labels"] },
        { key: "cities", label: "Cities", short: "City", layers: ["city-labels"] },
        { key: "towns", label: "Towns", short: "Town", layers: ["town-labels"] },
        { key: "villages", label: "Villages", short: "Vill", layers: ["village-labels"] },
        { key: "roads", label: "Roads", short: "Road", layers: ["major-roads", "minor-roads"] },
        { key: "pois", label: "Points of interest", short: "POI", layers: ["poi-labels"] },
        { key: "buildings", label: "Buildings", short: "Bldg", layers: ["buildings"] },
    ];

    const chartColumns = {};

    function buildChart() {

        if (!statChart || statChart.childElementCount) {
            return;
        }

        FEATURE_GROUPS.forEach((group) => {

            const column = createElement("div", "bar-col is-empty");
            const value = createElement("span", "bar-value", "–");
            const track = createElement("span", "bar-track");
            const bar = createElement("span", "bar");

            track.appendChild(bar);

            column.append(
                value,
                track,
                createElement("span", "bar-label", group.short)
            );

            statChart.appendChild(column);

            chartColumns[group.key] = { column, value, bar };
        });
    }

    // Lines and polygons can appear once per tile, so they are
    // de-duplicated by feature id or osm_id where available.
    function countRenderedFeatures(layerIds) {

        const visibleLayers = layerIds.filter(isLayerVisible);

        if (!visibleLayers.length) {
            return 0;
        }

        const features = map.queryRenderedFeatures({
            layers: visibleLayers,
        });

        const seen = new Set();
        let unidentified = 0;

        features.forEach((feature) => {

            const id = feature.id ?? feature.properties?.osm_id;

            if (id === undefined || id === null) {
                unidentified += 1;
            } else {
                seen.add(`${feature.layer.id}:${id}`);
            }
        });

        return seen.size + unidentified;
    }

    function updateFeatureStats() {

        if (!dashboardVisible || !isMapReady()) {
            return;
        }

        buildChart();

        const counts = {};
        let total = 0;

        FEATURE_GROUPS.forEach((group) => {
            const count = countRenderedFeatures(group.layers);
            counts[group.key] = count;
            total += count;
        });

        if (statFeatures) {
            statFeatures.textContent = numberFormat.format(total);
        }

        const max = Math.max(1, ...Object.values(counts));

        FEATURE_GROUPS.forEach((group) => {

            const parts = chartColumns[group.key];

            if (!parts) {
                return;
            }

            const count = counts[group.key];

            parts.column.classList.toggle("is-empty", count === 0);
            parts.column.title =
                `${group.label}: ${numberFormat.format(count)}`;

            parts.value.textContent =
                count ? compactFormat.format(count) : "–";

            parts.bar.style.height = count
                ? `${Math.max(6, (count / max) * 100)}%`
                : "0";
        });
    }

    // ========================================================
    // INSIGHTS: CAMERA AND CURSOR
    // ========================================================

    function updateCameraStats() {

        const center = map.getCenter();

        if (statCenter) {
            statCenter.textContent =
                formatCoordinate(center.lat, center.lng);
        }

        if (statZoom) {
            statZoom.textContent = `Zoom ${map.getZoom().toFixed(1)}`;
        }
    }

    function updateProjectionChip() {

        if (!statProjection) {
            return;
        }

        const projection =
            window.openMapView?.getProjection?.() || "globe";

        statProjection.textContent =
            projection === "globe" ? "Globe view" : "Map view";
    }

    let cameraFrame = null;

    map.on("move", () => {

        if (cameraFrame) {
            return;
        }

        cameraFrame = requestAnimationFrame(() => {
            cameraFrame = null;
            updateCameraStats();
        });
    });

    let cursorFrame = null;
    let cursorPosition = null;

    map.on("mousemove", (event) => {

        cursorPosition = event.lngLat;

        if (cursorFrame) {
            return;
        }

        cursorFrame = requestAnimationFrame(() => {

            cursorFrame = null;

            if (
                statCursor &&
                cursorPosition &&
                Number.isFinite(cursorPosition.lat) &&
                Number.isFinite(cursorPosition.lng)
            ) {
                statCursor.textContent = formatCoordinate(
                    cursorPosition.lat,
                    cursorPosition.lng
                );
            }
        });
    });

    map.getCanvasContainer().addEventListener("mouseleave", () => {
        if (statCursor) {
            statCursor.textContent = "Move over the map";
        }
    });

    // Copy the map centre to the clipboard

    const copyButton = byId("copy-center");

    copyButton?.addEventListener("click", async () => {

        const center = map.getCenter();
        const text = `${center.lat.toFixed(6)}, ${center.lng.toFixed(6)}`;

        try {
            await navigator.clipboard.writeText(text);
            copyButton.dataset.tip = "Copied!";
            copyButton.classList.add("is-done");
        } catch (error) {
            copyButton.dataset.tip = "Copy failed";
        }

        setTimeout(() => {
            copyButton.dataset.tip = "Copy";
            copyButton.classList.remove("is-done");
        }, 1600);
    });

    // ========================================================
    // INSIGHTS: LAYER VISIBILITY
    // ========================================================

    const VISIBILITY_GROUPS = [
        {
            label: "Base",
            color: "var(--seg-blue)",
            layers: ["land", "water", "forest", "parks", "state-boundaries", "rivers"],
        },
        {
            label: "Transport",
            color: "var(--seg-sand)",
            layers: ["major-roads", "minor-roads", "railways"],
        },
        {
            label: "Labels",
            color: "var(--seg-teal)",
            layers: [
                "state-labels", "admin5-labels", "district-labels",
                "city-labels", "town-labels", "village-labels",
                "road-labels", "poi-labels", "river-labels",
            ],
        },
        {
            label: "Buildings",
            color: "var(--seg-green)",
            layers: ["buildings", "building-labels"],
        },
    ];

    function renderLayerStatus() {

        if (!layerStatus || !isMapReady()) {
            return;
        }

        const segments = VISIBILITY_GROUPS.map((group) => {

            const available = group.layers.filter((id) => map.getLayer(id));
            const visible = available.filter(isLayerVisible);

            const percent = available.length
                ? Math.round((visible.length / available.length) * 100)
                : 0;

            const segment = createElement("div", "segment");
            segment.style.setProperty("--segment-color", group.color);
            segment.title =
                `${group.label}: ${visible.length} of ${available.length} layers visible`;

            const bar = createElement("span", "segment-bar");
            const fill = createElement("span", "segment-fill");
            fill.style.width = `${percent}%`;
            bar.appendChild(fill);

            segment.append(
                createElement("span", "segment-label", group.label),
                createElement("span", "segment-value", `${percent}%`),
                bar
            );

            return segment;
        });

        layerStatus.replaceChildren(...segments);
    }

    byId("layer-status-open")?.addEventListener("click", () => {
        openPanel("layers");
    });

    function updateInsights() {
        updateCameraStats();
        updateProjectionChip();
        updateFeatureStats();
        renderLayerStatus();
    }

    // ========================================================
    // PLACES IN VIEW
    // ========================================================

    const PLACE_TABS = {
        city: {
            layer: "city-labels",
            label: "City",
            singular: "city",
            plural: "cities",
            zoomTo: 11,
        },
        town: {
            layer: "town-labels",
            label: "Town",
            singular: "town",
            plural: "towns",
            zoomTo: 12.5,
        },
        village: {
            layer: "village-labels",
            label: "Village",
            singular: "village",
            plural: "villages",
            zoomTo: 14,
        },
        poi: {
            layer: "poi-labels",
            label: "Place",
            singular: "point of interest",
            plural: "points of interest",
            zoomTo: 16.5,
        },
    };

    const POI_KEYS = [
        "amenity", "tourism", "shop", "leisure", "historic",
        "office", "railway", "aeroway", "healthcare", "man_made",
        "natural", "place",
    ];

    const MAX_PLACES = 40;

    let activePlaceTab = "city";

    function describePoi(properties = {}) {

        for (const key of POI_KEYS) {

            const value = properties[key];

            if (typeof value === "string" && value && value !== "yes") {
                return capitalize(value.replace(/[_-]+/g, " "));
            }
        }

        return "Place";
    }

    function showPlacesMessage(text, action) {

        const item = createElement("li", "panel-empty");

        item.appendChild(createElement("p", null, text));

        if (action) {

            const button = createElement(
                "button",
                "btn btn-light btn-sm",
                action.label
            );

            button.type = "button";
            button.addEventListener("click", action.onClick);

            item.appendChild(button);
        }

        placesList.replaceChildren(item);
        placesFoot.textContent = "";
    }

    function createPlaceRow(place, tab) {

        const item = createElement("li");

        const row = createElement("button", "place-row");
        row.type = "button";
        row.dataset.kind = activePlaceTab;
        row.title = `Fly to ${place.name}`;

        // Top line: name + type

        const top = createElement("div", "place-top");

        const status = createElement("span", "place-status");
        status.append(
            createElement("i", "status-dot"),
            document.createTextNode(place.kind)
        );

        top.append(
            createElement("strong", "place-name", place.name),
            status
        );

        // Bottom line: coordinates —➤— distance from centre

        const route = createElement("div", "place-route");

        const line = createElement("span", "route-line");
        line.setAttribute("aria-hidden", "true");

        const arrow = createElement("span", "route-arrow");
        arrow.style.transform =
            `rotate(${place.bearing - map.getBearing()}deg)`;
        arrow.appendChild(createIcon("i-nav"));

        line.append(createElement("i", "route-start"), arrow);

        route.append(
            createElement(
                "span",
                "place-coord",
                formatCoordinate(place.lat, place.lng, 2)
            ),
            line,
            createElement("span", "place-distance", formatKm(place.distance))
        );

        row.append(top, route);

        row.addEventListener("click", () => {
            map.flyTo({
                center: [place.lng, place.lat],
                zoom: Math.max(map.getZoom(), tab.zoomTo),
                essential: true,
            });
        });

        item.appendChild(row);

        return item;
    }

    function refreshPlaces() {

        if (!panels.map || panels.map.hidden || !placesList) {
            return;
        }

        const tab = PLACE_TABS[activePlaceTab];

        if (!isMapReady()) {
            showPlacesMessage("Loading map data…");
            return;
        }

        const layer = map.getLayer(tab.layer);

        if (!layer) {
            showPlacesMessage(`The ${tab.plural} layer is not available.`);
            return;
        }

        if (!isLayerVisible(tab.layer)) {
            showPlacesMessage(
                `${capitalize(tab.plural)} are hidden on the map.`,
                {
                    label: "Open Map Layers",
                    onClick: () => openPanel("layers"),
                }
            );
            return;
        }

        const zoom = map.getZoom();
        const minzoom = layer.minzoom ?? 0;
        const maxzoom = layer.maxzoom ?? 24;

        if (zoom < minzoom) {
            showPlacesMessage(
                `${capitalize(tab.plural)} appear from zoom ${minzoom}. ` +
                `You are at zoom ${zoom.toFixed(1)}.`,
                {
                    label: `Zoom in to ${minzoom}`,
                    onClick: () => map.easeTo({ zoom: minzoom + 0.3 }),
                }
            );
            return;
        }

        if (zoom >= maxzoom) {
            showPlacesMessage(
                `${capitalize(tab.plural)} are shown below zoom ${maxzoom}.`,
                {
                    label: "Zoom out",
                    onClick: () => map.easeTo({ zoom: maxzoom - 0.5 }),
                }
            );
            return;
        }

        const center = map.getCenter();
        const seen = new Set();
        const places = [];

        map.queryRenderedFeatures({ layers: [tab.layer] })
            .forEach((feature) => {

                const name = feature.properties?.name;
                const geometry = feature.geometry;

                if (!name || geometry?.type !== "Point") {
                    return;
                }

                const [lng, lat] = geometry.coordinates;

                if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
                    return;
                }

                const key = `${name}|${lng.toFixed(3)}|${lat.toFixed(3)}`;

                if (seen.has(key)) {
                    return;
                }

                seen.add(key);

                const point = { lng, lat };

                places.push({
                    name,
                    lng,
                    lat,
                    kind: activePlaceTab === "poi"
                        ? describePoi(feature.properties)
                        : tab.label,
                    distance: distanceKm(center, point),
                    bearing: bearingDegrees(center, point),
                });
            });

        if (!places.length) {
            showPlacesMessage(
                `No ${tab.plural} are labelled in this view. ` +
                "Try panning or zooming the map."
            );
            return;
        }

        places.sort((a, b) => a.distance - b.distance);

        placesList.replaceChildren(
            ...places
                .slice(0, MAX_PLACES)
                .map((place) => createPlaceRow(place, tab))
        );

        placesFoot.textContent = places.length > MAX_PLACES
            ? `Showing the ${MAX_PLACES} nearest of ${places.length} ${tab.plural} on screen`
            : `${places.length} ${places.length === 1 ? tab.singular : tab.plural} on screen`;
    }

    placeTabButtons.forEach((button) => {

        button.addEventListener("click", () => {

            activePlaceTab = button.dataset.placeTab;

            placeTabButtons.forEach((tabButton) => {
                const isOn = tabButton === button;
                tabButton.classList.toggle("active", isOn);
                tabButton.setAttribute("aria-selected", String(isOn));
            });

            refreshPlaces();
        });

    });

    // ========================================================
    // REFRESH AFTER THE MAP SETTLES
    // ========================================================

    const refreshAfterIdle = debounce(() => {
        updateFeatureStats();
        refreshPlaces();
    }, 150);

    map.on("idle", refreshAfterIdle);

    document.addEventListener("openmap:layerschange", () => {
        renderLayerStatus();
        refreshAfterIdle();
    });

    // ========================================================
    // VIEW SWITCH: GLOBE | MAP | ROUTES
    // ========================================================

    function syncViewSwitch() {

        const projection =
            window.openMapView?.getProjection?.() || "globe";

        viewButtons.forEach((button) => {

            const view = button.dataset.view;

            if (view === "routes") {
                return;
            }

            const isOn =
                (view === "globe" && projection === "globe") ||
                (view === "map" && projection === "mercator");

            button.classList.toggle("active", isOn);
            button.setAttribute("aria-pressed", String(isOn));
        });

        updateProjectionChip();
    }

    viewButtons.forEach((button) => {

        button.addEventListener("click", () => {

            const view = button.dataset.view;

            if (view === "routes") {

                togglePanel("routing");

                if (mobileQuery.matches) {
                    setDashboardVisible(false);
                }

                return;
            }

            window.openMapView?.setProjection(
                view === "globe" ? "globe" : "mercator"
            );

            syncViewSwitch();
        });

    });

    document.addEventListener("openmap:viewchange", syncViewSwitch);

    // ========================================================
    // TOP RIGHT ACTIONS
    // ========================================================

    byId("plan-route")?.addEventListener("click", () => {
        openPanel("routing");
    });

    function fileTimestamp() {

        const now = new Date();
        const pad = (value) => String(value).padStart(2, "0");

        return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}` +
            `-${pad(now.getHours())}${pad(now.getMinutes())}`;
    }

    // Saves the current map view as a PNG.
    // The canvas is read right after a fresh render, so no
    // preserveDrawingBuffer option is needed.
    function exportMapImage() {

        if (exportButton) {
            exportButton.disabled = true;
        }

        map.once("render", () => {

            try {

                const link = document.createElement("a");

                link.href = map.getCanvas().toDataURL("image/png");
                link.download = `openmap-${fileTimestamp()}.png`;

                document.body.appendChild(link);
                link.click();
                link.remove();

            } catch (error) {

                console.error("Map export failed:", error);
                alert("Unable to export the map image.");

            } finally {

                if (exportButton) {
                    exportButton.disabled = false;
                }

            }
        });

        map.triggerRepaint();
    }

    exportButton?.addEventListener("click", exportMapImage);

    // ========================================================
    // LEGEND
    // ========================================================

    function setLegendVisible(visible) {

        if (!legend) {
            return;
        }

        legend.hidden = !visible;

        if (legendButton) {
            legendButton.classList.toggle("active", visible);
            legendButton.setAttribute("aria-expanded", String(visible));
        }
    }

    legendButton?.addEventListener("click", () => {
        setLegendVisible(legend.hidden);
    });

    byId("legend-toggle")?.addEventListener("click", () => {
        setLegendVisible(false);
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && legend && !legend.hidden) {
            setLegendVisible(false);
        }
    });

    // ========================================================
    // FULLSCREEN
    // ========================================================

    if (fullscreenButton) {

        if (!document.fullscreenEnabled) {

            fullscreenButton.hidden = true;

        } else {

            fullscreenButton.addEventListener("click", async () => {

                try {

                    if (document.fullscreenElement) {
                        await document.exitFullscreen();
                    } else {
                        await document.documentElement.requestFullscreen();
                    }

                } catch (error) {
                    console.warn("Fullscreen is not available:", error);
                }
            });

            document.addEventListener("fullscreenchange", () => {

                const isOn = Boolean(document.fullscreenElement);

                fullscreenButton.classList.toggle("active", isOn);
                fullscreenButton.dataset.tip =
                    isOn ? "Exit fullscreen" : "Fullscreen";
            });
        }
    }

    // ========================================================
    // QUICK JUMP TO CITIES
    // ========================================================

    function clearJumpSelection() {
        jumpChips.forEach((chip) => chip.classList.remove("active"));
    }

    jumpChips.forEach((chip) => {

        chip.addEventListener("click", () => {

            const [lng, lat] = chip.dataset.jump.split(",").map(Number);

            if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
                return;
            }

            jumpChips.forEach((other) => {
                other.classList.toggle("active", other === chip);
            });

            map.flyTo({
                center: [lng, lat],
                zoom: 11,
                essential: true,
            });
        });

    });

    map.on("dragstart", clearJumpSelection);

    byId("reset-view")?.addEventListener("click", () => {
        clearJumpSelection();
        window.openMapView?.resetView();
    });

    // ========================================================
    // RESPONSIVE
    // ========================================================

    mobileQuery.addEventListener("change", (event) => {
        setDashboardVisible(!event.matches);
    });

    // ========================================================
    // INITIALIZATION
    // ========================================================

    window.openMapUI = {
        openPanel,
        closeFloatingPanels,
        setDashboardVisible,
    };

    if (dashboardPanel) {
        dashboardPanel.hidden = !dashboardVisible;
    }

    closeFloatingPanels({ keepMeasurement: true });

    // The places list is open by default on larger screens
    if (!mobileQuery.matches) {
        openPanel("map", { focus: false });
    }

    syncViewSwitch();
    updateCameraStats();

    if (isMapReady()) {
        updateInsights();
    } else {
        map.once("load", updateInsights);
    }

    console.log("OpenMap Dashboard initialized.");

});