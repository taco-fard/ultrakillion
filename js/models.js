import * as THREE from "three";
import { MODELS } from "./config.js";
import { makePaintable } from "./paint.js";

const HEIGHT = 2.4;
const cache = new Map();

async function readFile(url) {
    if (url.toLowerCase().endsWith(".fbx")) {
        const { FBXLoader } = await import("three/addons/loaders/FBXLoader.js");
        const model = await new FBXLoader().loadAsync(url);
        return { model, animations: model.animations };
    }

    const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
    const { scene, animations } = await new GLTFLoader().loadAsync(url);
    return { model: scene, animations };
}

async function load({ file, animation, show, texture, paintable, turn = 0, zoom = 1, lift = 0 }) {
    const { model, animations } = await readFile(file);

    const parts = [];
    model.traverse((part) => {
        if (part.isMesh) parts.push(part);
    });
    const shown = show ? parts.filter(({ name }) => show.includes(name)) : parts;

    for (const part of parts) {
        if (!shown.includes(part)) part.layers.disableAll();
        part.frustumCulled = false;
    }

    if (texture) {
        const map = await new THREE.TextureLoader().loadAsync(texture);
        map.colorSpace = THREE.SRGBColorSpace;
        map.magFilter = THREE.NearestFilter;
        model.traverse((part) => {
            if (part.isMesh) part.material = new THREE.MeshStandardMaterial({ map, roughness: 0.8 });
        });
    }

    if (paintable) makePaintable(model);

    const mixer = new THREE.AnimationMixer(model);
    const clip = animations.find(({ name }) => name.toLowerCase().includes(animation?.toLowerCase())) ?? animations[0];
    if (clip) {
        mixer.clipAction(clip).play();
        mixer.update(0);
    }

    model.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const part of shown) box.expandByObject(part, true);
    const size = box.getSize(new THREE.Vector3());
    const scale = HEIGHT / Math.max(size.x, size.y, size.z);
    const fitted = new THREE.Group();
    fitted.add(model);
    fitted.scale.setScalar(scale);
    fitted.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-scale);

    const root = new THREE.Group();
    root.add(fitted);
    root.rotation.y = THREE.MathUtils.degToRad(turn);

    return { root, mixer, zoom, lift, clips: animations.map(({ name }) => name) };
}

export function getModel(id) {
    if (!MODELS[id]) return Promise.resolve(null);

    if (!cache.has(id)) {
        cache.set(id, load(MODELS[id]).then((model) => {
            console.info(`${id} model loaded. Animations: ${model.clips.join(", ") || "none"}`);
            return model;
        }).catch((error) => {
            console.warn(`No model for ${id} yet (${MODELS[id].file})`, error);
            return null;
        }));
    }
    return cache.get(id);
}
