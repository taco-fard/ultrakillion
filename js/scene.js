import * as THREE from "three";
import { LAYERS } from "./config.js";
import { getModel } from "./models.js";
import { paintBody } from "./paint.js";

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const layers = LAYERS.map(({ name, image, fog, light }) => ({
    name,
    image,
    fog: new THREE.Color(fog),
    light: new THREE.Color(light)
}));
const BOTTOM = layers.length - 1;

const SHAFT_HEIGHT = 44;

function material(color, extra) {
    return new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.75, ...extra });
}

function createShaft() {
    const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), material("#8d8791", { roughness: 1 }), 150);
    const dummy = new THREE.Object3D();
    const items = Array.from({ length: rocks.count }, () => {
        const angle = Math.PI * (1 + Math.random());
        const radius = 7.5 + Math.random() * 3;
        return {
            x: Math.cos(angle) * radius,
            y: (Math.random() - 0.5) * SHAFT_HEIGHT,
            z: Math.sin(angle) * radius - 3,
            turn: Math.random() * 6,
            size: 0.8 + Math.random() * 1.7
        };
    });
    rocks.frustumCulled = false;

    const positions = new Float32Array(500 * 3);
    for (let i = 0; i < positions.length; i += 3) {
        positions[i] = (Math.random() - 0.5) * 15;
        positions[i + 1] = (Math.random() - 0.5) * SHAFT_HEIGHT;
        positions[i + 2] = Math.random() * -10 + 2;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const sparks = new THREE.Points(geometry, new THREE.PointsMaterial({ size: 0.07, transparent: true, opacity: 0.8 }));
    sparks.frustumCulled = false;

    const wrap = (y) => y > SHAFT_HEIGHT / 2 ? y - SHAFT_HEIGHT : y;

    return {
        rocks,
        sparks,
        move(distance) {
            items.forEach((item, i) => {
                item.y = wrap(item.y + distance);
                dummy.position.set(item.x, item.y, item.z);
                dummy.rotation.set(item.turn, item.turn * 2, 0);
                dummy.scale.setScalar(item.size);
                dummy.updateMatrix();
                rocks.setMatrixAt(i, dummy.matrix);
            });
            rocks.instanceMatrix.needsUpdate = true;

            for (let i = 1; i < positions.length; i += 3) {
                positions[i] = wrap(positions[i] + distance * 1.4);
            }
            geometry.attributes.position.needsUpdate = true;
        }
    };
}

export function createScene(canvas, onLayer) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));

    const scene = new THREE.Scene();
    scene.background = layers[0].fog.clone();
    scene.fog = new THREE.Fog(scene.background, 7, 24);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 60);
    camera.position.z = 10;

    const ambient = new THREE.HemisphereLight("#ffffff", "#5a4650", 1.8);
    const below = new THREE.PointLight(layers[0].light, 160, 40);
    below.position.set(0, -8, 3);
    const key = new THREE.DirectionalLight("#ffffff", 3);
    key.position.set(3, 5, 8);
    scene.add(ambient, below, key);

    const shaft = createShaft();
    scene.add(shaft.rocks, shaft.sparks);

    const holder = new THREE.Group();
    scene.add(holder);

    const glow = new THREE.PointLight("#ffffff", 0, 6);
    glow.position.set(0.9, 0.4, -1.6);
    holder.add(glow);

    let player = null;

    getModel("V1").then((model) => {
        if (!model) return;
        player = model;
        holder.add(player.root);
    });

    const backdrop = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ color: "#9a9a9a", transparent: true, opacity: 0, fog: false, depthWrite: false })
    );
    backdrop.position.z = -16;
    backdrop.renderOrder = -1;
    scene.add(backdrop);

    let layer = -1;

    function enterLayer(index) {
        layer = index;
        onLayer(index, layers[index].name);

        backdrop.material.opacity = 0;
        backdrop.material.map = null;
        shaft.rocks.visible = !layers[index].image;
        if (!layers[index].image) return;

        new THREE.TextureLoader().loadAsync(layers[index].image).then((map) => {
            if (layer !== index) return;
            map.colorSpace = THREE.SRGBColorSpace;
            backdrop.material.map = map;
            backdrop.material.needsUpdate = true;
        }).catch((error) => {
            console.warn("Layer image could not be loaded", error);
            if (layer === index) shaft.rocks.visible = true;
        });

        const next = layers[index + 1]?.image;
        if (next) new Image().src = next;
    }

    function placeBackdrop() {
        const { image } = backdrop.material.map;
        const viewHeight = 2 * (camera.position.z - backdrop.position.z) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        const ratio = image.width / image.height;
        const height = Math.max(viewHeight * 1.3, viewHeight * camera.aspect / ratio);
        backdrop.scale.set(height * ratio, height, 1);
        backdrop.position.y = (depth - layer - 0.5) * (height - viewHeight);
    }

    const home = new THREE.Vector3();
    const mood = { cheer: 0, hurt: 0 };

    let depth = 0;
    let fall = null;
    let time = 0;

    function resize() {
        const width = innerWidth;
        const height = innerHeight;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();

        const viewHeight = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        const isWide = width >= 900;

        home.set(isWide ? viewHeight * camera.aspect * 0.34 : 0, isWide ? 0 : viewHeight * 0.36, 0);
        holder.scale.setScalar(isWide ? 1 : 0.5);
    }

    addEventListener("resize", resize);
    resize();

    const timer = new THREE.Timer();
    timer.connect(document);

    renderer.setAnimationLoop((now) => {
        timer.update(now);
        const elapsed = timer.getDelta();
        const delta = Math.min(elapsed, 0.1);
        const motion = reducedMotion ? 0.1 : 1;
        time += delta * motion;

        mood.cheer = THREE.MathUtils.damp(mood.cheer, 0, 1.6, delta);
        mood.hurt = THREE.MathUtils.damp(mood.hurt, 0, 1.6, delta);

        let speed = 0;
        if (fall) {
            fall.progress = Math.min(fall.progress + elapsed / fall.seconds, 1);
            const eased = THREE.MathUtils.smoothstep(fall.progress, 0, 1);
            const next = THREE.MathUtils.lerp(fall.from, fall.to, eased);
            speed = elapsed ? (next - depth) / elapsed : 0;
            depth = next;
            if (fall.progress === 1) fall = null;
        }
        if (Math.floor(depth) !== layer) enterLayer(Math.floor(depth));

        shaft.move((0.4 + speed * 14) * delta * motion);

        const here = layers[layer];
        const blend = 1 - Math.exp(-3 * delta);
        scene.background.lerp(here.fog, blend);
        scene.fog.color.copy(scene.background);
        below.color.lerp(here.light, blend);
        shaft.sparks.material.color.copy(below.color);
        if (backdrop.material.map) {
            backdrop.material.opacity = THREE.MathUtils.damp(backdrop.material.opacity, 1, 5, delta);
            placeBackdrop();
        }

        const rush = Math.min(speed / 2, 1);
        holder.position.set(
            home.x + Math.sin(time * 0.9) * 0.25,
            home.y + Math.sin(time * 1.3) * 0.2 - rush * 0.5,
            0
        );
        holder.rotation.set(
            0.25 + Math.sin(time * 1.1) * 0.12 + mood.hurt * 6 * motion,
            Math.sin(time * 0.6) * 0.5 - 0.3 + mood.cheer * 6 * motion,
            Math.sin(time * 0.8) * 0.18
        );
        player?.mixer.update(delta * motion * (fall ? 1 : 0.35));

        renderer.render(scene, camera);
    });

    return {
        setAvatar(avatar) {
            paintBody(avatar.body);
            glow.color.set(avatar.glow);
            glow.intensity = 130;
        },
        jumpTo(amount) {
            fall = null;
            depth = amount * BOTTOM;
        },
        fallTo(amount) {
            const to = amount * BOTTOM;
            fall = { from: depth, to, progress: 0, seconds: 1.2 + (to - depth) * 0.5 };
            mood.cheer = 1;
        },
        hurt() {
            mood.hurt = 1;
        }
    };
}
