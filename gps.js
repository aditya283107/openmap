/* =========================================
   OPENMAP GPS LOCATION CONTROL
========================================= */

class CurrentLocationControl {

    constructor() {
        this.marker = null;
        this.button = null;
        this.map = null;
    }

    onAdd(mapInstance) {

        this.map = mapInstance;

        this.container = document.createElement("div");

        this.container.className = "maplibregl-ctrl maplibregl-ctrl-group";

        this.button = document.createElement("button");

        this.button.type = "button";

        this.button.className = "gps-control";

        this.button.title = "Find my current location";

        this.button.setAttribute(
            "aria-label",
            "Find my current location"
        );

        this.button.innerHTML = `
            <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
            >
                <circle cx="12" cy="12" r="3"/>
                <path d="M12 2v3"/>
                <path d="M12 19v3"/>
                <path d="M2 12h3"/>
                <path d="M19 12h3"/>
            </svg>
        `;

        this.button.addEventListener(
            "click",
            () => this.locateUser()
        );

        this.container.appendChild(this.button);

        return this.container;
    }


    locateUser() {

        if (!navigator.geolocation) {

            alert("Geolocation is not supported by this browser.");

            return;
        }

        this.button.disabled = true;

        this.button.title = "Finding your location...";

        this.button.classList.add("gps-loading");

        navigator.geolocation.getCurrentPosition(

            (position) => {

                const latitude = position.coords.latitude;

                const longitude = position.coords.longitude;

                const accuracy = Math.round(
                    position.coords.accuracy
                );

                this.showLocation(
                    longitude,
                    latitude,
                    accuracy
                );

                this.resetButton();

            },

            (error) => {

                let message = "";

                switch (error.code) {

                    case error.PERMISSION_DENIED:
                        message =
                            "Location permission denied. Allow location access in your browser settings.";
                        break;

                    case error.POSITION_UNAVAILABLE:
                        message =
                            "Your current location is unavailable.";
                        break;

                    case error.TIMEOUT:
                        message =
                            "Location request timed out. Please try again.";
                        break;

                    default:
                        message =
                            "Unable to detect your location.";
                }

                alert(message);

                this.resetButton();

                console.error("GPS Error:", error);

            },

            {
                enableHighAccuracy: true,
                timeout: 15000,
                maximumAge: 5000
            }

        );

    }


    showLocation(longitude, latitude, accuracy) {

        this.map.flyTo({

            center: [longitude, latitude],

            zoom: 16,

            speed: 1.2,

            essential: true

        });

        if (this.marker) {

            this.marker.remove();

        }

        const markerElement = document.createElement("div");

        markerElement.className = "gps-location-marker";

        this.marker = new maplibregl.Marker({

            element: markerElement,

            anchor: "center"

        })

        .setLngLat([longitude, latitude])

        .setPopup(

            new maplibregl.Popup({
                offset: 18
            }).setHTML(`
                <div class="gps-popup">
                    <strong>Your Location</strong>
                    <p>Latitude: ${latitude.toFixed(6)}</p>
                    <p>Longitude: ${longitude.toFixed(6)}</p>
                    <p>Accuracy: ${accuracy} metres</p>
                </div>
            `)

        )

        .addTo(this.map);

        this.marker.togglePopup();

    }


    resetButton() {

        this.button.disabled = false;

        this.button.title = "Find my current location";

        this.button.classList.remove("gps-loading");

    }


    onRemove() {

        if (this.marker) {
            this.marker.remove();
        }

        this.container.remove();

        this.map = undefined;

    }

}


/* =========================================
   ADD GPS CONTROL TO MAP
========================================= */

map.addControl(
    new CurrentLocationControl(),
    "bottom-right"
);

console.log("OpenMap GPS control initialized.");