const KEY = "ultrakillion-progress";
const PLAYER_KEY = "ultrakillion-player";
const SESSION_KEY = "ultrakillion-session";
const NONCE_KEY = "ultrakillion-login";
const PURPOSE_KEY = "ultrakillion-login-purpose";
const AVATAR_KEY = "ultrakillion-avatar";

export function loadProgress() {
    try {
        return JSON.parse(localStorage.getItem(KEY));
    } catch {
        return null;
    }
}

export function saveProgress(progress) {
    try {
        localStorage.setItem(KEY, JSON.stringify(progress));
    } catch (error) {
        console.warn("Progress could not be saved", error);
    }
}

export function clearProgress() {
    try {
        localStorage.removeItem(KEY);
        localStorage.removeItem(PLAYER_KEY);
    } catch {
        
    }
}

export function loadAvatar() {
    try {
        return JSON.parse(localStorage.getItem(AVATAR_KEY));
    } catch {
        return null;
    }
}

export function saveAvatar(avatar) {
    try {
        localStorage.setItem(AVATAR_KEY, JSON.stringify(avatar));
    } catch (error) {
        console.warn("Avatar could not be saved", error);
    }
}

let player = null;

export function getPlayer() {
    if (player) return player;

    try {
        player = JSON.parse(localStorage.getItem(PLAYER_KEY));
    } catch {

    }

    if (!player?.id) {
        player = { id: crypto.randomUUID() };
        savePlayer();
    }
    return player;
}

export function getSession() {
    try {
        return localStorage.getItem(SESSION_KEY);
    } catch {
        return null;
    }
}

export function clearSession() {
    try {
        localStorage.removeItem(SESSION_KEY);
    } catch {

    }
}

export function createNonce(purpose) {
    const nonce = crypto.randomUUID();
    sessionStorage.setItem(NONCE_KEY, nonce);
    sessionStorage.setItem(PURPOSE_KEY, purpose);
    return nonce;
}

export function readLogin() {
    const answer = new URLSearchParams(location.hash.slice(1));
    if (!answer.has("login")) return null;

    history.replaceState(null, "", location.pathname);

    try {
        const nonce = sessionStorage.getItem(NONCE_KEY);
        sessionStorage.removeItem(NONCE_KEY);
        if (!nonce || nonce !== answer.get("nonce")) return null;

        if (answer.get("login") === "ok") {
            localStorage.setItem(SESSION_KEY, answer.get("session"));
        }
        return { result: answer.get("login"), purpose: sessionStorage.getItem(PURPOSE_KEY) };
    } catch (error) {
        console.warn("Login could not be saved", error);
        return { result: "failed", purpose: null };
    }
}

function savePlayer() {
    try {
        localStorage.setItem(PLAYER_KEY, JSON.stringify(player));
    } catch (error) {
        console.warn("Player could not be saved", error);
    }
}
