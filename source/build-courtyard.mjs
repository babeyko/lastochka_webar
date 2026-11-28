import { writeFileSync } from 'node:fs';

const THREE = await import('three').catch(() => import('../../../tools/vendor/three/package/build/three.module.js'));
const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js').catch(() =>
  import('../../../tools/vendor/three/package/examples/jsm/exporters/GLTFExporter.js'));

globalThis.FileReader = class {
  async readAsArrayBuffer(blob) { this.result = await blob.arrayBuffer(); this.onloadend(); }
};

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const TAU = Math.PI * 2;
const duration = 5.88;
const kick = 1.30;
const firstBounce = kick + 0.82;
const secondBounce = firstBounce + 0.54;
const chaseStart = secondBounce + 0.08;
const dissolveStart = 3.56;
const dissolveEnd = 4.29;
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
const rib = paint('Mustard seams', 0xcd801e);
const skin = paint('Warm skin', 0xe1ad8d);
const blush = paint('Cheek', 0xae7563);
const hair = paint('Chestnut hair', 0x47291e, 0.58);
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

// The profiles define a continuous surface for each piece of clothing.
function rings(rows, segments, sample, reverse = false) {
  const positions = [];
  const colors = [];
  const indices = [];
  rows.forEach((row, ring) => {
    for (let j = 0; j < segments; j++) {
      const [x, y, z, color] = sample(row, TAU * j / segments);
      positions.push(x, y, z);
      colors.push(color.r, color.g, color.b);
      if (!ring) continue;
      const a = (ring - 1) * segments + j;
      const b = (ring - 1) * segments + (j + 1) % segments;
      const c = ring * segments + j;
      const d = ring * segments + (j + 1) % segments;
      if (reverse) indices.push(a, c, b, b, c, d);
      else indices.push(a, b, c, b, d, c);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const fleeceTone = new THREE.Color(0xefad31);
const denimTone = new THREE.Color(0x263851);
const complexion = new THREE.Color(0xe8b394);
const cheekTint = new THREE.Color(0xc17f70);
const hairTone = new THREE.Color(0x58372a);
const sneakerTone = new THREE.Color(0xdb684e);
const material = (name, roughness) => new THREE.MeshStandardMaterial({ name, vertexColors: true, roughness });
const fleeceMaterial = material('Fleece with cloth shading', 0.93);
const denimMaterial = material('Denim with cloth shading', 0.94);
const faceMaterial = material('Face and complexion', 0.86);
const hairMaterial = material('Chestnut strands', 0.61);
const shoeMaterial = material('Sneaker fabric', 0.87);
const sclera = paint('Eye whites', 0xe7dfd4, 0.53);
const iris = paint('Brown iris', 0x533324, 0.46);
const lip = paint('Lip shade', 0xa86055, 0.83);
const lining = paint('Hood lining', 0x9f681f, 0.89);

function clothColor(tone, y, angle) {
  const fold = 0.045 * Math.sin(83 * y + 3.2 * Math.sin(angle * 2)) * Math.sin(angle * 3);
  const weave = 0.018 * Math.cos(190 * y + angle * 11);
  return tone.clone().multiplyScalar(0.96 + fold + weave);
}

function garment(parent, rows, tone, clothMaterial) {
  return mesh(parent, rings(rows, 40, ([y, rx, rz, cz], angle) => {
    const pressure = 1 + 0.035 * Math.sin(angle * 3 + y * 57) + 0.018 * Math.cos(angle * 6 - y * 30);
    return [rx * Math.sin(angle) * pressure, y, cz + rz * Math.cos(angle) * pressure, clothColor(tone, y, angle)];
  }), clothMaterial);
}

const torso = group(rig, 'Torso', 0, 0.012, 0);
garment(rig, [
  [-0.029, 0.035, 0.026, 0], [-0.020, 0.050, 0.037, 0], [-0.008, 0.056, 0.041, -0.004],
  [0.014, 0.054, 0.036, -0.001], [0.024, 0.046, 0.030, 0.002],
], denimTone, denimMaterial);
garment(torso, [
  [-0.006, 0.049, 0.034, 0.002], [-0.001, 0.055, 0.040, 0.002],
  [0.012, 0.053, 0.039, 0.003], [0.031, 0.060, 0.043, 0.003],
  [0.054, 0.058, 0.044, 0.006], [0.082, 0.055, 0.038, 0.003],
  [0.103, 0.060, 0.035, 0.001], [0.120, 0.054, 0.032, -0.003],
  [0.136, 0.031, 0.026, 0.002], [0.143, 0.021, 0.020, 0.007],
], fleeceTone, fleeceMaterial);
const hoodEdge = paint('Trim on the folded hood', 0x343947, 0.91);
const hoodStitch = paint('Hood seam', 0xab742c, 0.93);
const hoodProfile = [
  [0.059, 0.004, 0.001], [0.067, 0.017, 0.007], [0.077, 0.028, 0.012],
  [0.089, 0.035, 0.016], [0.100, 0.038, 0.016], [0.111, 0.037, 0.013],
  [0.121, 0.033, 0.009], [0.130, 0.024, 0.005], [0.135, 0.018, 0.001],
];

// The front of the folded hood meets the sweatshirt. Its rear follows the upper back.
function hoodPoint(y, width, fabricDepth, angle, detailLift = 0) {
  const front = Math.cos(angle);
  const x = width * Math.sin(angle);
  const shoulderWidth = lerp(0.061, 0.039, smoothstep(y, 0.110, 0.136));
  const backDepth = lerp(0.038, 0.026, smoothstep(y, 0.109, 0.135));
  const shirtBack = -backDepth * Math.sqrt(1 - (x / shoulderWidth) ** 2);
  const clothFold = 1 + 0.09 * Math.cos(angle * 3 + 73 * y);
  const z = shirtBack + 0.004 + front * (front > 0 ? 0.006 : fabricDepth * clothFold) - detailLift;
  return [x, y, z];
}

const foldedHood = rings(hoodProfile, 42, ([y, width, depth], angle) => {
  const color = clothColor(fleeceTone, y, angle).multiplyScalar(0.98 + 0.045 * Math.sin(3 * angle + 45 * y));
  return [...hoodPoint(y, width, depth, angle), color];
});
mesh(torso, foldedHood, fleeceMaterial);

function foldPath(offset) {
  return Array.from({ length: 21 }, (_, index) => {
    const t = index / 20;
    const y = 0.123 - 0.026 * Math.sin(Math.PI * t) + offset;
    const high = hoodProfile.findIndex(row => row[0] >= y);
    const low = hoodProfile[high - 1];
    const next = hoodProfile[high];
    const blend = (y - low[0]) / (next[0] - low[0]);
    return hoodPoint(y, lerp(low[1], next[1], blend), lerp(low[2], next[2], blend),
      Math.PI + (2 * t - 1) * 1.06, 0.0009);
  });
}

stroke(torso, hoodEdge, foldPath(0), 0.00145);
stroke(torso, hoodStitch, foldPath(-0.004), 0.00078);

stroke(torso, lining, [[-0.028, 0.129, 0.011], [-0.020, 0.119, 0.028],
  [0, 0.112, 0.034], [0.020, 0.120, 0.028], [0.028, 0.129, 0.011]], 0.0020);
oval(torso, skin, 0, 0.146, 0.007, 0.021, 0.025, 0.020);
for (const side of [-1, 1]) {
  stroke(torso, cream, [[side * 0.010, 0.121, 0.036], [side * 0.014, 0.101, 0.044],
    [side * 0.017, 0.085, 0.044]], 0.0011);
  stroke(torso, rib, [[side * 0.025, 0.050, 0.044], [side * 0.030, 0.038, 0.044],
    [side * 0.031, 0.030, 0.043]], 0.0012);
}

const head = group(torso, 'Head', 0, 0.178, 0.009);
const skull = [
  [-0.030, 0.003, 0.008, 0.015], [-0.026, 0.018, 0.016, 0.011],
  [-0.021, 0.029, 0.025, 0.007], [-0.013, 0.036, 0.032, 0.005],
  [-0.003, 0.042, 0.037, 0.004], [0.010, 0.047, 0.040, 0.003],
  [0.023, 0.047, 0.039, 0.002], [0.034, 0.045, 0.039, 0.001],
  [0.046, 0.044, 0.039, -0.002], [0.058, 0.041, 0.038, -0.005],
  [0.069, 0.034, 0.030, -0.007], [0.077, 0.022, 0.021, -0.008],
  [0.082, 0.004, 0.005, -0.008],
];
mesh(head, rings(skull, 60, ([y, rx, rz, cz], angle) => {
  const front = Math.max(0, Math.cos(angle));
  const side = Math.abs(Math.sin(angle));
  const cheek = Math.exp(-Math.pow((y - 0.008) / 0.012, 2)) * front * side;
  const contour = 0.0026 * front * side * Math.exp(-Math.pow((y - 0.012) / 0.017, 2));
  return [rx * Math.sin(angle), y, cz + (rz + contour) * Math.cos(angle),
    complexion.clone().lerp(cheekTint, 0.37 * cheek).multiplyScalar(0.975 + 0.018 * Math.sin(y * 94 + angle * 5))];
}), faceMaterial);

const scalpCenter = new THREE.Vector3(0, 0.030, -0.010);

function scalpPoint(azimuth, latitude, lift = 0) {
  const circle = Math.sin(latitude);
  const rear = smoothstep(-Math.cos(azimuth), 0.02, 0.84);
  const nape = rear * smoothstep(latitude, 1.63, 2.52);
  return new THREE.Vector3(
    (0.052 + lift + 0.004 * nape) * circle * Math.sin(azimuth),
    scalpCenter.y + (0.061 + lift) * Math.cos(latitude),
    scalpCenter.z + (0.055 + lift + 0.0035 * rear) * circle * Math.cos(azimuth) + 0.011 * nape,
  );
}

const hairline = [
  [1.041, -0.010], [1.026, -0.0051], [1.012, -0.0019],
  ...Array.from({ length: 41 }, (_, i) => [1 - i / 40, 0]),
];
mesh(head, rings(hairline, 96, ([distance, hem], azimuth) => {
  const direction = Math.cos(azimuth);
  const front = (1 + direction) / 2;
  const side = Math.abs(Math.sin(azimuth));
  const rear = smoothstep(-direction, 0.04, 0.91);
  const earNotch = Math.exp(-Math.pow((direction - 0.095) / 0.23, 2));
  const templePoint = Math.exp(-Math.pow((direction - 0.42) / 0.19, 2));
  const behindEar = Math.exp(-Math.pow((direction + 0.30) / 0.235, 2));
  const limit = 2.22 - 1.18 * front + 0.24 * rear - 0.235 * earNotch + 0.12 * templePoint + 0.20 * behindEar
    + 0.045 * (1 - rear) * side * Math.sin(azimuth);
  const latitude = Math.max(0.001, distance * limit);
  const flow = azimuth + 0.59 * Math.sin(latitude * 0.82) * Math.sin(azimuth);
  const strand = Math.cos(29 * flow + 3.4 * Math.sin(latitude * 2.1));
  const point = scalpPoint(azimuth, latitude, hem + 0.00075 * strand);
  const color = hairTone.clone().multiplyScalar(0.92 + 0.10 * strand + 0.056 * Math.cos(6 * flow) - 0.06 * rear);
  return [...point.toArray(), color];
}), hairMaterial);

function hairRibbon(parent, points, width, thickness, shade, outward) {
  const curve = new THREE.CatmullRomCurve3(points);
  const sections = Array.from({ length: 35 }, (_, i) => {
    const t = i / 34;
    const center = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const edge = new THREE.Vector3().crossVectors(outward(center), tangent).normalize();
    const normal = new THREE.Vector3().crossVectors(tangent, edge).normalize();
    const taper = 0.04 + (0.59 + 0.61 * Math.sin(Math.PI * t)) * (1 - t) ** 0.67;
    return [t, center, edge, normal, taper];
  });
  const geometry = rings(sections, 20, ([t, center, edge, normal, taper], angle) => {
    const strand = Math.cos(angle * 6 + 3.2 * t + 0.52 * Math.sin(t * Math.PI));
    const point = center.clone()
      .addScaledVector(edge, width * taper * Math.cos(angle))
      .addScaledVector(normal, thickness * taper * Math.sin(angle) * (1 + 0.075 * strand));
    const color = hairTone.clone().multiplyScalar(shade + 0.08 * strand + 0.045 * Math.sin(angle));
    return [...point.toArray(), color];
  });
  return mesh(parent, geometry, hairMaterial);
}

const scalpOut = point => point.clone().sub(scalpCenter);
function sweepOverScalp(angles, width, thickness, shade) {
  return hairRibbon(head, angles.map(([azimuth, latitude, lift]) => scalpPoint(azimuth, latitude, lift)),
    width, thickness, shade, scalpOut);
}

for (const side of [-1, 1]) {
  // These broader locks sweep back into the high tie and frame the exposed ear.
  sweepOverScalp([
    [side * 0.10, 0.70, 0], [side * 0.42, 0.75, 0.0033], [side * 0.84, 0.98, 0.0047],
    [side * 1.33, 1.26, 0.0033], [side * 1.80, 1.16, 0.0025],
    [side * 2.35, 1.10, 0.0008], [side * 3.04, 1.12, -0.0007],
  ], 0.010, 0.0040, side < 0 ? 1.12 : 1.06);
  sweepOverScalp([
    [side * 0.19, 0.53, 0], [side * 0.56, 0.64, 0.0023], [side * 1.01, 0.77, 0.0036],
    [side * 1.55, 0.88, 0.0030], [side * 2.15, 0.94, 0.0016], [side * 3.05, 1.06, -0.0008],
  ], 0.009, 0.0030, 1.04);
  // The hair from the neckline follows the rounded back of the skull into the band.
  sweepOverScalp([
    [side * 1.92, 1.86, 0], [side * 2.15, 2.02, 0.0016], [side * 2.43, 2.04, 0.0028],
    [side * 2.67, 1.89, 0.0025], [side * 2.86, 1.57, 0.0019], [side * 3.02, 1.13, 0],
  ], 0.0071, 0.0019, side < 0 ? 1.14 : 1.06);
  sweepOverScalp([
    [side * 1.77, 1.50, 0], [side * 2.00, 1.67, 0.0018], [side * 2.32, 1.75, 0.0026],
    [side * 2.60, 1.64, 0.0025], [side * 2.87, 1.35, 0.0017], [side * 3.04, 1.12, 0],
  ], 0.0066, 0.0017, side < 0 ? 1.10 : 1.03);
  sweepOverScalp([
    [side * 2.57, 1.58, -0.0010], [side * 2.37, 1.84, 0.0018],
    [side * 2.13, 2.04, 0.0024], [side * 1.93, 2.09, 0.0020],
    [side * 1.82, 2.06, 0.0007], [side * 1.74, 1.96, -0.0004],
  ], 0.0100, 0.0027, side < 0 ? 1.04 : 0.99);
}

hairRibbon(head, [
  [0.018, 0.067, 0.029], [0.011, 0.068, 0.046], [-0.004, 0.059, 0.054],
  [-0.007, 0.046, 0.053], [-0.006, 0.037, 0.047],
].map(point => new THREE.Vector3(...point)), 0.0095, 0.0032, 1.11, scalpOut);
hairRibbon(head, [
  [0.009, 0.068, 0.030], [-0.009, 0.068, 0.043], [-0.026, 0.054, 0.042],
  [-0.039, 0.043, 0.027], [-0.043, 0.024, 0.014],
].map(point => new THREE.Vector3(...point)), 0.0094, 0.0037, 1.04, scalpOut);

oval(head, skin, 0, 0.004, 0.042, 0.0067, 0.0080, 0.0078);
oval(head, skin, 0, 0.013, 0.042, 0.0039, 0.010, 0.0050);
stroke(head, lip, [[-0.0095, -0.008, 0.0395], [-0.003, -0.0095, 0.041],
  [0.005, -0.009, 0.041], [0.010, -0.007, 0.041]], 0.0010);
for (const side of [-1, 1]) {
  const ear = oval(head, skin, side * 0.044, 0.011, -0.004, 0.0067, 0.0118, 0.0071);
  ear.rotation.z = side * -0.19;
  oval(head, blush, side * 0.049, 0.011, -0.001, 0.0021, 0.0063, 0.0035);
  const cheekMark = oval(head, blush, side * 0.032, 0.006, 0.035, 0.0085, 0.0058, 0.0018);
  cheekMark.rotation.y = side * 0.67;
  const eye = group(head, 'Eye' + side, side * 0.020, 0.025, 0.0388);
  eye.rotation.y = side * 0.40;
  oval(eye, sclera, 0, 0, 0, 0.0085, 0.0053, 0.0034);
  oval(eye, iris, side * -0.0006, -0.0001, 0.0030, 0.0034, 0.0035, 0.00145);
  oval(eye, dark, side * -0.0006, -0.0001, 0.0041, 0.00185, 0.0021, 0.0007);
  oval(eye, cream, -0.0017, 0.00155, 0.0048, 0.00085, 0.0008, 0.0004);
  stroke(eye, hair, [[-0.0081, 0.0010, 0.001], [-0.0041, 0.0042, 0.0024],
    [0.0024, 0.00435, 0.0026], [0.0078, 0.0016, 0.001]], 0.00083);
  stroke(head, hair, [[side * 0.011, 0.0355, 0.041], [side * 0.018, 0.0385, 0.040],
    [side * 0.025, 0.0374, 0.0354], [side * 0.0285, 0.035, 0.0335]], 0.0014);
}

const ponytail = group(head, 'Ponytail', 0, 0.056, -0.059);
const bandMaterial = paint('Coral ponytail band', 0xe17b61, 0.85);
const band = mesh(ponytail, new THREE.CylinderGeometry(0.0109, 0.0121, 0.0134, 24), bandMaterial);
band.rotation.x = Math.PI / 2;
band.position.z = -0.007;
const bandSeam = mesh(ponytail, new THREE.TorusGeometry(0.0114, 0.0009, 8, 28), coral);
bandSeam.position.z = -0.0124;
const ponytailEnds = group(ponytail, 'PonytailEnds', 0, 0, 0);
const tailFacing = new THREE.Vector3(1, 0, 0);
function tailLock(parent, rows, width, depth, shade) {
  return hairRibbon(parent, rows.map(p => new THREE.Vector3(...p)), width, depth, shade, () => tailFacing);
}

tailLock(ponytailEnds, [
  [0.002, -0.001, -0.013], [-0.001, 0.004, -0.035], [-0.006, 0.004, -0.058],
  [-0.010, -0.012, -0.083], [-0.012, -0.032, -0.111], [-0.008, -0.024, -0.144],
  [-0.005, -0.030, -0.162],
], 0.030, 0.014, 0.97);
tailLock(ponytail, [
  [0.001, 0.003, -0.013], [-0.002, 0.017, -0.034], [-0.006, 0.023, -0.063],
  [-0.011, 0.015, -0.088], [-0.009, -0.003, -0.113], [-0.007, 0.004, -0.139],
], 0.020, 0.011, 1.14);
tailLock(ponytailEnds, [
  [0.000, -0.004, -0.015], [-0.003, -0.012, -0.032], [-0.008, -0.028, -0.053],
  [-0.010, -0.045, -0.072], [-0.008, -0.048, -0.100], [-0.006, -0.053, -0.117],
], 0.015, 0.009, 0.85);

function bone(parent, name, x, y, z) {
  const joint = new THREE.Bone();
  joint.name = name;
  joint.position.set(x, y, z);
  parent.add(joint);
  return joint;
}

function skinnedCloth(parent, upper, lower, hinge, rows, tone, clothMaterial) {
  const segments = 32;
  const geometry = rings(rows, segments, ([length, rx, rz, cz], angle) => {
    const wrinkle = 1 + 0.035 * Math.cos(93 * length + 3 * Math.sin(angle)) + 0.025 * Math.sin(angle * 5 + 35 * length);
    return [
      upper.position.x + Math.sin(angle) * rx * wrinkle,
      upper.position.y - length,
      upper.position.z + cz + Math.cos(angle) * rz * wrinkle,
      clothColor(tone, length, angle),
    ];
  }, true);
  const indices = [];
  const weights = [];
  for (const [length] of rows) {
    const lowerWeight = smoothstep(length, hinge - 0.024, hinge + 0.025);
    for (let j = 0; j < segments; j++) {
      indices.push(0, 1, 0, 0);
      weights.push(1 - lowerWeight, lowerWeight, 0, 0);
    }
  }
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  const item = new THREE.SkinnedMesh(geometry, clothMaterial);
  item.frustumCulled = false;
  parent.add(item);
  root.updateMatrixWorld(true);
  item.bind(new THREE.Skeleton([upper, lower]));
}

function makeSneaker(shoe) {
  const upper = [
    [-0.024, 0.001, 0.003, -0.010], [-0.018, 0.013, 0.010, -0.003],
    [-0.006, 0.016, 0.014, -0.001], [0.011, 0.018, 0.017, -0.002],
    [0.029, 0.020, 0.013, -0.004], [0.045, 0.019, 0.009, -0.007],
    [0.054, 0.014, 0.006, -0.009], [0.057, 0.002, 0.003, -0.010],
  ];
  const sneakerTip = new THREE.Color(0xe0d9c8);
  const upperMesh = rings(upper, 28, ([z, rx, ry, y], angle) => [
    rx * Math.sin(angle), y + ry * Math.cos(angle), z,
    sneakerTone.clone().lerp(sneakerTip, 0.93 * smoothstep(z, 0.046, 0.054))
      .multiplyScalar(0.93 + 0.10 * Math.max(0, Math.cos(angle))),
  ], true);
  mesh(shoe, upperMesh, shoeMaterial);
  mesh(shoe, rings(upper, 28, ([z, rx], angle) => [
    rx * 1.07 * Math.sin(angle), -0.021 + 0.0034 * Math.cos(angle), z,
    new THREE.Color(0xe0d9c8),
  ], true), shoeMaterial);
  oval(shoe, cream, 0, 0.013, 0.001, 0.014, 0.018, 0.014);
  for (let i = 0; i < 3; i++) {
    const z = 0.008 + i * 0.0085;
    stroke(shoe, cream, [[-0.009, 0.010, z - 0.002], [0, 0.014 - i * 0.001, z],
      [0.009, 0.010 - i * 0.001, z + 0.002]], 0.0009);
  }
}

const limbs = [-1, 1].map(side => {
  const suffix = side < 0 ? 'Left' : 'Right';
  const hip = bone(rig, 'Hip' + suffix, side * 0.030, 0, 0);
  const knee = bone(hip, 'Knee' + suffix, 0, -upperLeg, 0);
  skinnedCloth(rig, hip, knee, upperLeg, [
    [-0.020, 0.025, 0.028, -0.003], [-0.003, 0.030, 0.031, 0],
    [0.021, 0.028, 0.030, -0.001], [0.046, 0.025, 0.027, -0.001],
    [0.076, 0.025, 0.028, 0.001], [0.096, 0.024, 0.027, 0.002],
    [0.113, 0.025, 0.026, 0.003], [0.128, 0.024, 0.028, 0.003],
    [0.149, 0.025, 0.027, 0.002], [0.173, 0.024, 0.027, 0.001],
    [0.189, 0.024, 0.023, 0.002], [0.200, 0.024, 0.023, 0.002],
  ], denimTone, denimMaterial);
  const shoe = group(knee, 'Shoe' + suffix, 0, -lowerLeg, 0);
  makeSneaker(shoe);

  const shoulder = bone(torso, 'Shoulder' + suffix, side * 0.052, 0.109, 0);
  const elbow = bone(shoulder, 'Elbow' + suffix, 0, -0.057, 0);
  skinnedCloth(torso, shoulder, elbow, 0.057, [
    [-0.015, 0.017, 0.018, 0], [-0.005, 0.021, 0.021, 0],
    [0.010, 0.021, 0.021, 0], [0.030, 0.019, 0.020, 0.002],
    [0.048, 0.017, 0.018, 0.003], [0.062, 0.017, 0.019, 0.004],
    [0.079, 0.017, 0.018, 0.003], [0.096, 0.015, 0.015, 0.002],
    [0.106, 0.016, 0.017, 0.002], [0.114, 0.014, 0.015, 0.002],
  ], fleeceTone, fleeceMaterial);
  oval(elbow, skin, 0, -0.066, 0.002, 0.012, 0.016, 0.010);
  oval(elbow, skin, side * -0.006, -0.065, 0.008, 0.005, 0.009, 0.006);
  stroke(elbow, blush, [[-0.007, -0.071, 0.010], [0, -0.074, 0.012], [0.006, -0.073, 0.010]], 0.0006);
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
const stridePeriod = 0.64;
const stanceFraction = 0.31;
const runSpeed = 0.61;
const accelerationTime = 0.25;
const runOriginX = -0.052;
const soleHeight = 0.024;
const heel = -0.023;
const toe = 0.055;
const landingReach = 0.071;
const landingPitch = -0.19;
const takeoffPitch = 0.64;

function poseCurve(keys, ending) {
  const phases = Float64Array.from(keys, ([phase]) => phase);
  const poses = Float64Array.from(keys.flatMap(([, ...pose]) => pose));
  const curve = new THREE.CubicInterpolant(phases, poses, keys[0].length - 1);
  curve.settings = { endingStart: ending, endingEnd: ending };
  return curve;
}

// Sagittal joint angles sampled from Running_B, KayKit Adventurers (CC0).
// Source: https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0/tree/672074b73ba276876a19e8816ecdc5241817ab47
// Source frame, thigh pitch, knee flexion, foot-to-toe pitch, elbow flexion (degrees).
// The source has short shins and a steep foot bone; retarget to the girl's proportions below.
const runningB = poseCurve([
  [0, -47, 25, -6, -5],
  [1, -40, 32, 5, -7],
  [2, -23, 27, 26, -16],
  [3, -11, 27, 46, -39],
  [4, -7, 42, 57, -88],
  [5, 0, 51, 65, -128],
  [6, 5, 63, 77, -142],
  [7, 2, 83, 98, -138],
  [8, -3, 95, 121, -127],
  [9, -3, 96, 140, -117],
  [10, 3, 92, 151, -113],
  [11, 7, 86, 157, -110],
  [12, 9, 85, 159, -110],
  [13, 5, 93, 157, -115],
  [14, -5, 108, 150, -122],
  [15, -18, 125, 139, -130],
  [16, -32, 137, 120, -138],
  [17, -46, 135, 98, -143],
  [18, -55, 117, 76, -142],
  [19, -58, 94, 61, -119],
  [20, -59, 77, 48, -75],
  [21, -60, 71, 33, -43],
  [22, -57, 59, 15, -21],
  [23, -51, 39, 1, -9],
  [24, -47, 25, -6, -5],
], THREE.WrapAroundEnding);

function runX(time) {
  const elapsed = Math.max(0, time - chaseStart);
  const u = Math.min(elapsed / accelerationTime, 1);
  // Integral of eased acceleration, followed by constant forward speed.
  return runOriginX + runSpeed * (accelerationTime * (u ** 3 - 0.5 * u ** 4)
    + Math.max(0, elapsed - accelerationTime));
}

function footOnFloor(flatAnkleX, pitch, pivot) {
  const cos = Math.cos(pitch);
  const sin = Math.sin(pitch);
  return {
    x: flatAnkleX + actorScale * (pivot * (1 - cos) + soleHeight * sin),
    y: soleHeight * cos + pivot * sin,
  };
}

function stancePose(touchdown, progress) {
  const pitch = landingPitch * (1 - smoothstep(progress, 0, 0.32))
    + takeoffPitch * smoothstep(progress, 0.44, 1);
  const anchor = runX(touchdown) + actorScale * landingReach;
  const ankle = footOnFloor(anchor, pitch, pitch < 0 ? heel : toe);
  const forward = (ankle.x - runX(touchdown + progress * stanceFraction * stridePeriod)) / actorScale;
  const bend = THREE.MathUtils.degToRad(18 + 17 * Math.sin(Math.PI * progress) ** 2);
  const reachSq = upperLeg ** 2 + lowerLeg ** 2 + 2 * upperLeg * lowerLeg * Math.cos(bend);
  return { x: ankle.x, y: ankle.y, pitch, height: ankle.y + Math.sqrt(Math.max(0, reachSq - forward ** 2)) };
}

function pelvisHeight(time, cycle) {
  const phase = THREE.MathUtils.euclideanModulo(cycle, 0.5);
  const contact = time - phase * stridePeriod;
  if (phase <= stanceFraction) return stancePose(contact, phase / stanceFraction).height;
  const u = (phase - stanceFraction) / (0.5 - stanceFraction);
  const off = stancePose(contact, 1).height;
  const next = stancePose(contact + stridePeriod / 2, 0).height;
  return lerp(off, next, u) + 0.012 * 4 * u * (1 - u);
}

function strideForFoot(time, side, hips) {
  const phase = THREE.MathUtils.euclideanModulo((time - chaseStart) / stridePeriod + (side > 0 ? 0.5 : 0), 1);
  const touchdown = time - phase * stridePeriod;
  const [thigh, knee, shoe, elbow] = runningB.evaluate(phase * 24);
  const rad = THREE.MathUtils.degToRad;
  const rootX = runX(time);
  let x, y, pitch;
  if (phase <= stanceFraction) {
    ({ x, y, pitch } = stancePose(touchdown, phase / stanceFraction));
  } else {
    const u = (phase - stanceFraction) / (1 - stanceFraction);
    // Recover the heel behind the hip, then open the knee before the next contact.
    const hipAngle = rad(thigh * 0.86 + 8);
    const shinAngle = hipAngle + rad(knee * 0.76);
    const swingX = rootX - actorScale * (upperLeg * Math.sin(hipAngle) + lowerLeg * Math.sin(shinAngle));
    const swingY = hips - upperLeg * Math.cos(hipAngle) - lowerLeg * Math.cos(shinAngle);
    const swingPitch = rad(clamp((shoe - 46) * 0.62, -18, 65));
    const releasing = u < 0.5;
    const edge = releasing ? stancePose(touchdown, 1) : stancePose(touchdown + stridePeriod, 0);
    const weight = releasing ? smoothstep(u, 0, 0.28) : 1 - smoothstep(u, 0.70, 1);
    pitch = lerp(edge.pitch, swingPitch, weight);
    x = lerp(edge.x, swingX, weight);
    const floor = footOnFloor(0, pitch, pitch < 0 ? heel : toe).y;
    y = Math.max(floor, lerp(edge.y, swingY, weight)) + 0.009 * Math.sin(Math.PI * u) ** 2;
  }
  return { phase, thigh, elbow, forward: (x - rootX) / actorScale, lift: y - soleHeight, pitch };
}

function sampleGirl(t) {
  const approach = smoothstep(t, 0.22, 1.07);
  const stride = smoothstep(t, chaseStart, chaseStart + 0.20);
  const facingRun = smoothstep(t, chaseStart - 0.22, chaseStart + 0.08);
  const approachStrength = bump(t, 0.20, 0.40, 0.80, 1.08);
  const windup = bump(t, 0.87, 1.11, 1.14, 1.28);
  const strike = bump(t, 1.14, kick, 1.34, 1.73);
  const cycle = (t - chaseStart) / stridePeriod;
  const gait = cycle * TAU;
  const rootX = -0.194 + 0.142 * approach + 0.017 * strike + runX(t) - runOriginX;
  const runHips = pelvisHeight(t, cycle);
  const feet = limbs.map(limb => strideForFoot(t, limb.side, runHips));
  const runLean = 0.18 + 0.06 * (1 - smoothstep(t, chaseStart, chaseStart + accelerationTime))
    + 0.025 * Math.sin(gait * 2);
  const hips = lerp(0.225 - 0.012 * windup + 0.004 * strike, runHips, stride);
  rig.position.set(rootX, ground + hips * actorScale, 0.102);
  rig.rotation.set(0, lerp(1.06 + 0.27 * approach, Math.PI / 2, facingRun), 0);
  const fade = smoothstep(t, 0, 0.29) * (1 - smoothstep(t, dissolveEnd - 0.07, dissolveEnd));
  rig.scale.setScalar(actorScale * (0.001 + 0.999 * fade));
  torso.rotation.set(lerp(0.10, runLean, stride) - 0.17 * windup + 0.10 * strike,
    -0.12 * stride * Math.cos(gait), 0.025 * stride * Math.sin(gait - 0.44));
  head.rotation.x = 0.12 * strike - stride * (0.11 + 0.70 * (runLean - 0.32));
  head.rotation.y = -0.23 + 0.18 * strike + stride * (0.10 - 0.06 * Math.sin(gait));
  ponytail.rotation.x = 0.02 + stride * (0.10 + 0.12 * Math.sin(gait * 2 - 0.83)) + strike * 0.16;
  ponytail.rotation.z = Math.sin(gait - 0.65) * 0.14 * stride;
  ponytailEnds.rotation.x = 0.13 * stride * Math.sin(gait * 2 - 2.08) + 0.07 * strike;

  for (const [i, limb] of limbs.entries()) {
    const run = feet[i];
    const shortStep = (t - 0.20) * TAU * 2.8 + (limb.side > 0 ? Math.PI : 0);
    const kickLeg = limb.side > 0;
    const readyForward = 0.048 * Math.sin(shortStep) * approachStrength
      + (kickLeg ? -0.116 * windup + 0.142 * strike : 0.021 * windup - 0.013 * strike);
    const readyLift = 0.021 * Math.max(0, Math.cos(shortStep)) * approachStrength
      + (kickLeg ? 0.051 * windup + 0.082 * strike : 0);
    setFoot(limb, lerp(readyForward, run.forward, stride), lerp(readyLift, run.lift, stride),
      lerp(kickLeg ? -0.15 * strike : 0, run.pitch, stride), hips);
    const armSwing = THREE.MathUtils.degToRad((feet[1 - i].thigh - run.thigh) * 0.65) - runLean;
    const elbowBend = THREE.MathUtils.degToRad(-62 + 0.29 * run.elbow);
    limb.shoulder.rotation.set(lerp(0.10 + 0.29 * Math.sin(shortStep) * approachStrength
      + limb.side * 0.39 * strike, armSwing, stride),
    limb.side * 0.05 * stride, limb.side * (0.14 + 0.13 * windup + 0.03 * stride));
    limb.elbow.rotation.x = lerp(-0.33 - 0.28 * strike, elbowBend, stride);
  }
}
function sampleBall(t) {
  const travel = Math.max(0, t - kick);
  const x = 0.174 + 0.553 * (1 - Math.exp(-travel / 1.10))
    + 0.056 * smoothstep(t, secondBounce, 4.35);
  function hop(elapsed, length) {
    return 1.25 * elapsed * (length - elapsed);
  }
  let lift = 0;
  if (t >= kick && t < firstBounce) lift = hop(travel, firstBounce - kick);
  if (t >= firstBounce && t < secondBounce) lift = hop(t - firstBounce, secondBounce - firstBounce);
  ball.position.set(x, ground + ballRadius + lift, 0.095 + Math.max(0, x - 0.174) * 0.075);
  ball.rotation.set(0.12 * Math.sin((x - 0.174) * 7), 0, -(x - 0.174) / ballRadius);
  ball.scale.setScalar(0.001 + 0.999 * smoothstep(t, 0, 0.27) * (1 - smoothstep(t, dissolveEnd + 0.14, dissolveEnd + 0.66)));
}

const targets = [
  [rig, 'position'], [rig, 'quaternion'], [rig, 'scale'], [ball, 'position'], [ball, 'quaternion'], [ball, 'scale'],
  ...[torso, head, ponytail, ponytailEnds, ...limbs.flatMap(limb => [limb.hip, limb.knee, limb.shoe, limb.shoulder, limb.elbow])]
    .map(item => [item, 'quaternion']),
];
const frameCount = Math.ceil(duration * 60);
const footfalls = [];
for (let contact = chaseStart; contact < dissolveEnd; contact += stridePeriod / 2) {
  footfalls.push(contact, contact + stridePeriod * stanceFraction);
}
const times = [...new Set([
  ...Array.from({ length: frameCount + 1 }, (_, frame) => frame * duration / frameCount), kick, firstBounce, secondBounce,
  ...footfalls,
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
    root.updateMatrixWorld(true);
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
