"use strict";

const Profile = (() => {
    const key = "gambitlab.profile";
    const validPicture = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
    const get = id => document.getElementById(id);
    let player = null;

    try {
        const saved = JSON.parse(localStorage.getItem(key));
        if (typeof saved?.username === "string") {
            player = {
                username: saved.username.trim().slice(0, 24),
                picture: typeof saved.picture === "string" && validPicture.test(saved.picture) ? saved.picture : ""
            };
        }
    } catch {
        // The game also works without a saved profile.
    }

    function avatar(container, picture = player?.picture, name = player?.username) {
        if (picture) {
            const image = document.createElement("img");
            image.src = picture;
            image.alt = "";
            container.replaceChildren(image);
        } else {
            container.textContent = Array.from(name?.trim() || "G")[0].toUpperCase();
        }
    }

    async function preparePicture(file) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024) {
            throw new Error("Choose a JPG, PNG or WebP image under 10 MB.");
        }

        const image = await createImageBitmap(file);
        try {
            const canvas = document.createElement("canvas");
            canvas.width = canvas.height = 192;
            const context = canvas.getContext("2d");
            const size = Math.min(image.width, image.height);
            context.fillStyle = "#151e2c";
            context.fillRect(0, 0, 192, 192);
            context.drawImage(image, (image.width - size) / 2, (image.height - size) / 2, size, size, 0, 0, 192, 192);
            return canvas.toDataURL("image/jpeg", .85);
        } finally {
            image.close();
        }
    }

    function init(onChange) {
        const dialog = get("profileDialog");
        const form = get("profileForm");
        const username = get("profileUsername");
        const upload = get("profilePicture");
        const remove = get("removeProfilePicture");
        const save = get("saveProfile");
        const status = get("profileStatus");
        let draft = "";
        let pictureJob = 0;

        function refresh() {
            avatar(get("navAvatar"));
            get("navProfileName").textContent = player?.username || "Profile";
        }

        function preview() {
            avatar(get("profilePreview"), draft, username.value);
            remove.classList.toggle("hidden", !draft);
        }

        function open() {
            pictureJob++;
            username.value = player?.username || "";
            username.setCustomValidity("");
            upload.value = "";
            draft = player?.picture || "";
            save.disabled = false;
            status.textContent = "";
            get("skipProfile").textContent = player?.username ? "Cancel" : "Play as guest";
            preview();
            dialog.showModal();
        }

        function commit(next) {
            try {
                localStorage.setItem(key, JSON.stringify(next));
            } catch {
                // Keep the profile for this session if storage is unavailable.
            }
            player = next;
            dialog.close();
            refresh();
            onChange();
        }

        username.addEventListener("input", () => {
            username.setCustomValidity("");
            preview();
        });
        upload.addEventListener("change", async () => {
            const file = upload.files[0];
            if (!file) return;

            const job = ++pictureJob;
            status.textContent = "Preparing picture…";
            save.disabled = true;
            try {
                const picture = await preparePicture(file);
                if (job !== pictureJob) return;
                draft = picture;
                status.textContent = "";
                preview();
            } catch (error) {
                if (job === pictureJob) {
                    status.textContent = error.message.startsWith("Choose") ? error.message : "Couldn’t open that image.";
                }
            } finally {
                if (job === pictureJob) {
                    upload.value = "";
                    save.disabled = false;
                }
            }
        });

        remove.addEventListener("click", () => {
            pictureJob++;
            draft = "";
            status.textContent = "";
            save.disabled = false;
            preview();
        });
        form.addEventListener("submit", event => {
            event.preventDefault();
            if (save.disabled) return;
            const name = username.value.trim();
            if (!name) {
                username.setCustomValidity("Enter a username or play as a guest.");
                username.reportValidity();
                return;
            }
            commit({ username: name, picture: draft });
        });
        get("skipProfile").addEventListener("click", () => {
            if (player) dialog.close();
            else commit({ username: "", picture: "" });
        });
        dialog.addEventListener("close", () => {
            pictureJob++;
            get("profileButton").focus({ preventScroll: true });
        });
        get("profileButton").addEventListener("click", open);

        refresh();
        if (!player) open();
    }

    return { init, avatar, get username() { return player?.username || ""; } };
})();
