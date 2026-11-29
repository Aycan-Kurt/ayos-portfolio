
/* AyOS Animated Sky Background */

// A full day-night cycle takes 72 seconds.
const SKY_DURATION = 72000;

// Create a page background with JavaScript.
function createSky() {
    if (document.getElementById("ayosSky")) return;

    const sky = document.createElement("div");
    sky.id = "ayosSky";
    sky.setAttribute("aria-hidden", "true");

    Object.assign(sky.style, {
        position: "fixed",
        inset: "0",
        zIndex: "0",
        overflow: "hidden",
        pointerEvents: "none",
        background: "linear-gradient(#879bf0, #ffc3c7)"
    });

    // Keep the AyOS interface above the sky.
    const page = document.getElementById("top");

    if (page) {
        page.style.position = "relative";
        page.style.zIndex = "1";
    }

    document.body.insertBefore(sky, document.body.firstChild);

    // Keep the animation continuous when changing pages.
    let startTime = Date.now();

    try {
        const savedTime = Number(
            sessionStorage.getItem("ayosSkyStartTime")
        );

        if (savedTime > 0) {
            startTime = savedTime;
        } else {
            sessionStorage.setItem(
                "ayosSkyStartTime",
                String(startTime)
            );
        }
    } catch (error) {
        // The sky also works without sessionStorage.
    }

    const elapsed = (Date.now() - startTime) % SKY_DURATION;

    // Respect accessibility settings.
    const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    // Animate an element through one full day.
    function animateSky(element, frames) {
        if (reduceMotion) return;

        element.animate(frames, {
            duration: SKY_DURATION,
            iterations: Infinity,
            easing: "linear",
            delay: -elapsed,
            fill: "both"
        });
    }

    // Create a sky color layer.
    function createColorLayer(gradient, frames) {
        const layer = document.createElement("div");

        Object.assign(layer.style, {
            position: "absolute",
            inset: "0",
            background: gradient,
            opacity: "0"
        });

        sky.appendChild(layer);
        animateSky(layer, frames);

        return layer;
    }

    // Midday: bright blue sky.
    const noon = createColorLayer(
        "linear-gradient(#4b9ffc, #9ad9ff)",
        [
            { opacity: 0, offset: 0 },
            { opacity: 0, offset: 0.08 },
            { opacity: 1, offset: 0.20 },
            { opacity: 1, offset: 0.32 },
            { opacity: 0, offset: 0.45 },
            { opacity: 0, offset: 1 }
        ]
    );

    // Sunset: pink and orange sky.
    createColorLayer(
        "linear-gradient(#8275d1, #eb93b1, #ffb18e)",
        [
            { opacity: 0, offset: 0 },
            { opacity: 0, offset: 0.34 },
            { opacity: 1, offset: 0.46 },
            { opacity: 1, offset: 0.53 },
            { opacity: 0, offset: 0.65 },
            { opacity: 0, offset: 1 }
        ]
    );

    // Night: deep blue and purple sky.
    createColorLayer(
        "linear-gradient(#10214b, #283a79, #554787)",
        [
            { opacity: 0, offset: 0 },
            { opacity: 0, offset: 0.52 },
            { opacity: 1, offset: 0.64 },
            { opacity: 1, offset: 0.86 },
            { opacity: 0, offset: 0.98 },
            { opacity: 0, offset: 1 }
        ]
    );

    // Static daytime scene if animations are disabled.
    if (reduceMotion) {
        noon.style.opacity = "1";
    }

    // Create stars.
    const starField = document.createElement("div");

    Object.assign(starField.style, {
        position: "absolute",
        inset: "0",
        opacity: "0"
    });

    sky.appendChild(starField);

    for (let i = 0; i < 38; i++) {
        const star = document.createElement("span");

        star.textContent = i % 3 === 0 ? "✦" : "·";

        Object.assign(star.style, {
            position: "absolute",
            left: Math.random() * 100 + "%",
            top: Math.random() * 80 + "%",
            color: "#fff8dd",
            fontSize: 9 + Math.random() * 14 + "px",
            textShadow: "0 0 8px rgba(255,255,255,0.8)"
        });

        starField.appendChild(star);

        if (!reduceMotion) {
            star.animate(
                [
                    { opacity: 0.3 },
                    { opacity: 1 },
                    { opacity: 0.3 }
                ],
                {
                    duration: 1800 + Math.random() * 2500,
                    iterations: Infinity,
                    delay: -Math.random() * 3000
                }
            );
        }
    }

    animateSky(starField, [
        { opacity: 0, offset: 0 },
        { opacity: 0, offset: 0.52 },
        { opacity: 1, offset: 0.67 },
        { opacity: 1, offset: 0.88 },
        { opacity: 0, offset: 0.99 },
        { opacity: 0, offset: 1 }
    ]);

    // Create the sun.
    const sun = document.createElement("div");

    Object.assign(sun.style, {
        position: "absolute",
        left: "0",
        top: "0",
        width: "90px",
        height: "90px",
        borderRadius: "50%",
        background: "#ffe783",
        boxShadow: "0 0 38px 15px rgba(255,224,126,0.5)"
    });

    sky.appendChild(sun);

    if (reduceMotion) {
        sun.style.transform = "translate(70vw, 22vh)";
    } else {
        animateSky(sun, [
            {
                transform: "translate(94vw, 74vh)",
                opacity: 1,
                offset: 0
            },
            {
                transform: "translate(76vw, 48vh)",
                opacity: 1,
                offset: 0.13
            },
            {
                transform: "translate(49vw, 16vh)",
                opacity: 1,
                offset: 0.28
            },
            {
                transform: "translate(23vw, 43vh)",
                opacity: 1,
                offset: 0.42
            },
            {
                transform: "translate(-15vw, 78vh)",
                opacity: 1,
                offset: 0.52
            },
            {
                transform: "translate(-20vw, 85vh)",
                opacity: 0,
                offset: 0.56
            },
            {
                transform: "translate(110vw, 80vh)",
                opacity: 0,
                offset: 1
            }
        ]);
    }

    // Create a crescent moon using SVG.
    const moon = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "svg"
    );

    moon.setAttribute("viewBox", "0 0 100 100");

    Object.assign(moon.style, {
        position: "absolute",
        left: "0",
        top: "0",
        width: "90px",
        height: "90px",
        opacity: "0",
        filter: "drop-shadow(0 0 15px #fff1b8)"
    });

    const moonShape = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "path"
    );

    moonShape.setAttribute(
        "d",
        "M65 8 A42 42 0 1 0 88 79 A40 40 0 0 1 65 8 Z"
    );

    moonShape.setAttribute("fill", "#fff4bf");
    moon.appendChild(moonShape);
    sky.appendChild(moon);

    animateSky(moon, [
        {
            transform: "translate(110vw, 76vh)",
            opacity: 0,
            offset: 0
        },
        {
            transform: "translate(110vw, 76vh)",
            opacity: 0,
            offset: 0.55
        },
        {
            transform: "translate(95vw, 62vh)",
            opacity: 1,
            offset: 0.61
        },
        {
            transform: "translate(53vw, 18vh)",
            opacity: 1,
            offset: 0.77
        },
        {
            transform: "translate(19vw, 46vh)",
            opacity: 1,
            offset: 0.91
        },
        {
            transform: "translate(-12vw, 78vh)",
            opacity: 0,
            offset: 1
        }
    ]);

    // Create a rounded cartoon cloud.
    function createCloud(width, top, speed, delay) {
        const cloud = document.createElement("div");

        Object.assign(cloud.style, {
            position: "absolute",
            left: "0",
            top: top + "%",
            width: width + "px",
            height: width * 0.27 + "px",
            background: "rgba(255,255,255,0.65)",
            borderRadius: "100px",
            opacity: "0.8"
        });

        // Rounded upper cloud shapes.
        const circle1 = document.createElement("div");
        const circle2 = document.createElement("div");

        Object.assign(circle1.style, {
            position: "absolute",
            left: "17%",
            bottom: "15%",
            width: "43%",
            height: "145%",
            background: "inherit",
            borderRadius: "50%"
        });

        Object.assign(circle2.style, {
            position: "absolute",
            left: "46%",
            bottom: "12%",
            width: "35%",
            height: "115%",
            background: "inherit",
            borderRadius: "50%"
        });

        cloud.appendChild(circle1);
        cloud.appendChild(circle2);
        sky.appendChild(cloud);

        if (reduceMotion) {
            cloud.style.transform =
                "translateX(" + (12 + delay) + "vw)";
            return;
        }

        // Clouds continuously move from right to left.
        cloud.animate(
            [
                { transform: "translateX(110vw)" },
                { transform: "translateX(-" + (width + 30) + "px)" }
            ],
            {
                duration: speed,
                iterations: Infinity,
                easing: "linear",
                delay: -((elapsed + delay * 1000) % speed)
            }
        );
    }

    // Different cloud sizes and speeds for depth.
    createCloud(145, 14, 35000, 4);
    createCloud(110, 25, 29000, 17);
    createCloud(175, 39, 43000, 29);
    createCloud(100, 53, 31000, 8);
    createCloud(155, 68, 39000, 22);
    createCloud(120, 81, 33000, 12);
    createCloud(90, 8, 45000, 35);
    createCloud(135, 58, 36000, 27);
}

// Start the sky when the page is ready.
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", createSky);
} else {
    createSky();
}
