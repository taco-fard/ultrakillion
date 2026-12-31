import { loadAvatar, saveAvatar } from "./storage.js";

export const PARTS = {
    body: {
        label: "BODY",
        items: {
            "body-original": { name: "Original", colour: null, swatch: "#3f57a8" },
            "body-white": { name: "White", colour: "#e8e8e8" },
            "body-orange": { name: "Orange", colour: "#ff7a1a" },
            "body-green": { name: "Green", colour: "#35b04a" },
            "body-teal": { name: "Teal", colour: "#1fb5a8" },
            "body-purple": { name: "Purple", colour: "#8a4be0" },
            "body-pink": { name: "Pink", colour: "#f067a6" },
            "body-black": { name: "Black", colour: "#2a2a2e" },
            "body-gold": { name: "Gold", colour: "#f2b52c" },
            "body-red": { name: "V2?", colour: "#D11C0D" },
        }
    },
    glow: {
        label: "GLOW",
        items: {
            "glow-red": { name: "Red", colour: "#ff1e14" },
            "glow-white": { name: "White", colour: "#ffffff" },
            "glow-orange": { name: "Orange", colour: "#ff8a1f" },
            "glow-green": { name: "Green", colour: "#3dff5e" },
            "glow-blue": { name: "Blue", colour: "#3f6bff" },
            "glow-cyan": { name: "Cyan", colour: "#2fe6ff" },
            "glow-purple": { name: "Purple", colour: "#a54bff" },
            "glow-pink": { name: "Pink", colour: "#ff5fb0" },
            "glow-gold": { name: "Gold", colour: "#ffd21f" }
        }
    },
    border: {
        label: "CARD BORDER",
        items: {
            "border-red": { name: "Red", colour: "#ff2020" },
            "border-white": { name: "White", colour: "#ffffff" },
            "border-green": { name: "Green", colour: "#3dff5e" },
            "border-cyan": { name: "Cyan", colour: "#2fe6ff" },
            "border-purple": { name: "Purple", colour: "#a54bff" },
            "border-pink": { name: "Pink", colour: "#ff5fb0" },
            "border-gold": { name: "Gold", colour: "#ffc21f" }
        }
    },
    card: {
        label: "CARD PATTERN",
        items: {
            "card-plain": { name: "Plain" },
            "card-grid": { name: "Grid" },
            "card-rays": { name: "Rays" },
            "card-embers": { name: "Embers" },
            "card-static": { name: "Static" }
        }
    },
    pose: {
        label: "CARD POSE",
        items: {
            "pose-standing": { name: "Standing" },
            "pose-bow": { name: "Bow" },
            "pose-slide": { name: "Slide" },
            "pose-landing": { name: "Landing" },
            "pose-show-off": { name: "Show off" }
        }
    },
    title: {
        label: "TITLE ON CARD",
        items: {
            "title-none": { name: "None" },
            "title-new-arrival": { name: "New arrival" },
            "title-free-falling": { name: "Free falling" },
            "title-educated-guesser": { name: "Educated guesser" },
            "title-gravity-tester": { name: "Gravity tester" },
            "title-terminal-velocity": { name: "Terminal velocity" },
            "title-treachery": { name: "Treachery early access" }
        }
    }
};

const saved = loadAvatar() ?? {};
const chosen = {};
for (const part in PARTS) {
    chosen[part] = Object.hasOwn(PARTS[part].items, saved[part]) ? saved[part] : Object.keys(PARTS[part].items)[0];
}

export function isChosen(part, id) {
    return chosen[part] === id;
}

export function choose(part, id) {
    chosen[part] = id;
    saveAvatar(chosen);
}

export function dropLocked(isLocked) {
    for (const part in PARTS) {
        if (isLocked(chosen[part])) choose(part, Object.keys(PARTS[part].items)[0]);
    }
}

export function getAvatar() {
    const item = (part) => PARTS[part].items[chosen[part]];
    return {
        body: item("body").colour,
        glow: item("glow").colour,
        border: item("border").colour,
        pattern: chosen.card,
        pose: chosen.pose,
        title: chosen.title === "title-none" ? "" : item("title").name
    };
}
