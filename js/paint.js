import * as THREE from "three";

const uniforms = {
    bodyColour: { value: new THREE.Color() },
    bodyPaint: { value: 0 }
};

const FRAGMENT = `
    #include <map_fragment>
    float blueness = (diffuseColor.b - diffuseColor.r) / max(diffuseColor.b, 0.001);
    float painted = bodyPaint * smoothstep(0.25, 0.5, blueness);
    diffuseColor.rgb = mix(diffuseColor.rgb, bodyColour * min(diffuseColor.b * 2.4, 1.2), painted);
`;

export function makePaintable(model) {
    model.traverse((part) => {
        if (!part.isMesh) return;
        for (const material of [part.material].flat()) {
            material.onBeforeCompile = (shader) => {
                Object.assign(shader.uniforms, uniforms);
                shader.fragmentShader = `uniform vec3 bodyColour;\nuniform float bodyPaint;\n${shader.fragmentShader}`
                    .replace("#include <map_fragment>", FRAGMENT);
            };
            material.needsUpdate = true;
        }
    });
}

export function paintBody(colour) {
    uniforms.bodyPaint.value = colour ? 1 : 0;
    if (colour) uniforms.bodyColour.value.set(colour);
}
