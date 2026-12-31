import { PARTS, choose, dropLocked, getAvatar, isChosen } from "./avatar.js";
import { clearSession, getSession } from "./storage.js";

const FREE = new Set([
    "body-original", "body-red", "body-white", "glow-red", "glow-white",
    "border-red", "border-white", "card-plain", "pose-standing", "title-none", "title-new-arrival"
]);

const PREVIEW_SIZE = 220;

const $ = (id) => document.getElementById(id);

export function createShop(game, logIn, onChange) {
    const dialog = $("shop-dialog");
    const message = $("shop-message");
    let shop = null;
    let asking = null;
    let onClose = null;
    let drawnFor = "";

    const previews = Object.fromEntries(Object.keys(PARTS.pose.items).map((id) => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = PREVIEW_SIZE;
        canvas.className = "pose-preview";
        canvas.setAttribute("aria-hidden", "true");
        return [id, canvas];
    }));

    const priceOf = (id) => shop?.prices[id] ?? 0;
    const isLocked = (id) => priceOf(id) > 0 && !shop.owned.includes(id);

    async function drawPreviews() {
        const { body, glow } = getAvatar();
        const look = `${body} ${glow}`;
        if (look === drawnFor) return;
        drawnFor = look;

        try {
            const { drawPoses } = await import("./posing.js");
            if (look !== drawnFor) return;
            await drawPoses(Object.keys(previews), { body, glow, size: PREVIEW_SIZE }, (id, picture) => {
                if (look !== drawnFor) return;
                const context = previews[id].getContext("2d");
                context.clearRect(0, 0, PREVIEW_SIZE, PREVIEW_SIZE);
                context.drawImage(picture, 0, 0);
            });
        } catch (error) {
            console.warn("Could not draw the poses", error);
            if (look === drawnFor) drawnFor = "";
        }
    }

    function showItem(part, id, { name, colour, swatch }) {
        const button = document.createElement("button");
        const locked = isLocked(id);
        button.type = "button";
        button.className = "shop-item";
        button.dataset.item = id;
        button.setAttribute("aria-pressed", String(isChosen(part, id)));
        button.classList.toggle("locked", locked);

        if (colour !== undefined) {
            const square = document.createElement("span");
            square.className = "swatch";
            square.style.background = colour ?? swatch;
            button.append(square);
        }

        if (previews[id]) button.append(previews[id]);

        const label = document.createElement("span");
        label.textContent = name;
        button.append(label);

        if (locked) {
            const price = document.createElement("span");
            price.className = "price";
            price.textContent = asking === id ? "BUY?" : priceOf(id);
            button.append(price);
        }

        button.addEventListener("click", () => locked ? buy(part, id, name) : pick(part, id));
        return button;
    }

    function show() {
        const focused = document.activeElement?.dataset.item;

        $("shop-balance").textContent = shop?.user ? `${shop.balance} P` : "";
        $("shop-guest").hidden = !shop || Boolean(shop.user);
        $("shop-player").hidden = !shop?.user;
        $("shop-items").replaceChildren(...Object.entries(PARTS).map(([part, { label, items }]) => {
            const section = document.createElement("section");
            const heading = document.createElement("h3");
            const list = document.createElement("div");
            heading.textContent = label;
            list.className = Object.values(items)[0].colour === undefined ? "shop-list words" : "shop-list";
            list.append(...Object.entries(items)
                .filter(([id], i) => shop ? i < 1 || Object.hasOwn(shop.prices, id) || FREE.has(id) : isChosen(part, id) || FREE.has(id))
                .map(([id, item]) => showItem(part, id, item)));
            section.append(heading, list);
            return section;
        }));

        if (focused) $("shop-items").querySelector(`[data-item="${focused}"]`)?.focus();
        drawPreviews();
    }

    function pick(part, id) {
        asking = null;
        message.textContent = "";
        choose(part, id);
        show();
        onChange();
    }

    async function buy(part, id, name) {
        if (!shop.user) {
            message.textContent = "LOG IN WITH DISCORD TO BUY THINGS.";
            return;
        }
        if (shop.balance < priceOf(id)) {
            asking = null;
            show();
            message.textContent = `YOU NEED ${priceOf(id) - shop.balance} MORE P.`;
            return;
        }
        if (asking !== id) {
            asking = id;
            show();
            message.textContent = `BUY ${name} FOR ${priceOf(id)} P? PRESS IT AGAIN.`;
            return;
        }

        asking = null;
        $("shop-items").inert = true;
        message.textContent = ">> BUYING";
        try {
            shop = await game.buy(id);
            pick(part, id);
            message.textContent = `${name} IS YOURS.`;
        } catch (error) {
            console.error(error);
            if (error.status === 401) {
                clearSession();
                await load();
                message.textContent = "YOUR LOGIN EXPIRED. LOG IN AGAIN.";
            } else {
                await load();
                message.textContent = error.status === 409 ? "NOT ENOUGH P." : "COULD NOT BUY IT. TRY AGAIN.";
            }
        } finally {
            $("shop-items").inert = false;
        }
    }

    async function load() {
        try {
            shop = await game.getShop();
            if (!shop.user && getSession()) clearSession();
            dropLocked(isLocked);
            onChange();
            message.textContent = "";
        } catch (error) {
            console.error(error);
            message.textContent = "COULD NOT REACH THE SHOP. FREE STYLES STILL WORK.";
        }
        show();
    }

    async function open({ text = "", closed = null } = {}) {
        asking = null;
        onClose = closed;
        show();
        message.textContent = ">> LOADING";
        if (!dialog.open) dialog.showModal();
        await load();
        if (text) message.textContent = text;
    }

    dialog.addEventListener("close", () => {
        onClose?.();
        onClose = null;
    });
    $("shop-login-button").addEventListener("click", () => logIn("shop"));
    $("shop-close").addEventListener("click", () => dialog.close());
    for (const button of document.querySelectorAll(".open-shop")) {
        button.addEventListener("click", () => open());
    }

    return { open };
}
