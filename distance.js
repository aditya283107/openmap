/* =========================================
   OPENMAP DISTANCE MEASUREMENT
   MapLibre GL JS + Turf.js
========================================= */

const OPENMAP_MEASURE_COLOR = "#e5892c";
const OPENMAP_MEASURE_LABEL = "#1d2025";


class DistanceMeasurementControl {

    constructor() {
        this.map = null;
        this.active = false;
        this.coordinates = [];
        this.panel = null;
        this.button = null;
    }


    onAdd(mapInstance) {

        this.map = mapInstance;

        this.container = document.createElement("div");

        this.container.className =
            "maplibregl-ctrl maplibregl-ctrl-group";

        this.button = document.createElement("button");

        this.button.type = "button";

        this.button.className = "distance-control";

        this.button.title = "Measure distance";

        this.button.setAttribute(
            "aria-label",
            "Measure distance"
        );

        this.button.setAttribute("aria-pressed", "false");

        this.button.innerHTML = `
            <svg width="18" height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round">
                <path d="m21.3 8.7-6-6a2.4 2.4 0 0 0-3.4 0l-8.2 8.2a2.4 2.4 0 0 0 0 3.4l6 6a2.4 2.4 0 0 0 3.4 0l8.2-8.2a2.4 2.4 0 0 0 0-3.4Z"/>
                <path d="m7.5 10.5 2 2"/>
                <path d="m10.5 7.5 2 2"/>
                <path d="m13.5 4.5 2 2"/>
                <path d="m4.5 13.5 2 2"/>
            </svg>
        `;

        this.button.addEventListener("click", () => {
            this.toggleMeasurement();
        });

        this.container.appendChild(this.button);

        this.createPanel();

        return this.container;
    }


    onRemove() {

        this.stopMeasurement();

        this.panel.remove();

        this.container.remove();

        this.map = null;
    }


    createPanel() {

        this.panel = document.createElement("section");

        this.panel.className = "distance-panel glass side-panel";

        this.panel.setAttribute("aria-label", "Measure distance");

        this.panel.hidden = true;

        this.panel.innerHTML = `
            <div class="panel-head">
                <div>
                    <h3>Measure Distance</h3>
                    <small>Straight-line distance between points</small>
                </div>
                <button class="panel-close distance-close" type="button"
                    aria-label="Close measurement">
                    <svg class="icon" aria-hidden="true"><use href="#i-x"></use></svg>
                </button>
            </div>

            <p class="distance-instruction">
                Click on the map to select measurement points.
            </p>

            <div class="distance-total">
                <span>Total Distance</span>
                <strong class="distance-value">0 m</strong>
            </div>

            <div class="distance-segments"></div>

            <div class="distance-actions">
                <button class="distance-undo" type="button">
                    Undo
                </button>

                <button class="distance-clear" type="button">
                    Clear
                </button>

                <button class="distance-finish" type="button">
                    Finish
                </button>
            </div>
        `;

        document.body.appendChild(this.panel);

        this.panel.querySelector(".distance-close")
            .addEventListener("click", () => {
                this.stopMeasurement();
            });

        this.panel.querySelector(".distance-undo")
            .addEventListener("click", () => {
                this.undoPoint();
            });

        this.panel.querySelector(".distance-clear")
            .addEventListener("click", () => {
                this.clearMeasurement();
            });

        this.panel.querySelector(".distance-finish")
            .addEventListener("click", () => {
                this.stopMeasurement();
            });
    }


    toggleMeasurement() {

        if (this.active) {
            this.stopMeasurement();
        } else {
            this.startMeasurement();
        }

    }


    notify() {

        // Lets the toolbar and other panels react
        document.dispatchEvent(
            new CustomEvent("openmap:measurement", {
                detail: { active: this.active }
            })
        );

    }


    startMeasurement() {

        if (this.active) {
            return;
        }

        this.active = true;

        this.button.classList.add("distance-active");

        this.button.setAttribute("aria-pressed", "true");

        this.button.title = "Stop measuring";

        this.panel.hidden = false;

        this.map.getCanvas().style.cursor = "crosshair";

        this.map.on("click", this.handleMapClick);

        this.updateMap();

        this.updatePanel();

        this.notify();

    }


    stopMeasurement() {

        const wasActive = this.active;

        this.active = false;

        if (this.map) {

            this.map.off("click", this.handleMapClick);

            this.map.getCanvas().style.cursor = "";

        }

        if (this.button) {

            this.button.classList.remove("distance-active");

            this.button.setAttribute("aria-pressed", "false");

            this.button.title = "Measure distance";

        }

        if (this.panel) {
            this.panel.hidden = true;
        }

        if (wasActive) {
            this.notify();
        }

    }


    handleMapClick = (event) => {

        const longitude = event.lngLat.lng;

        const latitude = event.lngLat.lat;

        this.coordinates.push([
            longitude,
            latitude
        ]);

        this.updateMap();

        this.updatePanel();

    };


    getLineFeature() {

        return {
            type: "Feature",
            properties: {},
            geometry: {
                type: "LineString",
                coordinates: this.coordinates
            }
        };

    }


    getPointsFeature() {

        return {
            type: "FeatureCollection",
            features: this.coordinates.map((coordinate, index) => ({
                type: "Feature",
                properties: {
                    number: index + 1
                },
                geometry: {
                    type: "Point",
                    coordinates: coordinate
                }
            }))
        };

    }


    getSegmentLabels() {

        const features = [];

        for (let index = 1; index < this.coordinates.length; index++) {

            const previous = this.coordinates[index - 1];

            const current = this.coordinates[index];

            const startPoint = turf.point(previous);

            const endPoint = turf.point(current);

            const segmentDistance = turf.distance(
                startPoint,
                endPoint,
                { units: "kilometers" }
            );

            const midpoint = turf.midpoint(
                startPoint,
                endPoint
            );

            features.push({
                type: "Feature",
                properties: {
                    label: this.formatDistance(segmentDistance)
                },
                geometry: midpoint.geometry
            });

        }

        return {
            type: "FeatureCollection",
            features: features
        };

    }


    updateMap() {

        // Sources exist once the style has loaded; no need to
        // wait for every tile (isStyleLoaded() is false while
        // tiles are still loading, which used to drop points).
        if (!this.map) {
            return;
        }

        const lineSource = this.map.getSource(
            "distance-line-source"
        );

        const pointSource = this.map.getSource(
            "distance-point-source"
        );

        const labelSource = this.map.getSource(
            "distance-label-source"
        );

        if (!lineSource || !pointSource || !labelSource) {
            return;
        }

        const lineData = this.coordinates.length >= 2
            ? this.getLineFeature()
            : {
                type: "FeatureCollection",
                features: []
            };

        lineSource.setData(lineData);

        pointSource.setData(this.getPointsFeature());

        labelSource.setData(this.getSegmentLabels());

    }


    updatePanel() {

        const totalElement =
            this.panel.querySelector(".distance-value");

        const instructionElement =
            this.panel.querySelector(".distance-instruction");

        const segmentsElement =
            this.panel.querySelector(".distance-segments");

        let totalDistance = 0;

        segmentsElement.replaceChildren();

        if (this.coordinates.length < 2) {

            totalElement.textContent = "0 m";

            instructionElement.textContent =
                this.coordinates.length === 0
                    ? "Click on the map to select measurement points."
                    : "Select at least two points on the map.";

            return;
        }

        for (let index = 1; index < this.coordinates.length; index++) {

            const distance = turf.distance(
                turf.point(this.coordinates[index - 1]),
                turf.point(this.coordinates[index]),
                { units: "kilometers" }
            );

            totalDistance += distance;

            const segment = document.createElement("div");

            segment.className = "distance-segment";

            const name = document.createElement("span");

            name.textContent = `Segment ${index}`;

            const value = document.createElement("strong");

            value.textContent = this.formatDistance(distance);

            segment.append(name, value);

            segmentsElement.appendChild(segment);

        }

        totalElement.textContent =
            this.formatDistance(totalDistance);

        instructionElement.textContent =
            `${this.coordinates.length} measurement points selected.`;

    }


    formatDistance(kilometers) {

        if (kilometers < 1) {

            return `${(kilometers * 1000).toFixed(1)} m`;

        }

        return `${kilometers.toFixed(3)} km`;

    }


    undoPoint() {

        if (this.coordinates.length === 0) {
            return;
        }

        this.coordinates.pop();

        this.updateMap();

        this.updatePanel();

    }


    clearMeasurement() {

        this.coordinates = [];

        this.updateMap();

        this.updatePanel();

    }

}


/* =========================================
   INITIALIZE DISTANCE MEASUREMENT
========================================= */

function initializeDistanceMeasurement() {

    if (!window.turf) {

        console.error("Turf.js library is not loaded.");

        return;
    }

    const labelFont =
        typeof OPENMAP_FONT !== "undefined"
            ? OPENMAP_FONT
            : ["Noto Sans Regular"];

    const sourceDefinitions = [
        "distance-line-source",
        "distance-point-source",
        "distance-label-source"
    ];

    sourceDefinitions.forEach(sourceId => {

        if (!map.getSource(sourceId)) {

            map.addSource(sourceId, {
                type: "geojson",
                data: {
                    type: "FeatureCollection",
                    features: []
                }
            });

        }

    });


    /* MEASUREMENT LINE */

    if (!map.getLayer("distance-line-layer")) {

        map.addLayer({

            id: "distance-line-layer",

            type: "line",

            source: "distance-line-source",

            layout: {
                "line-cap": "round",
                "line-join": "round"
            },

            paint: {
                "line-color": OPENMAP_MEASURE_COLOR,
                "line-width": 3,
                "line-dasharray": [2, 1.4]
            }

        });

    }


    /* MEASUREMENT POINTS */

    if (!map.getLayer("distance-point-layer")) {

        map.addLayer({

            id: "distance-point-layer",

            type: "circle",

            source: "distance-point-source",

            paint: {
                "circle-radius": 6,
                "circle-color": "#ffffff",
                "circle-stroke-width": 3,
                "circle-stroke-color": OPENMAP_MEASURE_COLOR
            }

        });

    }


    /* SEGMENT DISTANCE LABELS */

    if (!map.getLayer("distance-label-layer")) {

        map.addLayer({

            id: "distance-label-layer",

            type: "symbol",

            source: "distance-label-source",

            layout: {
                "text-field": ["get", "label"],
                "text-font": labelFont,
                "text-size": 12,
                "text-offset": [0, -1.1],
                "text-allow-overlap": true
            },

            paint: {
                "text-color": OPENMAP_MEASURE_LABEL,
                "text-halo-color": "#ffffff",
                "text-halo-width": 2
            }

        });

    }


    /* ADD MAP CONTROL */

    const distanceMeasurementControl =
        new DistanceMeasurementControl();

    map.addControl(
        distanceMeasurementControl,
        "bottom-right"
    );

    window.toggleMeasurement = function () {
        distanceMeasurementControl.toggleMeasurement();
    };

    window.stopMeasurement = function () {
        distanceMeasurementControl.stopMeasurement();
    };

    window.isMeasuring = function () {
        return distanceMeasurementControl.active;
    };

    console.log("OpenMap distance measurement initialized.");

}


/* WAIT FOR MAP STYLE
   (the style's layers exist even while tiles load) */

if (map.getLayer("background")) {

    initializeDistanceMeasurement();

} else {

    map.once("load", initializeDistanceMeasurement);

}