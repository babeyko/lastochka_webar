import * as THREE from 'three';

const ease = THREE.MathUtils.smoothstep;
const bannerCream = new THREE.Color('#f9e8c5');
const bannerRed = new THREE.Color('#ff6058');
const pulsePeriod = 1.4;
const scatter = (i, offset) => ((Math.sin(i * 11.425 + offset * 39.38) * 42573.662) % 1 + 1) % 1;

function makeBanner() {
  const image = document.createElement('canvas');
  image.width = 1280;
  image.height = 174;
  const ctx = image.getContext('2d');
  ctx.fillStyle = '#23334a';
  ctx.beginPath();
  ctx.roundRect(3, 3, 1274, 168, 22);
  ctx.fill();
  ctx.strokeStyle = '#eabb62';
  ctx.lineWidth = 5;
  ctx.stroke();
  const texture = new THREE.CanvasTexture(image);
  texture.colorSpace = THREE.SRGBColorSpace;
  const geometry = new THREE.PlaneGeometry(0.946, 0.129);
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'WarningBanner';
  mesh.renderOrder = 3;

  const letters = document.createElement('canvas');
  letters.width = image.width;
  letters.height = image.height;
  const ink = letters.getContext('2d');
  ink.font = 'bold 116px Arial, sans-serif';
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  ink.fillStyle = '#fff';
  ink.fillText('Осторожно, дети!', 640, 91, 1190);
  const textTexture = new THREE.CanvasTexture(letters);
  textTexture.colorSpace = THREE.SRGBColorSpace;
  const textMaterial = new THREE.MeshBasicMaterial({
    map: textTexture, color: bannerCream, transparent: true, depthWrite: false, toneMapped: false,
  });
  const textMesh = new THREE.Mesh(geometry, textMaterial);
  textMesh.renderOrder = mesh.renderOrder + 1;
  mesh.add(textMesh);
  return { mesh, texture, geometry, material, textTexture, textMaterial };
}

function prepareDissolve(girl) {
  const progress = { value: 0 };
  const inverse = { value: new THREE.Matrix4() };
  const materials = new Set();
  girl.traverse(node => {
    if (node.isMesh) materials.add(node.material);
    if (node.isSkinnedMesh) node.frustumCulled = false;
  });
  for (const material of materials) {
    material.customProgramCacheKey = () => 'courtyard-skinned-dissolve';
    material.onBeforeCompile = shader => {
      shader.uniforms.dissolveProgress = progress;
      shader.uniforms.actorWorldInverse = inverse;
      shader.vertexShader = 'uniform mat4 actorWorldInverse;\nvarying vec3 dissolveCoord;\n' + shader.vertexShader
        .replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' +
          'dissolveCoord = (actorWorldInverse * modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = 'uniform float dissolveProgress;\nvarying vec3 dissolveCoord;\n' + shader.fragmentShader
        .replace('#include <clipping_planes_fragment>', [
          '#include <clipping_planes_fragment>',
          'if (dissolveProgress > 0.0) {',
          '  vec3 cell = floor(dissolveCoord / 0.0125);',
          '  float grain = fract(sin(dot(cell, vec3(12.9898, 78.233, 56.13))) * 43758.5453);',
          '  float level = clamp((dissolveCoord.y + 0.13) / 0.39, 0.0, 1.0);',
          '  if (0.76 * grain + 0.24 * (1.0 - level) < dissolveProgress) discard;',
          '}',
        ].join('\n'));
    };
  }
  return { progress, inverse };
}

export function createCourtyardEffects(stage, disposeWithScene) {
  const story = stage.getObjectByName('KickScene');
  const girl = stage.getObjectByName('Girl');
  if (!story?.userData.timing || !girl) throw new Error('Отсутствуют данные для эффектов сцены');
  const { timing } = story.userData;
  const { progress, inverse } = prepareDissolve(girl);
  const banner = makeBanner();
  const grainGeometry = new THREE.IcosahedronGeometry(1, 0);
  const grainMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.62, depthWrite: false });
  const grains = new THREE.InstancedMesh(grainGeometry, grainMaterial, 38);
  grains.name = 'DissolveParticles';
  grains.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  grains.frustumCulled = false;
  story.add(grains);
  const grainColors = ['#fff3d6', '#efc97b', '#d89a53', '#8292a1'];
  for (let i = 0; i < grains.count; i++) grains.setColorAt(i, new THREE.Color(grainColors[i % grainColors.length]));

  const particle = new THREE.Object3D();
  const resetGrains = new THREE.Matrix4().makeScale(0, 0, 0);
  disposeWithScene(() => {
    grains.dispose();
    banner.texture.dispose();
    banner.geometry.dispose();
    banner.material.dispose();
    banner.textTexture.dispose();
    banner.textMaterial.dispose();
  });

  function setTime(time) {
    const entry = THREE.MathUtils.clamp(time / 0.78, 0, 1);
    const slide = 1 - (1 - entry) ** 3;
    banner.mesh.position.set(0.01 - 0.50 * (1 - slide), 0.238 + 0.020 * (1 - slide), 0.019);
    banner.material.opacity = ease(entry, 0, 0.23) * (1 - ease(time, timing.duration - 0.90, timing.duration - 0.36));
    const pulse = (1 - Math.cos(2 * Math.PI * time / pulsePeriod)) / 2;
    banner.textMaterial.color.lerpColors(bannerCream, bannerRed, pulse);
    banner.textMaterial.opacity = banner.material.opacity;
    banner.mesh.visible = banner.material.opacity > 0.001;

    progress.value = ease(time, timing.dissolveStart, timing.dissolveEnd - 0.09);
    girl.visible = progress.value < 1;
    if (progress.value > 0 && girl.visible) {
      girl.updateWorldMatrix(true, false);
      inverse.value.copy(girl.matrixWorld).invert();
    }

    grains.visible = time > timing.dissolveStart && time < timing.dissolveEnd + 0.23;
    if (!grains.visible) return;
    for (let i = 0; i < grains.count; i++) {
      const age = (time - timing.dissolveStart - scatter(i, 1) * 0.80 * (timing.dissolveEnd - timing.dissolveStart)) / 0.52;
      if (age <= 0 || age >= 1) {
        grains.setMatrixAt(i, resetGrains);
        continue;
      }
      particle.position.set(
        girl.position.x + (scatter(i, 3) - 0.60) * 0.12 - 0.23 * age,
        girl.position.y + scatter(i, 4) * 0.26 + (0.055 + scatter(i, 5) * 0.10) * age,
        girl.position.z + (scatter(i, 6) - 0.47) * 0.16 + 0.027 * age
      );
      particle.rotation.set(i * 0.7 + age * 1.52, i * 1.30, age * 2.1);
      particle.scale.setScalar((0.003 + scatter(i, 7) * 0.007) * Math.sin(Math.PI * age));
      particle.updateMatrix();
      grains.setMatrixAt(i, particle.matrix);
    }
    grains.instanceMatrix.needsUpdate = true;
  }

  setTime(0);
  return { banner: banner.mesh, setTime, timing };
}
