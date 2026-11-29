/* AyOS Camera + Gallery.
   Camera uses the visitor's real webcam (navigator.mediaDevices.getUserMedia). Photos never leave
   the device: they are stored in this browser's IndexedDB and shown in the Gallery app. */
(function () {
    "use strict";

    /* ---------- Photo store (IndexedDB, with an in-memory fallback) ---------- */
    const DB_NAME = "ayosGallery", STORE = "photos";
    let dbPromise = null;
    const memory = new Map();
    const urlCache = new Map();
    function openDb() {
        if (dbPromise) return dbPromise;
        dbPromise = new Promise(function (resolve) {
            try {
                const request = indexedDB.open(DB_NAME, 1);
                request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => resolve(null);
            } catch (_) { resolve(null); }
        });
        return dbPromise;
    }
    function tx(mode, work) {
        return openDb().then(function (db) {
            if (!db) return work(null);
            return new Promise(function (resolve, reject) {
                const transaction = db.transaction(STORE, mode), store = transaction.objectStore(STORE);
                let result;
                Promise.resolve(work(store)).then(value => { result = value; });
                transaction.oncomplete = () => resolve(result);
                transaction.onerror = () => reject(transaction.error);
            });
        });
    }
    const req = request => new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const store = {
        all() {
            return tx("readonly", s => s ? req(s.getAll()) : Array.from(memory.values())).then(list => (list || []).sort((a, b) => b.createdAt - a.createdAt));
        },
        get(id) { return tx("readonly", s => s ? req(s.get(id)) : memory.get(id)); },
        put(photo) { return tx("readwrite", s => s ? req(s.put(photo)) : memory.set(photo.id, photo)); },
        remove(id) {
            if (urlCache.has(id)) { URL.revokeObjectURL(urlCache.get(id)); urlCache.delete(id); }
            return tx("readwrite", s => s ? req(s.delete(id)) : memory.delete(id));
        }
    };
    function photoUrl(photo) {
        if (!urlCache.has(photo.id)) urlCache.set(photo.id, URL.createObjectURL(photo.blob));
        return urlCache.get(photo.id);
    }
    function notifyGallery() { window.dispatchEvent(new Event("ayos:gallery-changed")); }
    function announce(message) { if (window.AyOS) window.AyOS.announce(message); }
    function newId() { return "photo-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7); }
    function photoName(date) {
        const pad = n => String(n).padStart(2, "0");
        return "AyOS_" + date.getFullYear() + pad(date.getMonth() + 1) + pad(date.getDate()) + "_" + pad(date.getHours()) + pad(date.getMinutes()) + pad(date.getSeconds()) + ".jpg";
    }

    // Photos in the Recycle Bin are only flagged, so restoring puts them straight back.
    if (window.AyOSTrash) {
        window.AyOSTrash.register("photo", {
            restore(item) {
                store.get(item.data.id).then(photo => { if (photo) { photo.trashed = false; return store.put(photo); } }).then(notifyGallery);
            },
            purge(item) { store.remove(item.data.id).then(notifyGallery); },
            thumbnail(item) { return store.get(item.data.id).then(photo => photo ? photoUrl(photo) : null).catch(() => null); }
        });
    }
    function trashPhoto(photo) {
        photo.trashed = true;
        return store.put(photo).then(function () {
            if (window.AyOSTrash) window.AyOSTrash.add({ type: "photo", name: photo.name, icon: "🖼️", origin: "Gallery", data: { id: photo.id } });
            notifyGallery();
            announce("Photo moved to the Recycle Bin.");
        });
    }

    /* ---------- Camera ---------- */
    const FILTERS = [
        ["none", "Normal", "none"],
        ["mono", "B&W", "grayscale(1) contrast(1.1)"],
        ["sepia", "Sepia", "sepia(.85) contrast(1.05)"],
        ["warm", "Warm", "saturate(1.25) sepia(.25) hue-rotate(-8deg) brightness(1.04)"],
        ["cool", "Cool", "saturate(1.1) hue-rotate(12deg) brightness(1.03) contrast(1.02)"],
        ["vivid", "Vivid", "saturate(1.7) contrast(1.12)"],
        ["dream", "Dreamy", "brightness(1.1) saturate(1.2) contrast(.9) hue-rotate(-18deg)"]
    ];
    let cam = null;
    function buildCamera(element) {
        const root = element.querySelector(".cam-app");
        if (!root || cam) return;
        cam = {
            root, element,
            video: root.querySelector(".cam-video"),
            placeholder: root.querySelector(".cam-placeholder"),
            message: root.querySelector(".cam-message"),
            start: root.querySelector(".cam-start"),
            shutter: root.querySelector(".cam-shutter"),
            flash: root.querySelector(".cam-flash"),
            countdown: root.querySelector(".cam-countdown"),
            timerButton: root.querySelector('[data-cam="timer"]'),
            mirrorButton: root.querySelector('[data-cam="mirror"]'),
            gridButton: root.querySelector('[data-cam="grid"]'),
            switchButton: root.querySelector('[data-cam="switch"]'),
            thumb: root.querySelector(".cam-last"),
            filters: root.querySelector(".cam-filters"),
            stream: null, facing: "user", filter: "none", timer: 0, mirror: true, busy: false, wanted: false
        };
        FILTERS.forEach(function ([id, label, css]) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "cam-filter";
            button.dataset.filter = id;
            button.setAttribute("aria-pressed", String(id === "none"));
            const swatch = document.createElement("span");
            swatch.className = "cam-filter-swatch";
            swatch.style.filter = css;
            button.append(swatch, document.createTextNode(label));
            button.addEventListener("click", function () {
                cam.filter = id;
                cam.video.style.filter = css;
                cam.filters.querySelectorAll(".cam-filter").forEach(b => b.setAttribute("aria-pressed", String(b === button)));
            });
            cam.filters.appendChild(button);
        });
        cam.start.addEventListener("click", startCamera);
        cam.shutter.addEventListener("click", takePhoto);
        cam.timerButton.addEventListener("click", function () {
            cam.timer = cam.timer === 0 ? 3 : cam.timer === 3 ? 10 : 0;
            cam.timerButton.querySelector("span:last-child").textContent = cam.timer ? cam.timer + "s" : "Off";
            cam.timerButton.setAttribute("aria-pressed", String(cam.timer > 0));
        });
        cam.mirrorButton.addEventListener("click", function () {
            cam.mirror = !cam.mirror;
            cam.root.classList.toggle("is-mirrored", cam.mirror);
            cam.mirrorButton.setAttribute("aria-pressed", String(cam.mirror));
        });
        cam.gridButton.addEventListener("click", function () {
            const on = !cam.root.classList.contains("show-grid");
            cam.root.classList.toggle("show-grid", on);
            cam.gridButton.setAttribute("aria-pressed", String(on));
        });
        cam.switchButton.addEventListener("click", function () {
            cam.facing = cam.facing === "user" ? "environment" : "user";
            cam.mirror = cam.facing === "user";
            cam.root.classList.toggle("is-mirrored", cam.mirror);
            cam.mirrorButton.setAttribute("aria-pressed", String(cam.mirror));
            startCamera();
        });
        cam.thumb.addEventListener("click", function () { if (window.AyOS) window.AyOS.openWindow("gallery"); });
        root.addEventListener("keydown", function (event) {
            if ((event.key === " " || event.key === "Enter") && event.target === root) { event.preventDefault(); takePhoto(); }
        });
        cam.root.classList.add("is-mirrored");
        refreshThumb();
    }
    function setMessage(title, text, showButton) {
        cam.placeholder.hidden = false;
        cam.message.querySelector("strong").textContent = title;
        cam.message.querySelector("p").textContent = text;
        cam.start.hidden = !showButton;
    }
    async function startCamera() {
        if (!cam) return;
        cam.wanted = true;
        stopStream();
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            setMessage("Camera isn't available here", window.isSecureContext === false
                ? "Browsers only allow the camera on https:// or localhost pages. Open AyOS from a secure address to take photos."
                : "This browser doesn't support camera access. Try a recent Chrome, Edge, Firefox or Safari.", false);
            return;
        }
        setMessage("Waking up the camera…", "Your browser will ask for permission. Photos stay on this device.", false);
        cam.root.classList.add("is-starting");
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: cam.facing, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
            // The window may have been closed while the permission prompt was open.
            if (!cam.wanted) { stream.getTracks().forEach(track => track.stop()); return; }
            cam.stream = stream;
            cam.video.srcObject = stream;
            await cam.video.play().catch(() => {});
            cam.placeholder.hidden = true;
            cam.root.classList.add("is-live");
            cam.shutter.disabled = false;
            const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
            cam.switchButton.hidden = devices.filter(device => device.kind === "videoinput").length < 2;
        } catch (error) {
            const name = error && error.name;
            if (name === "NotAllowedError" || name === "SecurityError") setMessage("Camera permission was blocked", "Allow camera access from the icon in your browser's address bar, then try again.", true);
            else if (name === "NotFoundError" || name === "OverconstrainedError") setMessage("No camera found", "Connect a webcam (or close other apps using it) and try again.", true);
            else if (name === "NotReadableError") setMessage("The camera is busy", "Another app is using your camera. Close it and try again.", true);
            else setMessage("Couldn't start the camera", "Something went wrong while opening the camera. Please try again.", true);
        } finally {
            cam.root.classList.remove("is-starting");
        }
    }
    function stopStream() {
        if (!cam) return;
        if (cam.stream) cam.stream.getTracks().forEach(track => track.stop());
        cam.stream = null;
        cam.video.srcObject = null;
        cam.root.classList.remove("is-live");
        cam.shutter.disabled = true;
    }
    function stopCamera() {
        if (!cam) return;
        cam.wanted = false;
        stopStream();
        setMessage("Camera is off", "Turn it on to take a photo. Everything stays on this device.", true);
    }
    async function takePhoto() {
        if (!cam || !cam.stream || cam.busy) return;
        cam.busy = true;
        cam.shutter.disabled = true;
        try {
            for (let seconds = cam.timer; seconds > 0; seconds--) {
                cam.countdown.hidden = false;
                cam.countdown.textContent = String(seconds);
                cam.countdown.classList.remove("tick"); void cam.countdown.offsetWidth; cam.countdown.classList.add("tick");
                await new Promise(resolve => setTimeout(resolve, 1000));
                if (!cam.stream) return;
            }
            cam.countdown.hidden = true;
            const video = cam.video, width = video.videoWidth, height = video.videoHeight;
            if (!width || !height) return;
            const canvas = document.createElement("canvas");
            canvas.width = width;
            canvas.height = height;
            const context = canvas.getContext("2d");
            context.filter = FILTERS.find(f => f[0] === cam.filter)[2];
            if (cam.mirror) { context.translate(width, 0); context.scale(-1, 1); }
            context.drawImage(video, 0, 0, width, height);
            cam.flash.classList.remove("is-flashing"); void cam.flash.offsetWidth; cam.flash.classList.add("is-flashing");
            const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.9));
            if (!blob) throw new Error("No image");
            const date = new Date();
            await store.put({ id: newId(), blob, name: photoName(date), createdAt: date.getTime(), width, height, source: "Camera", filter: cam.filter, trashed: false });
            notifyGallery();
            announce("Photo saved to your Gallery.");
        } catch (_) {
            announce("Couldn't save that photo. Please try again.");
        } finally {
            cam.countdown.hidden = true;
            cam.busy = false;
            if (cam.stream) cam.shutter.disabled = false;
        }
    }
    function refreshThumb() {
        if (!cam) return;
        store.all().then(function (photos) {
            const latest = photos.find(photo => !photo.trashed);
            cam.thumb.style.backgroundImage = latest ? "url(" + photoUrl(latest) + ")" : "";
            cam.thumb.classList.toggle("has-photo", !!latest);
            cam.thumb.setAttribute("aria-label", latest ? "Open Gallery (latest photo " + latest.name + ")" : "Open Gallery");
        }).catch(() => {});
    }

    /* ---------- Gallery ---------- */
    let gal = null;
    function buildGallery(element) {
        const root = element.querySelector(".gal-app");
        if (!root || gal) return;
        gal = {
            root,
            grid: root.querySelector(".gal-grid"),
            empty: root.querySelector(".gal-empty"),
            count: root.querySelector(".gal-count"),
            input: root.querySelector(".gal-input"),
            viewer: root.querySelector(".gal-viewer"),
            image: root.querySelector(".gal-viewer-image"),
            caption: root.querySelector(".gal-viewer-caption"),
            photos: [], index: -1
        };
        root.querySelector('[data-gal="import"]').addEventListener("click", () => gal.input.click());
        root.querySelectorAll('[data-gal="camera"]').forEach(button => button.addEventListener("click", () => window.AyOS && window.AyOS.openWindow("camera")));
        gal.input.addEventListener("change", async function () {
            const files = Array.from(gal.input.files || []).filter(file => file.type.startsWith("image/"));
            let index = 0;
            for (const file of files) {
                await store.put({ id: newId(), blob: file, name: file.name, createdAt: Date.now() + index++, source: "Imported", trashed: false });
            }
            gal.input.value = "";
            if (files.length) { notifyGallery(); announce(files.length === 1 ? "1 photo added to your Gallery." : files.length + " photos added to your Gallery."); }
        });
        // Dropping image files from the computer onto the gallery imports them too.
        root.addEventListener("dragover", event => { if (event.dataTransfer && Array.from(event.dataTransfer.types).includes("Files")) { event.preventDefault(); root.classList.add("is-dropping"); } });
        root.addEventListener("dragleave", event => { if (!root.contains(event.relatedTarget)) root.classList.remove("is-dropping"); });
        root.addEventListener("drop", function (event) {
            event.preventDefault();
            root.classList.remove("is-dropping");
            const transfer = new DataTransfer();
            Array.from(event.dataTransfer.files || []).forEach(file => transfer.items.add(file));
            gal.input.files = transfer.files;
            gal.input.dispatchEvent(new Event("change"));
        });
        gal.grid.addEventListener("click", function (event) {
            const tile = event.target.closest(".gal-tile");
            if (!tile) return;
            const trash = event.target.closest(".gal-tile-trash");
            const photo = gal.photos.find(p => p.id === tile.dataset.id);
            if (!photo) return;
            if (trash) trashPhoto(photo); else openViewer(gal.photos.indexOf(photo));
        });
        gal.grid.addEventListener("keydown", function (event) {
            const tile = event.target.closest(".gal-tile");
            if (tile && event.key === "Delete") { const photo = gal.photos.find(p => p.id === tile.dataset.id); if (photo) trashPhoto(photo); }
        });
        root.querySelector('[data-viewer="close"]').addEventListener("click", closeViewer);
        root.querySelector('[data-viewer="prev"]').addEventListener("click", () => step(-1));
        root.querySelector('[data-viewer="next"]').addEventListener("click", () => step(1));
        root.querySelector('[data-viewer="delete"]').addEventListener("click", function () {
            const photo = gal.photos[gal.index];
            if (photo) trashPhoto(photo).then(() => { if (!gal.photos.length) closeViewer(); });
        });
        root.querySelector('[data-viewer="download"]').addEventListener("click", function () {
            const photo = gal.photos[gal.index];
            if (!photo) return;
            const link = document.createElement("a");
            link.href = photoUrl(photo);
            link.download = photo.name;
            document.body.appendChild(link);
            link.click();
            link.remove();
        });
        gal.viewer.addEventListener("keydown", function (event) {
            if (event.key === "ArrowLeft") step(-1);
            else if (event.key === "ArrowRight") step(1);
            else if (event.key === "Escape") { event.stopPropagation(); closeViewer(); }
            else if (event.key === "Delete") root.querySelector('[data-viewer="delete"]').click();
        });
        let touchX = null;
        gal.viewer.addEventListener("touchstart", event => { touchX = event.touches[0].clientX; }, { passive: true });
        gal.viewer.addEventListener("touchend", event => { if (touchX === null) return; const dx = event.changedTouches[0].clientX - touchX; if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1); touchX = null; });
        renderGallery();
    }
    function renderGallery() {
        refreshThumb();
        if (!gal) return;
        store.all().then(function (all) {
            gal.photos = all.filter(photo => !photo.trashed);
            gal.grid.replaceChildren();
            let lastDay = "";
            gal.photos.forEach(function (photo) {
                const day = new Date(photo.createdAt).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
                if (day !== lastDay) {
                    lastDay = day;
                    const heading = document.createElement("h3");
                    heading.className = "gal-day";
                    heading.textContent = day;
                    gal.grid.appendChild(heading);
                }
                const tile = document.createElement("div");
                tile.className = "gal-tile";
                tile.dataset.id = photo.id;
                tile.tabIndex = 0;
                tile.setAttribute("role", "button");
                tile.setAttribute("aria-label", "Open " + photo.name);
                tile.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openViewer(gal.photos.indexOf(photo)); } });
                const img = document.createElement("img");
                img.src = photoUrl(photo);
                img.alt = "";
                img.loading = "lazy";
                const trash = document.createElement("button");
                trash.type = "button";
                trash.className = "gal-tile-trash";
                trash.title = "Move to Recycle Bin";
                trash.setAttribute("aria-label", "Move " + photo.name + " to the Recycle Bin");
                trash.textContent = "🗑";
                tile.append(img, trash);
                gal.grid.appendChild(tile);
            });
            gal.count.textContent = gal.photos.length === 1 ? "1 photo" : gal.photos.length + " photos";
            gal.empty.hidden = gal.photos.length > 0;
            gal.grid.hidden = gal.photos.length === 0;
            if (!gal.viewer.hidden) {
                if (!gal.photos.length) closeViewer();
                else showPhoto(Math.min(gal.index, gal.photos.length - 1));
            }
        }).catch(() => {});
    }
    function showPhoto(index) {
        gal.index = index;
        const photo = gal.photos[index];
        if (!photo) return;
        gal.image.src = photoUrl(photo);
        gal.image.alt = photo.name;
        const date = new Date(photo.createdAt);
        gal.caption.textContent = photo.name + " · " + date.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + " · " + (photo.source || "Photo") + " · " + (index + 1) + "/" + gal.photos.length;
    }
    function openViewer(index) {
        gal.viewer.hidden = false;
        showPhoto(index);
        gal.viewer.focus();
    }
    function closeViewer() { gal.viewer.hidden = true; }
    function step(direction) {
        if (!gal.photos.length) return;
        showPhoto((gal.index + direction + gal.photos.length) % gal.photos.length);
    }

    window.addEventListener("ayos:gallery-changed", renderGallery);
    window.addEventListener("ayos:window-created", function (event) {
        if (event.detail.id === "camera") buildCamera(event.detail.element);
        if (event.detail.id === "gallery") buildGallery(event.detail.element);
    });
    // The camera light turns on only while the Camera window is visible.
    window.addEventListener("ayos:window-opened", function (event) { if (event.detail.id === "camera" && cam && !cam.stream) startCamera(); });
    window.addEventListener("ayos:window-hidden", function (event) { if (event.detail.id === "camera") stopCamera(); });
    document.addEventListener("visibilitychange", function () {
        if (!cam) return;
        const state = window.AyOS && window.AyOS.states.get("camera");
        if (document.hidden) { if (cam.stream) { stopStream(); cam.resume = true; } }
        else if (cam.resume && state && state.status === "open") { cam.resume = false; startCamera(); }
    });
    window.AyOSGallery = { store, trashPhoto };
})();
