const LOCAL_API = "http://localhost:5173";
const LIVE_API = "https://ultrakillion-api.tacofard.workers.dev";

export const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);

export const API_URL = isLocal ? LOCAL_API : LIVE_API;
export const MAX_GUESSES = Infinity;
export const SECONDS_PER_QUESTION = 30;
export const MODELS = {
    V1: { file: "assets/models/V1.fbx", animation: "fall", paintable: true },
    V2A: { file: "assets/models/V2A.fbx", animation: "standing", zoom: 1.2 },
    V2B: { file: "assets/models/V2B.fbx", animation: "standing", zoom: 1.2 },
    GabrielA: { file: "assets/models/GabrielA.fbx", animation: "idle", zoom: 1.7 },
    GabrielB: { file: "assets/models/GabrielB.fbx", animation: "idle", zoom: 1.7 }
};

export const LAYERS = [
    { name: "The Mouth of Hell", image: "assets/images/levels/0-1.png", fog: "#2a1420", light: "#ff9a5c" },
    { name: "Limbo", image: "assets/images/levels/1-1.png", fog: "#12302c", light: "#8ff0c0" },
    { name: "Lust", image: "assets/images/levels/2-1.png", fog: "#2d0f3a", light: "#e07cff" },
    { name: "Gluttony", image: "assets/images/levels/3-1.png", fog: "#3a1416", light: "#ff8f7a" },
    { name: "Greed", image: "assets/images/levels/4-1.png", fog: "#3a2a0a", light: "#ffd75a" },
    { name: "Wrath", image: "assets/images/levels/5-3.png", fog: "#0c1f3a", light: "#5fb4ff" },
    { name: "Heresy", image: "assets/images/levels/6-1.png", fog: "#3d0c06", light: "#ff5a26" },
    { name: "Violence", image: "assets/images/levels/7-4.png", fog: "#2c2826", light: "#ff3b3b" },
    { name: "Fraud", image: "assets/images/levels/8-2.png", fog: "#1d1240", light: "#8f7dff" },
    { name: "Treachery", fog: "#0b2230", light: "#c4f1ff" }
];
