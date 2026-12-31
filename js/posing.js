import * as THREE from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { getModel } from "./models.js";
import { paintBody } from "./paint.js";

let poses = null;

async function texturesReady(root) {
    const maps = [];
    root.traverse((part) => {
        if (part.isMesh) maps.push(...[part.material].flat().map(({ map }) => map).filter(Boolean));
    });
    for (let i = 0; i < 50 && maps.some(({ image }) => !image); i++) {
        await new Promise((resolve) => setTimeout(resolve, 100));
    }
}

function setUp(root, { turn, bones }, glow) {
    const pose = new THREE.Group();
    const v1 = clone(root);
    pose.add(v1);
    pose.rotation.y = turn;
    v1.traverse((part) => {
        if (bones[part.name]) part.quaternion.fromArray(bones[part.name]);
    });

    pose.updateMatrixWorld(true);
    const box = new THREE.Box3();
    v1.traverse((part) => {
        if (part.isMesh) box.expandByObject(part, true);
    });
    const extent = box.getSize(new THREE.Vector3());
    pose.position.copy(box.getCenter(new THREE.Vector3())).negate();

    const light = new THREE.DirectionalLight("#ffffff", 3);
    light.position.set(-2, 3, 5);
    const edge = new THREE.DirectionalLight(glow, 5);
    edge.position.set(3, 1, -3);
    const scene = new THREE.Scene();
    scene.add(pose, light, edge, new THREE.HemisphereLight("#ffffff", "#50303a", 1.8));

    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 30);
    camera.position.z = Math.max(extent.x, extent.y) * 0.5 / Math.tan(Math.PI * 35 / 360) * 1.12 + extent.z / 2;
    return { scene, camera };
}

export async function drawPoses(ids, { body, glow, size }, onDraw) {
    const model = await getModel("V1");
    if (!model) return;
    await texturesReady(model.root);
    poses ??= await fetch("configs/share-poses.json", { cache: "no-cache" }).then((response) => response.json());

    paintBody(body);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(1);
    renderer.setSize(size, size, false);
    try {
        for (const id of ids) {
            const { scene, camera } = setUp(model.root, poses[id], glow);
            renderer.render(scene, camera);
            onDraw(id, renderer.domElement);
        }
    } finally {
        renderer.dispose();
        renderer.forceContextLoss();
    }
}
