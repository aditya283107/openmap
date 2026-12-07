/* ============================================================
   OPENMAP MAP LAYER MANAGER
============================================================ */

document.addEventListener("DOMContentLoaded", () => {

    const map = window.openMap;

    const panel = document.getElementById("map-layers-panel");
    const layerList = document.getElementById("layers-list");

    const closeButton =
        document.getElementById("layers-panel-close");

    const showAllButton =
        document.getElementById("layers-show-all");

    const hideAllButton =
        document.getElementById("layers-hide-all");

    if (!map || !panel || !layerList) {
        console.error("Map layer manager initialization failed.");
        return;
    }

    // ========================================================
    // LAYER CONFIGURATION
    // ========================================================

    const layerGroups = [
        {
            title: "Base Features",
            layers: [
                { name: "Land", ids: ["land"] },
                { name: "Water Bodies", ids: ["water"] },
                { name: "Forests", ids: ["forest"] },
                { name: "Parks", ids: ["parks"] }
            ]
        },
        {
            title: "Transport",
            layers: [
                { name: "Major Roads", ids: ["major-roads"] },
                { name: "Minor Roads", ids: ["minor-roads"] },
                { name: "Railways", ids: ["railways"] }
            ]
        },
        {
            title: "Boundaries and Waterways",
            layers: [
                { name: "State Boundaries", ids: ["state-boundaries"] },
                { name: "Rivers", ids: ["rivers", "river-labels"] }
            ]
        },
        {
            title: "Buildings",
            layers: [
                { name: "Buildings", ids: ["buildings", "building-labels"] }
            ]
        },
        {
            title: "Administrative Labels",
            layers: [
                { name: "States", ids: ["state-labels"] },
                { name: "Level 5 Areas", ids: ["admin5-labels"] },
                { name: "Districts", ids: ["district-labels"] }
            ]
        },
        {
            title: "Place Labels",
            layers: [
                { name: "Cities", ids: ["city-labels"] },
                { name: "Towns", ids: ["town-labels"] },
                { name: "Villages", ids: ["village-labels"] },
                { name: "Road Names", ids: ["road-labels"] },
                { name: "Points of Interest", ids: ["poi-labels"] }
            ]
        }
    ];

    // Shared with other modules
    window.openMapLayerGroups = layerGroups;

    // ========================================================
    // LAYER HELPERS
    // ========================================================

    // True once the style has been parsed (tiles may still load)
    function isMapReady() {
        return Boolean(map.getLayer("background"));
    }

    function notifyLayersChanged() {
        document.dispatchEvent(
            new CustomEvent("openmap:layerschange")
        );
    }

    function getAvailableLayers(layerIds) {

        return layerIds.filter(id => map.getLayer(id));

    }

    function isLayerVisible(layerId) {

        return map.getLayoutProperty(
            layerId,
            "visibility"
        ) !== "none";

    }

    function setLayerVisibility(layerIds, visible) {

        getAvailableLayers(layerIds).forEach(id => {

            map.setLayoutProperty(
                id,
                "visibility",
                visible ? "visible" : "none"
            );

        });

    }

    function setGroupVisibility(group, visible) {

        group.layers.forEach(layer => {

            setLayerVisibility(layer.ids, visible);

        });

    }

    // ========================================================
    // RENDER LAYERS
    // ========================================================

    function renderLayerGroups() {

        layerList.innerHTML = "";

        if (!isMapReady()) {

            const message = document.createElement("p");

            message.className = "panel-empty";
            message.textContent = "Loading map layers…";

            layerList.appendChild(message);

            map.once("load", renderLayerGroups);

            return;
        }

        layerGroups.forEach(group => {

            const groupContainer =
                document.createElement("section");

            groupContainer.className = "layers-group";

            const heading =
                document.createElement("h4");

            heading.textContent = group.title;

            groupContainer.appendChild(heading);

            group.layers.forEach(layer => {

                const availableLayers =
                    getAvailableLayers(layer.ids);

                if (!availableLayers.length) return;

                const row =
                    document.createElement("label");

                row.className = "layer-option";

                const layerName =
                    document.createElement("span");

                layerName.textContent = layer.name;

                const checkbox =
                    document.createElement("input");

                checkbox.type = "checkbox";
                checkbox.setAttribute("role", "switch");

                checkbox.checked = availableLayers.every(
                    isLayerVisible
                );

                checkbox.addEventListener("change", () => {

                    setLayerVisibility(
                        layer.ids,
                        checkbox.checked
                    );

                    notifyLayersChanged();

                });

                row.append(layerName, checkbox);

                groupContainer.appendChild(row);

            });

            if (groupContainer.children.length > 1) {

                layerList.appendChild(groupContainer);

            }

        });

    }

    // ========================================================
    // OPEN PANEL
    // ========================================================

    window.openMapLayersPanel = function () {

        renderLayerGroups();

        panel.hidden = false;

    };

    // ========================================================
    // CLOSE PANEL
    // ========================================================

    if (closeButton) {

        closeButton.addEventListener("click", () => {

            panel.hidden = true;

        });

    }

    // ========================================================
    // SHOW ALL
    // ========================================================

    if (showAllButton) {

        showAllButton.addEventListener("click", () => {

            if (!isMapReady()) return;

            layerGroups.forEach(group => {

                setGroupVisibility(group, true);

            });

            renderLayerGroups();
            notifyLayersChanged();

        });

    }

    // ========================================================
    // HIDE ALL
    // ========================================================

    if (hideAllButton) {

        hideAllButton.addEventListener("click", () => {

            if (!isMapReady()) return;

            layerGroups.forEach(group => {

                setGroupVisibility(group, false);

            });

            renderLayerGroups();
            notifyLayersChanged();

        });

    }

    // ========================================================
    // INITIALIZATION
    // ========================================================

    console.log("OpenMap Layer Manager initialized.");

});