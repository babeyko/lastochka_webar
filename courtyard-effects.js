import * as THREE from 'three';

export async function createCourtyardEffects(scene, onClose) {
  const girl = scene.getObjectByName('Girl');
  const ball = scene.getObjectByName('Ball');
  const banner = scene.getObjectByName('WarningBanner');
  const timing = scene.getObjectByName('KickScene').userData.timing;
  const pulse = banner.userData.pulse24fps;
  let fill;
  banner.traverse(node => { if (node.material?.name === 'BannerFill') fill = node.material; });

  const texture = await new THREE.TextureLoader().loadAsync(new URL('./assets/mural-title-ball.webp', import.meta.url).href);
  texture.colorSpace = THREE.SRGBColorSpace;
  const backing = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 513 / 827),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }),
  );
  backing.renderOrder = -2;
  scene.add(backing);
  const progress = { value: 0 };
  const inverse = { value: new THREE.Matrix4() };
  const paints = new Set();
  girl.traverse(node => { if (node.isMesh) paints.add(node.material); });
  for (const mat of paints) {
    mat.onBeforeCompile = shader => {
      shader.uniforms.progress = progress;
      shader.uniforms.girlInverse = inverse;
      shader.vertexShader = 'uniform mat4 girlInverse; varying vec3 localPoint;\n' + shader.vertexShader.replace(
        '#include <project_vertex>', 'localPoint = (girlInverse * modelMatrix * vec4(transformed, 1.)).xyz;\n#include <project_vertex>');
      shader.fragmentShader = 'uniform float progress; varying vec3 localPoint;\n' + shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (progress > 0.) {
          float grain = fract(sin(dot(floor(localPoint / .005), vec3(12.9898,78.233,56.13))) * 43758.5453);
          if (.82 * grain + .18 * (1.-smoothstep(-.17,.23,localPoint.y)) < progress) discard;
        }`);
    };
  }
  onClose(() => {
    backing.removeFromParent();
    backing.geometry.dispose();
    backing.material.dispose();
    texture.dispose();
  });
  const a = new THREE.Color(), b = new THREE.Color();
  function setTime(time) {
    const frame = THREE.MathUtils.clamp(time * 24, 0, pulse.length - 1);
    const i = Math.floor(frame);
    fill.color.lerpColors(a.fromArray(pulse[i]), b.fromArray(pulse[Math.min(i + 1, pulse.length - 1)]), frame-i);
    const ease = THREE.MathUtils.smoothstep;
    const reveal = ease(time, 0, .23);
    backing.material.opacity = reveal * (1-ease(time,timing.duration-.30,timing.duration));
    backing.visible = backing.material.opacity > .001;
    girl.scale.setScalar(reveal);
    ball.scale.setScalar(reveal * (1-ease(time,timing.duration-.44,timing.duration-.10)));
    banner.scale.setScalar(1-ease(time,timing.duration-.28,timing.duration));
    progress.value = ease(time,timing.dissolveStart,timing.dissolveEnd);
    girl.visible = progress.value < 1 && reveal > .001;
    if (girl.visible && progress.value > 0) {
      girl.updateWorldMatrix(true,false);
      inverse.value.copy(girl.matrixWorld).invert();
    }
  }
  return { setTime };
}