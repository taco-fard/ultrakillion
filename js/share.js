import { getAvatar } from "./avatar.js";
import { LAYERS } from "./config.js";

const WIDTH = 1200;
const HEIGHT = 630;
const FONT = '"VCR OSD Mono", monospace';
const RANK_COLOURS = { D: "#0094ff", C: "#4cff00", B: "#ffd800", A: "#ff6a00", S: "#ff2020", P: "#ffffff" };

const $ = (id) => document.getElementById(id);

async function drawV1(context) {
    const THREE = await import("three");
    const { getModel } = await import("./models.js");
    const { paintBody } = await import("./paint.js");
    const { clone } = await import("three/addons/utils/SkeletonUtils.js");
    const model = await getModel("V1");
    if (!model) return;

    const { body, glow } = getAvatar();
    paintBody(body);

    const size = 580;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(1);
    renderer.setSize(size, size, false);

    const pose = new THREE.Group();
    const v1 = clone(model.root);
    pose.add(v1);
    pose.rotation.y = -0.45;

    const bones = await fetch("configs/share-pose.json", { cache: "no-cache" }).then((response) => response.json());
    v1.traverse((part) => {
        if (bones[part.name]) part.quaternion.fromArray(bones[part.name]);
    });

    pose.updateMatrixWorld(true);
    const box = new THREE.Box3();
    v1.traverse((part) => {
        if (part.isMesh) box.expandByObject(part, true);
    });
    const middle = box.getCenter(new THREE.Vector3());
    const extent = box.getSize(new THREE.Vector3());
    pose.position.copy(middle).negate();

    const light = new THREE.DirectionalLight("#ffffff", 3);
    light.position.set(-2, 3, 5);
    const edge = new THREE.DirectionalLight(glow, 5);
    edge.position.set(3, 1, -3);
    const scene = new THREE.Scene();
    scene.add(pose, light, edge, new THREE.HemisphereLight("#ffffff", "#50303a", 1.8));

    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 30);
    camera.position.z = Math.max(extent.x, extent.y) * 0.5 / Math.tan(Math.PI * 35 / 360) * 1.12 + extent.z / 2;
    renderer.render(scene, camera);

    context.save();
    context.shadowColor = `${glow}b3`;
    context.shadowBlur = 40;
    context.drawImage(renderer.domElement, 610, 25);
    context.restore();

    renderer.dispose();
    renderer.forceContextLoss();
}

function drawPattern(context, pattern, colour) {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    context.save();
    context.strokeStyle = colour;
    context.fillStyle = colour;

    if (pattern === "card-grid") {
        context.globalAlpha = 0.22;
        context.lineWidth = 2;
        context.beginPath();
        for (let x = 0; x <= WIDTH; x += 42) {
            context.moveTo(x, 0);
            context.lineTo(x, HEIGHT);
        }
        for (let y = 0; y <= HEIGHT; y += 42) {
            context.moveTo(0, y);
            context.lineTo(WIDTH, y);
        }
        context.stroke();
    }

    if (pattern === "card-rays") {
        context.globalAlpha = 0.16;
        for (let i = 0; i < 18; i++) {
            const angle = i * Math.PI / 9;
            context.beginPath();
            context.moveTo(930, 320);
            context.lineTo(930 + Math.cos(angle) * 1300, 320 + Math.sin(angle) * 1300);
            context.lineTo(930 + Math.cos(angle + 0.17) * 1300, 320 + Math.sin(angle + 0.17) * 1300);
            context.fill();
        }
    }

    if (pattern === "card-embers") {
        for (let i = 0; i < 150; i++) {
            const size = 2 + random() * 7;
            context.globalAlpha = 0.2 + random() * 0.6;
            context.fillRect(random() * WIDTH, HEIGHT * (1 - random() ** 1.6), size, size);
        }
    }

    if (pattern === "card-static") {
        for (let i = 0; i < 260; i++) {
            context.globalAlpha = 0.08 + random() * 0.25;
            context.fillRect(random() * WIDTH, Math.floor(random() * HEIGHT / 6) * 6, 20 + random() * 150, 3);
        }
    }
    context.restore();
}

async function drawBackground(context, layer) {
    context.fillStyle = layer.fog;
    context.fillRect(0, 0, WIDTH, HEIGHT);

    if (layer.image) {
        const image = new Image();
        image.src = layer.image;
        await image.decode();
        const scale = Math.max(WIDTH / image.width, HEIGHT / image.height);
        const width = image.width * scale;
        const height = image.height * scale;
        context.drawImage(image, (WIDTH - width) / 2, (HEIGHT - height) / 2, width, height);
    }

    const shade = context.createLinearGradient(0, 0, WIDTH, 0);
    shade.addColorStop(0, "rgba(0, 0, 0, 0.92)");
    shade.addColorStop(0.5, "rgba(0, 0, 0, 0.75)");
    shade.addColorStop(1, "rgba(0, 0, 0, 0.3)");
    context.fillStyle = shade;
    context.fillRect(0, 0, WIDTH, HEIGHT);
}

function write(context, text, x, y, size, colour = "white", maxWidth = 600) {
    context.fillStyle = colour;
    context.font = `${size}px ${FONT}`;
    const width = context.measureText(text).width;
    if (width > maxWidth) context.font = `${Math.floor(size * maxWidth / width)}px ${FONT}`;
    context.fillText(text, x, y);
}

function cutBox(context, x, y, width, height, cut) {
    context.beginPath();
    context.moveTo(x + cut, y);
    context.lineTo(x + width - cut, y);
    context.lineTo(x + width, y + cut);
    context.lineTo(x + width, y + height - cut);
    context.lineTo(x + width - cut, y + height);
    context.lineTo(x + cut, y + height);
    context.lineTo(x, y + height - cut);
    context.lineTo(x, y + cut);
    context.closePath();
}

async function drawPicture({ date, name, streak, layer, rank, score, maxScore }) {
    const canvas = document.createElement("canvas");
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const context = canvas.getContext("2d");

    await document.fonts.load(`20px ${FONT}`);
    await drawBackground(context, LAYERS[layer]);
    const { border, pattern, title } = getAvatar();
    drawPattern(context, pattern, border);
    await drawV1(context).catch((error) => console.warn("Could not draw V1", error));

    context.fillStyle = "rgba(0, 0, 0, 0.16)";
    for (let y = 0; y < HEIGHT; y += 4) context.fillRect(0, y, WIDTH, 1);

    const day = new Date(`${date}T00:00:00Z`)
        .toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

    context.textBaseline = "top";
    write(context, "ULTRAKILLION", 60, 52, 68);
    write(context, day.toUpperCase(), 62, 130, 28, "#b5b5b5");
    if (name) write(context, name.toUpperCase(), 62, 170, 36, "#ff4a3d", 560);
    if (title) write(context, title.toUpperCase(), 62, name ? 213 : 176, 22, border);

    const box = { x: 62, y: 250, size: 210 };
    cutBox(context, box.x, box.y, box.size, box.size, 20);
    context.fillStyle = rank === "P" ? "#ffb300" : "rgba(0, 0, 0, 0.75)";
    context.fill();
    context.strokeStyle = "white";
    context.lineWidth = 4;
    context.stroke();

    context.save();
    context.textAlign = "center";
    context.textBaseline = "alphabetic";
    context.font = `190px ${FONT}`;
    const letter = context.measureText(rank);
    const middle = box.size / 2 + (letter.actualBoundingBoxAscent - letter.actualBoundingBoxDescent) / 2;
    const centre = box.size / 2 + (letter.actualBoundingBoxLeft - letter.actualBoundingBoxRight) / 2;
    context.fillStyle = RANK_COLOURS[rank];
    context.fillText(rank, box.x + centre, box.y + middle);
    context.restore();

    write(context, "FELL TO", 304, 256, 24, "#b5b5b5");
    write(context, LAYERS[layer].name.toUpperCase(), 304, 286, 46, "white", 400);
    write(context, "POINTS", 304, 372, 24, "#b5b5b5");
    write(context, `${score} / ${maxScore}`, 304, 402, 46, "white", 400);

    if (streak > 1) write(context, `${streak} DAY STREAK`, 62, 474, 26, "#ffd21f");

    const link = document.querySelector('meta[property="og:url"]').content.replace(/^https:\/\/|\/$/g, "");
    write(context, "HOW DEEP CAN YOU FALL?", 62, 512, 28);
    write(context, link, 62, 550, 22, "#b5b5b5");

    context.strokeStyle = border;
    context.lineWidth = 6;
    cutBox(context, 14, 14, WIDTH - 28, HEIGHT - 28, 28);
    context.stroke();

    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("The picture is empty")), "image/png");
    });
}

export function createShare(getResult, shop) {
    const dialog = $("share-dialog");
    const image = $("share-image");
    const message = $("share-message");
    const actions = $("share-actions");
    let file = null;

    async function open() {
        file = null;
        image.hidden = true;
        actions.hidden = true;
        message.textContent = ">> MAKING YOUR PICTURE";
        dialog.showModal();

        try {
            const result = await getResult();
            const blob = await drawPicture(result);
            file = new File([blob], `ultrakillion-${result.date}.png`, { type: "image/png" });
        } catch (error) {
            console.error(error);
            message.textContent = "COULD NOT MAKE THE PICTURE. TRY AGAIN.";
            return;
        }

        URL.revokeObjectURL(image.src);
        image.src = URL.createObjectURL(file);
        image.hidden = false;
        actions.hidden = false;
        message.textContent = "";
        $("share-send").hidden = !navigator.canShare?.({ files: [file] });
        $("share-copy").hidden = !(navigator.clipboard?.write && window.ClipboardItem);
    }

    $("share-button").addEventListener("click", open);
    $("share-style").addEventListener("click", () => {
        dialog.close();
        shop.open({ closed: open });
    });
    $("share-close").addEventListener("click", () => dialog.close());

    $("share-send").addEventListener("click", async () => {
        try {
            await navigator.share({ files: [file] });
        } catch (error) {
            if (error.name === "AbortError") return;
            console.error(error);
            message.textContent = "COULD NOT SHARE. TRY COPY OR SAVE.";
        }
    });

    $("share-copy").addEventListener("click", async () => {
        try {
            await navigator.clipboard.write([new ClipboardItem({ "image/png": file })]);
            message.textContent = "COPIED. PASTE IT ANYWHERE.";
        } catch (error) {
            console.error(error);
            message.textContent = "COULD NOT COPY. TRY SAVE.";
        }
    });

    $("share-save").addEventListener("click", () => {
        const link = document.createElement("a");
        link.href = image.src;
        link.download = file.name;
        link.click();
    });
}
