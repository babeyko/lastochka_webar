import { writeFileSync } from 'node:fs';

const THREE = await import('three').catch(() => import('../../../tools/vendor/three/package/build/three.module.js'));
const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js').catch(() =>
  import('../../../tools/vendor/three/package/examples/jsm/exporters/GLTFExporter.js'));

globalThis.FileReader = class {
  async readAsArrayBuffer(blob) { this.result = await blob.arrayBuffer(); this.onloadend(); }
};

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const TAU = Math.PI * 2;
const duration = 7.65;
const kick = 1.30;
const firstBounce = kick + 0.82;
const secondBounce = firstBounce + 0.54;
const chaseStart = secondBounce + 0.08;
const dissolveStart = 4.62;
const dissolveEnd = 6.16;
const ground = -0.277;
const ballRadius = 0.061;
const actorScale = 0.86;
const upperLeg = 0.114;
const lowerLeg = 0.108;
const root = new THREE.Group();
root.name = 'KickScene';
root.userData.timing = { duration, kick, bounces: [firstBounce, secondBounce], chaseStart, dissolveStart, dissolveEnd };
const rig = new THREE.Group();
rig.name = 'Girl';
root.add(rig);

const paint = (name, color, roughness = 0.74) => new THREE.MeshStandardMaterial({ name, color, roughness });
const yellow = paint('Mustard fleece', 0xf2ae31);
const rib = paint('Mustard seams', 0xcd801e);
const denim = paint('Blue trousers', 0x263b58);
const seam = paint('Blue cuffs', 0x1b283a);
const skin = paint('Warm skin', 0xe7a575);
const blush = paint('Cheek', 0xd37a60);
const hair = paint('Chestnut hair', 0x47291e, 0.58);
const highlight = paint('Chestnut highlights', 0x623727);
const cream = paint('Canvas and laces', 0xeee1c3);
const coral = paint('Coral footwear and hair tie', 0xdd634e);
const dark = paint('Eyes and eyebrows', 0x25202a, 0.41);
const ballCream = paint('Football leather', 0xffeaca, 0.60);
const ballBlue = paint('Football blue panels', 0x293e60, 0.61);
const ballRed = paint('Football coral panels', 0xe97556, 0.61);
const smoothSphere = new THREE.SphereGeometry(1, 20, 14);

function group(parent, name, x, y, z) {
  const item = new THREE.Group();
  item.name = name;
  item.position.set(x, y, z);
  parent.add(item);
  return item;
}

function mesh(parent, geometry, material) {
  const item = new THREE.Mesh(geometry, material);
  parent.add(item);
  return item;
}

function oval(parent, material, x, y, z, sx, sy, sz) {
  const item = mesh(parent, smoothSphere, material);
  item.position.set(x, y, z);
  item.scale.set(sx, sy, sz);
  return item;
}

function stroke(parent, material, points, width) {
  const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  return mesh(parent, new THREE.TubeGeometry(path, 12, width, 5, false), material);
}

const torso = group(rig, 'Torso', 0, 0.012, 0);
oval(rig, denim, 0, 0.005, 0, 0.059, 0.032, 0.042);
oval(torso, yellow, 0, 0.068, 0.003, 0.065, 0.083, 0.045);
oval(torso, rib, 0, 0.008, 0.008, 0.060, 0.016, 0.043);
oval(torso, yellow, 0, 0.127, -0.033, 0.052, 0.045, 0.046);
oval(torso, rib, 0, 0.052, 0.041, 0.033, 0.017, 0.006);
oval(torso, skin, 0, 0.147, 0.008, 0.025, 0.028, 0.025);
for (const side of [-1, 1]) {
  stroke(torso, cream, [[side * 0.015, 0.121, 0.041], [side * 0.018, 0.098, 0.049],
    [side * 0.020, 0.076, 0.049]], 0.0017);
}

const head = group(torso, 'Head', 0, 0.182, 0.009);
oval(head, skin, 0, 0.025, 0.005, 0.050, 0.056, 0.047);
const cap = mesh(head, new THREE.SphereGeometry(1, 24, 16, 0, TAU, 0, 1.79), hair);
cap.position.set(0, 0.035, -0.007);
cap.scale.set(0.054, 0.053, 0.050);
oval(head, skin, 0, 0.016, 0.050, 0.007, 0.007, 0.011);
const bangs = oval(head, highlight, -0.017, 0.058, 0.031, 0.033, 0.014, 0.022);
bangs.rotation.z = -0.42;
oval(head, hair, 0.034, 0.042, -0.005, 0.022, 0.042, 0.035);
stroke(head, blush, [[-0.010, -0.004, 0.048], [0, -0.007, 0.051], [0.011, -0.003, 0.049]], 0.0016);
for (const side of [-1, 1]) {
  oval(head, skin, side * 0.047, 0.017, 0.002, 0.011, 0.013, 0.009);
  oval(head, dark, side * 0.019, 0.025, 0.048, 0.0043, 0.0054, 0.0026);
  oval(head, cream, side * 0.019 - 0.0008, 0.027, 0.0502, 0.00125, 0.0013, 0.0008);
  oval(head, blush, side * 0.029, 0.010, 0.043, 0.007, 0.004, 0.0025);
  stroke(head, hair, [[side * 0.013, 0.038, 0.047], [side * 0.020, 0.041, 0.047],
    [side * 0.025, 0.038, 0.046]], 0.0016);
}
const ponytail = group(head, 'Ponytail', 0, 0.043, -0.046);
oval(ponytail, coral, 0, 0.002, -0.006, 0.013, 0.014, 0.009);
oval(ponytail, hair, 0, -0.005, -0.029, 0.020, 0.022, 0.036).rotation.x = 0.24;
oval(ponytail, highlight, -0.003, -0.017, -0.057, 0.017, 0.017, 0.031).rotation.x = 0.40;
oval(ponytail, hair, -0.007, -0.031, -0.080, 0.012, 0.012, 0.025).rotation.x = 0.63;

const limbs = [-1, 1].map(side => {
  const suffix = side < 0 ? 'Left' : 'Right';
  const hip = group(rig, 'Hip' + suffix, side * 0.033, 0, 0);
  oval(hip, denim, 0, -0.053, 0, 0.027, 0.066, 0.028);
  const knee = group(hip, 'Knee' + suffix, 0, -upperLeg, 0);
  oval(knee, denim, 0, -0.044, 0.004, 0.025, 0.059, 0.025);
  oval(knee, seam, 0, -0.087, 0.004, 0.023, 0.011, 0.024);
  const shoe = group(knee, 'Shoe' + suffix, 0, -lowerLeg, 0);
  oval(shoe, cream, 0, 0.013, 0.002, 0.017, 0.021, 0.017);
  oval(shoe, cream, 0, -0.017, 0.020, 0.024, 0.007, 0.043);
  oval(shoe, coral, 0, -0.008, 0.019, 0.023, 0.014, 0.041);
  for (let lace = 0; lace < 2; lace++) {
    oval(shoe, cream, 0, 0.004, 0.018 + lace * 0.009, 0.013, 0.0015, 0.0025).rotation.y = 0.18;
  }

  const shoulder = group(torso, 'Shoulder' + suffix, side * 0.054, 0.111, 0);
  oval(shoulder, yellow, 0, -0.028, 0, 0.022, 0.037, 0.022);
  const elbow = group(shoulder, 'Elbow' + suffix, 0, -0.057, 0);
  oval(elbow, yellow, 0, -0.026, 0, 0.018, 0.033, 0.020);
  oval(elbow, rib, 0, -0.050, 0, 0.017, 0.011, 0.017);
  oval(elbow, skin, 0, -0.065, 0.001, 0.016, 0.018, 0.014);
  oval(elbow, skin, side * 0.009, -0.062, 0.008, 0.008, 0.010, 0.007);
  return { side, hip, knee, shoe, shoulder, elbow };
});

const ball = group(root, 'Ball', 0.174, ground + ballRadius, 0.098);
mesh(ball, new THREE.SphereGeometry(ballRadius, 40, 24), ballCream);
const patchCenters = new Map();
const ballCorners = new THREE.IcosahedronGeometry(1, 0);
const nodes = ballCorners.attributes.position;
for (let i = 0; i < nodes.count; i++) {
  const v = new THREE.Vector3().fromBufferAttribute(nodes, i);
  patchCenters.set(v.toArray().map(value => value.toFixed(3)).join('/'), v.normalize());
}
ballCorners.dispose();
[...patchCenters.values()].forEach((normal, index) => {
  const side = new THREE.Vector3().crossVectors(normal, Math.abs(normal.y) > 0.9
    ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(normal, side).normalize();
  const contour = Array.from({ length: 5 }, (_, j) => {
    const angle = TAU * j / 5;
    return normal.clone().addScaledVector(side, Math.cos(angle) * 0.29).addScaledVector(up, Math.sin(angle) * 0.29);
  });
  const coordinates = [];
  function onBall(p) { coordinates.push(...p.clone().normalize().multiplyScalar(ballRadius * 1.017).toArray()); }
  for (let j = 0; j < 5; j++) {
    const a = contour[j];
    const b = contour[(j + 1) % 5];
    const aMid = normal.clone().lerp(a, 0.51);
    const bMid = normal.clone().lerp(b, 0.51);
    const edgeMid = a.clone().lerp(b, 0.5);
    for (const point of [normal, aMid, bMid, aMid, a, edgeMid, bMid, edgeMid, b, aMid, edgeMid, bMid]) onBall(point);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(coordinates, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(coordinates.map(value => value / (ballRadius * 1.017)), 3));
  mesh(ball, geometry, index % 4 === 0 ? ballRed : ballBlue);
});

function setFoot(limb, forward, lift, pitch, hipHeight) {
  const down = hipHeight - 0.024 - lift;
  const reach = clamp(Math.hypot(down, forward), 0.065, upperLeg + lowerLeg - 0.001);
  const bend = Math.acos(clamp((reach ** 2 - upperLeg ** 2 - lowerLeg ** 2) / (2 * upperLeg * lowerLeg), -1, 1));
  const hip = Math.atan2(forward, down) + Math.atan2(lowerLeg * Math.sin(bend), upperLeg + lowerLeg * Math.cos(bend));
  limb.hip.rotation.x = -hip;
  limb.knee.rotation.x = bend;
  limb.shoe.rotation.x = hip - bend + pitch;
}

const bump = (t, a, b, c, d) => smoothstep(t, a, b) * (1 - smoothstep(t, c, d));
function sampleGirl(t) {
  const approach = smoothstep(t, 0.22, 1.07);
  const pursue = clamp((t - chaseStart) / (6.12 - chaseStart), 0, 1);
  const stride = smoothstep(t, chaseStart - 0.05, chaseStart + 0.37);
  const approachStrength = bump(t, 0.20, 0.40, 0.80, 1.08);
  const windup = bump(t, 0.87, 1.11, 1.14, 1.28);
  const strike = bump(t, 1.14, kick, 1.34, 1.73);
  const gait = (t - chaseStart) * TAU * 2.32;
  const hips = 0.225 - 0.012 * windup + 0.004 * strike + stride * (0.012 + 0.009 * Math.cos(gait * 2));
  rig.position.set(-0.194 + 0.142 * approach + 0.017 * strike + 0.756 * pursue ** 1.10, ground + hips * actorScale, 0.102 + 0.040 * pursue);
  rig.rotation.set(0, 1.02 + 0.31 * approach + 0.12 * stride, 0);
  const fade = smoothstep(t, 0, 0.29) * (1 - smoothstep(t, dissolveEnd - 0.42, dissolveEnd));
  rig.scale.setScalar(actorScale * (0.001 + 0.999 * fade));
  torso.rotation.x = 0.10 + 0.20 * stride - 0.17 * windup + 0.10 * strike;
  torso.rotation.z = stride * Math.sin(gait) * 0.037;
  head.rotation.x = 0.12 * strike - 0.08 * stride;
  head.rotation.y = -0.12 + 0.15 * strike;
  ponytail.rotation.x = -0.08 + 0.30 * stride * Math.sin(gait * 2 + 1.0) + strike * 0.31;
  ponytail.rotation.z = Math.sin(gait) * 0.27 * stride;

  for (const limb of limbs) {
    const cycle = gait + (limb.side > 0 ? Math.PI : 0);
    const shortStep = (t - 0.20) * TAU * 2.8 + (limb.side > 0 ? Math.PI : 0);
    const swing = Math.sin(cycle);
    const lift = Math.max(0, Math.cos(cycle));
    const kickLeg = limb.side > 0;
    const footForward = 0.090 * swing * stride + 0.048 * Math.sin(shortStep) * approachStrength
      + (kickLeg ? -0.116 * windup + 0.142 * strike : 0.021 * windup - 0.013 * strike);
    const footLift = 0.062 * lift ** 1.5 * stride + 0.021 * Math.max(0, Math.cos(shortStep)) * approachStrength
      + (kickLeg ? 0.051 * windup + 0.082 * strike : 0);
    setFoot(limb, footForward, footLift, -0.39 * lift * stride + (kickLeg ? -0.15 * strike : 0), hips);
    limb.shoulder.rotation.set(0.10 + 0.61 * swing * stride + limb.side * 0.39 * strike
      + 0.29 * Math.sin(shortStep) * approachStrength, 0, limb.side * (0.14 + 0.13 * windup));
    limb.elbow.rotation.x = -0.33 - 0.94 * stride - 0.28 * strike;
  }
}

function sampleBall(t) {
  const travel = Math.max(0, t - kick);
  const x = 0.174 + 0.535 * (1 - Math.exp(-travel / 1.35));
  function hop(elapsed, length) {
    return 1.25 * elapsed * (length - elapsed);
  }
  let lift = 0;
  if (t >= kick && t < firstBounce) lift = hop(travel, firstBounce - kick);
  if (t >= firstBounce && t < secondBounce) lift = hop(t - firstBounce, secondBounce - firstBounce);
  ball.position.set(x, ground + ballRadius + lift, 0.095 + Math.max(0, x - 0.174) * 0.075);
  ball.rotation.set(0.12 * Math.sin((x - 0.174) * 7), 0, -(x - 0.174) / ballRadius);
  ball.scale.setScalar(0.001 + 0.999 * smoothstep(t, 0, 0.27) * (1 - smoothstep(t, 6.21, 6.70)));
}

const targets = [
  [rig, 'position'], [rig, 'quaternion'], [rig, 'scale'], [ball, 'position'], [ball, 'quaternion'], [ball, 'scale'],
  ...[torso, head, ponytail, ...limbs.flatMap(limb => [limb.hip, limb.knee, limb.shoe, limb.shoulder, limb.elbow])]
    .map(item => [item, 'quaternion']),
];
const frameCount = Math.ceil(duration * 36);
const times = [...new Set([
  ...Array.from({ length: frameCount + 1 }, (_, frame) => frame * duration / frameCount), kick, firstBounce, secondBounce,
])].sort((a, b) => a - b);
const values = targets.map(() => []);
const envelope = [];
const bounds = new THREE.Box3();
const movingBounds = new THREE.Box3();
times.forEach((t, frame) => {
  sampleGirl(t);
  sampleBall(t);
  targets.forEach(([item, field], i) => { values[i].push(...item[field].toArray()); });
  if (frame % 5 === 0 || frame === times.length - 1) {
    bounds.setFromObject(rig, true).union(movingBounds.setFromObject(ball, true));
    bounds.expandByScalar(0.012);
    envelope.push([...bounds.min.toArray(), ...bounds.max.toArray()].map(value => Number(value.toFixed(4))));
  }
});
root.userData.flightEnvelope = envelope;
const tracks = targets.map(([item, field], i) => {
  const Track = field === 'quaternion' ? THREE.QuaternionKeyframeTrack : THREE.VectorKeyframeTrack;
  return new Track(item.name + '.' + field, times, values[i]);
});
sampleGirl(0);
sampleBall(0);
const clip = new THREE.AnimationClip('KickAndChase', duration, tracks);
const result = await new GLTFExporter().parseAsync(root, { binary: true, animations: [clip] });
writeFileSync(new URL('../assets/kick-scene.glb', import.meta.url), Buffer.from(result));
