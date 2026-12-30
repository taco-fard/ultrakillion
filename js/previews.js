import * as THREE from "three";
import { getModel } from "./models.js";

const WIDTH = 360;
const HEIGHT = 440;

let renderer = null;
let active = [];

function start() {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(WIDTH, HEIGHT, false);
}

function draw(now) {
    if (active.length === 0) {
        renderer.setAnimationLoop(null);
        return;
    }

    for (const preview of active) {
        const delta = Math.min((now - preview.last) / 1000, 0.1);
        preview.last = now;
        preview.model.mixer.update(delta);
        renderer.render(preview.scene, preview.camera);
        preview.context.clearRect(0, 0, WIDTH, HEIGHT);
        preview.context.drawImage(renderer.domElement, 0, 0);
    }
}

export async function showPreview(id, button) {
    const model = await getModel(id);
    if (!model || !button.isConnected) return;

    if (!renderer) start();

    const canvas = document.createElement("canvas");
    canvas.className = "choice-image";
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    const scene = new THREE.Scene();
    const light = new THREE.DirectionalLight("#ffffff", 2.2);
    light.position.set(2, 3, 5);
    scene.add(model.root, light, new THREE.HemisphereLight("#ffffff", "#50404a", 1.6));

    const camera = new THREE.PerspectiveCamera(35, WIDTH / HEIGHT, 0.1, 30);
    camera.position.set(0, model.lift, 4.6);
    camera.zoom = model.zoom;
    camera.updateProjectionMatrix();

    button.querySelector(".choice-image")?.remove();
    button.prepend(canvas);

    active.push({ model, scene, camera, context: canvas.getContext("2d"), last: performance.now() });
    renderer.setAnimationLoop(draw);
}

export function clearPreviews() {
    active = [];
}
