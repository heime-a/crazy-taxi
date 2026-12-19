/**
 * Sunny San Francisco-inspired 3D Open City for CRAZY TAXI (Three.js)
 *
 * Authentic 1999 Sega NAOMI Arcade visual aesthetic:
 * - Painted 360° California cobalt sky dome with sunlit cumulus clouds & coastal hills
 * - High-resolution weathered asphalt avenues with tire wear tracks, double solid yellow
 *   centerlines, dashed white lanes, concrete sidewalks, crosswalks, medians & SF cable car rails
 * - Multi-frond California palm trees, lush park canopies, wrought-iron fences & hedges
 * - Detailed 1999 arcade architecture (Victorian hills, downtown glass towers, retail storefronts,
 *   striped awnings, retro roadside pylon signs, curved-arm streetlights & Golden Gate Bridge)
 */

export const CITY_HALF = 285;
export const ROAD_COORDS = [-240, -160, -80, 0, 80, 160, 240];
export const ROAD_WIDTH = 22;
export const SIDEWALK_WIDTH = 4.5;
export const WATER_Z = 278;
export const PIER_HALF_W = 14;
export const PIER_END_Z = 334;

// Dedicated arcade jump ramps placed on wide avenues
export const JUMP_RAMPS = [
  { x: 0, z: 120, dirZ: -1, width: 10, length: 16, height: 3.6 },
  { x: -160, z: 40, dirZ: -1, width: 10, length: 16, height: 3.8 },
  { x: 160, z: -40, dirZ: 1, width: 10, length: 16, height: 3.6 },
  { x: 0, z: 312, dirZ: -1, width: 10, length: 14, height: 3.2 } // Pier return ramp
];

// 10 Iconic Crazy Taxi-style Landmarks positioned cleanly along avenues
export const LANDMARKS = [
  { id: 'pizza',    name: 'PIZZA PARLOR',    x: -160, z: 120,  dropX: -145, dropZ: 120,  color: 0xe63946, accent: 0xfff1d0, blockX: -120, blockZ: 120 },
  { id: 'burger',   name: 'BURGER JOINT',    x: 80,   z: 160,  dropX: 95,   dropZ: 160,  color: 0xf77f00, accent: 0xfcbf49, blockX: 120,  blockZ: 120 },
  { id: 'mall',     name: 'DOWNTOWN MALL',   x: 0,    z: 0,    dropX: 14,   dropZ: 0,    color: 0x2563eb, accent: 0xe0fbfc, blockX: 40,   blockZ: 40  },
  { id: 'stadium',  name: 'BASEBALL PARK',   x: 240,  z: 40,   dropX: 225,  dropZ: 40,   color: 0x1e8449, accent: 0xf4a261, blockX: 200,  blockZ: 40  },
  { id: 'church',   name: 'HILLTOP CHURCH',  x: -80,  z: -240, dropX: -80,  dropZ: -226, color: 0xf1ece1, accent: 0xd90429, blockX: -120, blockZ: -200 },
  { id: 'cable',    name: 'CABLE CAR DEPOT', x: -240, z: -160, dropX: -225, dropZ: -160, color: 0xb91c1c, accent: 0xf7b801, blockX: -200, blockZ: -120 },
  { id: 'station',  name: 'TRAIN STATION',   x: 160,  z: -160, dropX: 160,  dropZ: -145, color: 0x6d28d9, accent: 0xffbe0b, blockX: 200,  blockZ: -120 },
  { id: 'pier',     name: 'SEASIDE PIER',    x: 0,    z: 298,  dropX: 0,    dropZ: 294,  color: 0x0284c7, accent: 0xffea00, blockX: 0,    blockZ: 318 },
  { id: 'beach',    name: 'WEST SIDE BEACH', x: -160, z: 240,  dropX: -160, dropZ: 248,  color: 0xe11d48, accent: 0xffbe0b, blockX: -200, blockZ: 200 },
  { id: 'tower',    name: 'SKYLINE TOWER',   x: 80,   z: -80,  dropX: 95,   dropZ: -80,  color: 0x0d9488, accent: 0xffffff, blockX: 120,  blockZ: -40 }
];

/**
 * Smooth analytical San Francisco hills heightfield.
 * Flat near the waterfront/pier (z >= 140), rolling steep hills to the north (z < 60),
 * plus crisp jump ramps.
 */
export function getGroundHeight(x, z) {
  // Seaside Pier deck stays level above the ocean
  if (z >= 246 && Math.abs(x) <= PIER_HALF_W + 1.5 && z <= PIER_END_Z + 2) {
    let pierH = 2.0;
    const r = JUMP_RAMPS[3];
    if (Math.abs(x - r.x) <= r.width * 0.5 && Math.abs(z - r.z) <= r.length * 0.5) {
      const t = (r.z + r.length * 0.5 - z) / r.length;
      pierH += Math.max(0, Math.min(1, t)) * r.height;
    }
    return pierH;
  }

  // Smooth blend from flat coastal strip (z >= 130) into steep San Francisco hills (z <= -60)
  const northFactor = Math.max(0, Math.min(1, (130 - z) / 210));
  const smoothNorth = northFactor * northFactor * (3 - 2 * northFactor);

  // Classic roller-coaster SF ridges (both E-W waves and N-S hill climb!)
  const bigClimb = smoothNorth * 15.5;
  const hillWaves =
    Math.sin(x * 0.019 + 0.4) * Math.cos(z * 0.022) * 5.2 * smoothNorth +
    Math.sin((z + 40) * 0.036) * 3.4 * smoothNorth +
    Math.cos((x - 60) * 0.026) * 2.2 * smoothNorth;

  // Gentle dip down toward the sandy beach right at the shoreline
  let beachSlope = 0;
  if (z > 250) {
    beachSlope = -Math.min(2.6, (z - 250) * 0.075);
  }

  let h = Math.max(-2.2, bigClimb + hillWaves + beachSlope);

  // Add jump ramp elevations on avenues
  for (let i = 0; i < 3; i++) {
    const r = JUMP_RAMPS[i];
    if (Math.abs(x - r.x) <= r.width * 0.5 && Math.abs(z - r.z) <= r.length * 0.5) {
      const t = r.dirZ < 0
        ? (r.z + r.length * 0.5 - z) / r.length
        : (z - (r.z - r.length * 0.5)) / r.length;
      h += Math.max(0, Math.min(1, t)) * r.height;
    }
  }

  return h;
}

/**
 * Compute surface normal at (x, z) via finite differences for accurate car pitch & roll.
 */
export function getGroundNormal(x, z) {
  const e = 0.9;
  const hL = getGroundHeight(x - e, z);
  const hR = getGroundHeight(x + e, z);
  const hD = getGroundHeight(x, z - e);
  const hU = getGroundHeight(x, z + e);
  const nx = hL - hR;
  const ny = 2 * e;
  const nz = hD - hU;
  const len = Math.hypot(nx, ny, nz) || 1;
  return { x: nx / len, y: ny / len, z: nz / len };
}

/**
 * Returns true if (x, z) lies on a paved road avenue or the seaside pier.
 */
export function isOnRoad(x, z) {
  if (z >= 246 && z <= PIER_END_Z && Math.abs(x) <= PIER_HALF_W) return true;
  if (z > WATER_Z - 14) return false;
  const halfR = ROAD_WIDTH * 0.5;
  for (let i = 0; i < ROAD_COORDS.length; i++) {
    if (Math.abs(x - ROAD_COORDS[i]) <= halfR) return true;
    if (Math.abs(z - ROAD_COORDS[i]) <= halfR) return true;
  }
  return false;
}

/**
 * Deterministic PRNG so city layout & buildings are identical every run.
 */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generate pure logical city data (building colliders, landmark footprints, traffic routes,
 * passenger spawn points, knockable props). Usable headlessly in Node tests too!
 */
export function generateCityData() {
  const rng = mulberry32(199910);
  const buildings = [];
  const props = [];
  const trees = [];

  const blockCenters = [-200, -120, -40, 40, 120, 200];
  const landmarkMap = new Map();
  for (const lm of LANDMARKS) {
    landmarkMap.set(`${lm.blockX},${lm.blockZ}`, lm);
  }

  // Sun-baked 1999 San Francisco / West Coast arcade building palette
  const buildingPalette = [
    0xd8c3a5, 0xc8a98a, 0xe8d8c3, 0xb8c4cc,
    0xd48c6a, 0xc47d5a, 0x9bb0bf, 0xe0c896,
    0xbfd0d6, 0xc9b79c, 0xd6a57c, 0xdedbd2,
    0xa5b8c6, 0xd29c82, 0xc2b29b, 0xe4d5b7
  ];

  const awningColors = [0xd62828, 0x1d4ed8, 0x15803d, 0xd97706, 0x9f1239, 0x0f766e];

  for (let bxIdx = 0; bxIdx < blockCenters.length; bxIdx++) {
    for (let bzIdx = 0; bzIdx < blockCenters.length; bzIdx++) {
      const cx = blockCenters[bxIdx];
      const cz = blockCenters[bzIdx];
      const lm = landmarkMap.get(`${cx},${cz}`);

      if (lm) {
        const w = lm.id === 'stadium' ? 44 : (lm.id === 'mall' ? 42 : 34);
        const d = lm.id === 'stadium' ? 44 : (lm.id === 'mall' ? 42 : 34);
        const h = lm.id === 'tower' ? 68
          : lm.id === 'mall' ? 24
          : lm.id === 'church' ? 32
          : lm.id === 'stadium' ? 18
          : 16;
        buildings.push({
          x: cx, z: cz, w, d, h,
          color: lm.color,
          accent: lm.accent,
          style: 'landmark',
          awningColor: lm.color,
          landmark: lm
        });
      } else {
        const isNorthHills = cz <= -80;
        const isDowntown = Math.abs(cx) <= 120 && Math.abs(cz) <= 120;
        const subOffsets = [
          [-12, -12], [12, -12], [-12, 12], [12, 12]
        ];
        for (let s = 0; s < subOffsets.length; s++) {
          const ox = subOffsets[s][0];
          const oz = subOffsets[s][1];
          const w = 18 + rng() * 4;
          const d = 18 + rng() * 4;
          const h = isDowntown
            ? 24 + rng() * 44
            : isNorthHills
              ? 11 + rng() * 14
              : 13 + rng() * 20;
          const color = buildingPalette[Math.floor(rng() * buildingPalette.length)];
          const style = isDowntown
            ? (rng() < 0.55 ? 'tower' : 'retail')
            : isNorthHills
              ? (rng() < 0.7 ? 'victorian' : 'brick')
              : (rng() < 0.6 ? 'retail' : 'brick');
          buildings.push({
            x: cx + ox,
            z: cz + oz,
            w, d, h,
            color,
            accent: 0xffffff,
            style,
            awningColor: awningColors[Math.floor(rng() * awningColors.length)],
            isVictorian: isNorthHills,
            landmark: null
          });
        }
      }

      // Rich California palm trees & lush leafy boulevard trees lining sidewalks!
      const cornerOffsets = [[-25.5, -25.5], [25.5, -25.5], [-25.5, 25.5], [25.5, 25.5], [0, -25.5], [0, 25.5], [-25.5, 0], [25.5, 0]];
      for (let c = 0; c < cornerOffsets.length; c++) {
        const prob = c < 4 ? 0.68 : 0.36;
        if (rng() < prob) {
          const isPalm = cz >= -40 ? rng() < 0.78 : rng() < 0.42;
          trees.push({
            x: cx + cornerOffsets[c][0],
            z: cz + cornerOffsets[c][1],
            height: isPalm ? (10.5 + rng() * 5.0) : (6.8 + rng() * 3.4),
            palm: isPalm,
            rot: rng() * Math.PI * 2
          });
        }
      }

      // Knockable arcade props along curbs (cones, crates, hydrants)
      if (rng() < 0.75) {
        const side = rng() < 0.5 ? -26.5 : 26.5;
        const kind = rng() < 0.45 ? 'cone' : (rng() < 0.8 ? 'crate' : 'hydrant');
        props.push({
          x: cx + side,
          z: cz + (rng() - 0.5) * 32,
          kind,
          vx: 0, vy: 0, vz: 0,
          rx: 0, ry: 0, rz: 0,
          vrx: 0, vry: 0, vrz: 0,
          knocked: false
        });
      }
    }
  }

  // Iconic California Palm-Lined West Side Beach Boardwalk!
  for (let x = -256; x <= 256; x += 20) {
    if (Math.abs(x) < PIER_HALF_W + 9) continue;
    trees.push({ x, z: 254, height: 11.5 + rng() * 4.5, palm: true, rot: rng() * Math.PI * 2 });
    if (Math.abs(x) % 40 < 20) {
      props.push({
        x: x + 7,
        z: 267 + (rng() - 0.5) * 5,
        kind: 'umbrella',
        color: [0xe63946, 0xffbe0b, 0x0096c7, 0x2a9d8f][Math.floor(rng() * 4)],
        vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0, rz: 0,
        vrx: 0, vry: 0, vrz: 0,
        knocked: false
      });
    }
  }

  // Clean passenger spawn spots along sidewalks (never inside buildings or water!)
  const passengerSpots = [];
  for (let i = 0; i < ROAD_COORDS.length; i++) {
    const r = ROAD_COORDS[i];
    for (let j = 0; j < blockCenters.length; j++) {
      const b = blockCenters[j];
      passengerSpots.push({ x: r + 12.2, z: b });
      passengerSpots.push({ x: r - 12.2, z: b });
      if (r < 240) {
        passengerSpots.push({ x: b, z: r + 12.2 });
        passengerSpots.push({ x: b, z: r - 12.2 });
      }
    }
  }
  passengerSpots.push({ x: -10, z: 262 });
  passengerSpots.push({ x: 10, z: 276 });

  return { buildings, props, trees, passengerSpots, landmarks: LANDMARKS };
}

/**
 * Smooth circle-vs-AABB building collision resolution (slides cleanly along walls!).
 */
export function resolveBuildingCollision(x, z, radius, buildings) {
  let outX = x;
  let outZ = z;
  let hit = false;
  let normalX = 0;
  let normalZ = 0;

  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    const halfW = b.w * 0.5;
    const halfD = b.d * 0.5;
    const closestX = Math.max(b.x - halfW, Math.min(outX, b.x + halfW));
    const closestZ = Math.max(b.z - halfD, Math.min(outZ, b.z + halfD));
    const dx = outX - closestX;
    const dz = outZ - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      hit = true;
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = radius - dist;
        const nx = dx / dist;
        const nz = dz / dist;
        outX += nx * push;
        outZ += nz * push;
        normalX = nx;
        normalZ = nz;
      } else {
        const penX = halfW + radius - Math.abs(outX - b.x);
        const penZ = halfD + radius - Math.abs(outZ - b.z);
        if (penX < penZ) {
          const sx = outX >= b.x ? 1 : -1;
          outX = b.x + sx * (halfW + radius);
          normalX = sx;
        } else {
          const sz = outZ >= b.z ? 1 : -1;
          outZ = b.z + sz * (halfD + radius);
          normalZ = sz;
        }
      }
    }
  }

  return { x: outX, z: outZ, hit, normalX, normalZ };
}

// -----------------------------------------------------------------------------
// Procedural 1999 Sega NAOMI Arcade Canvas Textures
// -----------------------------------------------------------------------------

/**
 * Iconic 1999 Crazy Taxi cobalt California sky with sweeping sunlit cumulus cloud bands!
 */
function createSkyDomeTexture(THREE) {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Rich royal-cobalt California arcade sky gradient (matching NAOMI arcade footage!)
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  skyGrad.addColorStop(0.0, '#184fb8');
  skyGrad.addColorStop(0.28, '#286be0');
  skyGrad.addColorStop(0.55, '#4b8cf0');
  skyGrad.addColorStop(0.80, '#85bdf9');
  skyGrad.addColorStop(0.95, '#c6e2ff');
  skyGrad.addColorStop(1.0, '#dceeff');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Lower hemisphere warm horizon reflection
  ctx.fillStyle = '#9ec7f0';
  ctx.fillRect(0, h * 0.62, w, h * 0.38);

  // Layered painterly sunlit California cumulus cloud banks!
  const rng = mulberry32(421999);
  function paintCloudCluster(cx, cy, rx, ry, puffCount, alpha) {
    // Cool lavender-blue cloud undersides first
    for (let i = 0; i < puffCount; i++) {
      const px = cx + (rng() - 0.5) * rx * 1.9;
      const py = cy + ry * 0.25 + (rng() - 0.35) * ry * 0.7;
      const pr = (0.35 + rng() * 0.55) * ry;
      const grad = ctx.createRadialGradient(px, py, pr * 0.1, px, py, pr);
      grad.addColorStop(0, `rgba(148, 178, 224, ${alpha * 0.65})`);
      grad.addColorStop(0.65, `rgba(168, 196, 236, ${alpha * 0.35})`);
      grad.addColorStop(1, 'rgba(168, 196, 236, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(px, py, pr * 1.5, pr * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Bright sunlit white puffy tops
    for (let i = 0; i < puffCount + 3; i++) {
      const px = cx + (rng() - 0.5) * rx * 1.75;
      const py = cy - ry * 0.12 + (rng() - 0.5) * ry * 0.8;
      const pr = (0.35 + rng() * 0.6) * ry;
      const grad = ctx.createRadialGradient(px, py - pr * 0.15, pr * 0.1, px, py, pr);
      grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
      grad.addColorStop(0.55, `rgba(242, 248, 255, ${alpha * 0.78})`);
      grad.addColorStop(1, 'rgba(235, 245, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(px, py, pr * 1.45, pr * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Sweeping high wisps + thick horizon cumulus bands (wrapped smoothly around 360°)
  for (let i = 0; i < 24; i++) {
    const cx = rng() * w;
    const cy = h * (0.20 + rng() * 0.34);
    const rx = 55 + rng() * 110;
    const ry = 18 + rng() * 34;
    const alpha = 0.52 + rng() * 0.40;
    paintCloudCluster(cx, cy, rx, ry, 7, alpha);
    // Wrap seam cleanly across x=0 / x=w
    if (cx < 180) paintCloudCluster(cx + w, cy, rx, ry, 5, alpha);
    if (cx > w - 180) paintCloudCluster(cx - w, cy, rx, ry, 5, alpha);
  }

  // Soft sunlit coastal haze band right along horizon
  const haze = ctx.createLinearGradient(0, h * 0.46, 0, h * 0.61);
  haze.addColorStop(0, 'rgba(220, 238, 255, 0)');
  haze.addColorStop(0.75, 'rgba(218, 236, 255, 0.55)');
  haze.addColorStop(1, 'rgba(205, 228, 252, 0.85)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, h * 0.46, w, h * 0.16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

/**
 * Base terrain ground texture (parks, plazas, beach sand, underlying city concrete).
 */
function createTerrainCanvasTexture(THREE) {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(991999);

  // Sun-weathered warm light-grey San Francisco concrete base
  ctx.fillStyle = '#c4c2ba';
  ctx.fillRect(0, 0, size, size);

  // Subtle concrete/plaza speckle & paving variation
  for (let i = 0; i < 6500; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const v = 165 + Math.floor(rng() * 45);
    ctx.fillStyle = `rgba(${v},${v},${v - 5},0.22)`;
    ctx.fillRect(x, y, 2 + rng() * 4, 2 + rng() * 4);
  }

  const worldSpan = 640; // covers -320..+320
  const toPx = (v) => ((v + 320) / worldSpan) * size;
  const swPx = ((ROAD_WIDTH + SIDEWALK_WIDTH * 2) / worldSpan) * size;

  // Lush hillside grass parks on north perimeter & coastal lawn strips
  const parkGrad = ctx.createLinearGradient(0, 0, 0, toPx(-230));
  parkGrad.addColorStop(0, '#4f8a42');
  parkGrad.addColorStop(1, '#6ba353');
  ctx.fillStyle = parkGrad;
  ctx.fillRect(0, 0, size, toPx(-246));

  // Green park strips flanking the coastal boardwalk (like West Side Beach in hq3!)
  ctx.fillStyle = '#5a9449';
  ctx.fillRect(0, toPx(236), size, toPx(250) - toPx(236));

  // Sun-bleached California golden sand beach along south shoreline
  const beachY = toPx(249);
  const sandGrad = ctx.createLinearGradient(0, beachY, 0, size);
  sandGrad.addColorStop(0, '#e8d2a2');
  sandGrad.addColorStop(0.55, '#dfc48e');
  sandGrad.addColorStop(1, '#c2a673');
  ctx.fillStyle = sandGrad;
  ctx.fillRect(0, beachY, size, size - beachY);

  // Sandy grain texture
  for (let i = 0; i < 3200; i++) {
    const x = rng() * size;
    const y = beachY + rng() * (size - beachY);
    ctx.fillStyle = rng() < 0.5 ? 'rgba(255,248,225,0.28)' : 'rgba(155,125,78,0.22)';
    ctx.fillRect(x, y, 3, 2);
  }

  // Weathered light-grey concrete sidewalk aprons under road corridors
  ctx.fillStyle = '#cfd1d4';
  for (const c of ROAD_COORDS) {
    const p = toPx(c);
    ctx.fillRect(p - swPx / 2, 0, swPx, beachY + 4);
    ctx.fillRect(0, p - swPx / 2, size, swPx);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * High-res tiling 1999 Sega NAOMI weathered asphalt boulevard texture!
 * Matches hq1.jpg, hq2.jpg, hq3.jpg: light-medium weathered grey asphalt,
 * longitudinal tire wear streaks, crisp double solid yellow centerlines,
 * dashed white lane dividers, darkened curb gutters & concrete sidewalks!
 */
function createRoadRibbonTexture(THREE, hasCableTracks) {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(hasCableTracks ? 7731 : 7719);

  // Outer sidewalk strips (left 0..76, right 436..512)
  ctx.fillStyle = '#c9ccd0';
  ctx.fillRect(0, 0, w, h);

  // Sidewalk mottling & concrete slab expansion seams (exact look of hq1.jpg!)
  for (let i = 0; i < 2400; i++) {
    const x = rng() < 0.5 ? rng() * 76 : 436 + rng() * 76;
    const y = rng() * h;
    const shade = 165 + Math.floor(rng() * 55);
    ctx.fillStyle = `rgba(${shade},${shade + 2},${shade + 5},0.28)`;
    ctx.fillRect(x, y, 3 + rng() * 6, 3 + rng() * 6);
  }
  ctx.strokeStyle = 'rgba(78, 84, 92, 0.45)';
  ctx.lineWidth = 2;
  for (let y = 0; y < h; y += 64) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(76, y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(436, y); ctx.lineTo(512, y); ctx.stroke();
  }

  // Curb edge bevel & dark gutter shadows
  ctx.fillStyle = '#535860';
  ctx.fillRect(72, 0, 8, h);
  ctx.fillRect(432, 0, 8, h);
  ctx.fillStyle = '#e3e5e8';
  ctx.fillRect(68, 0, 5, h);
  ctx.fillRect(439, 0, 5, h);

  // Sun-bleached medium-light weathered asphalt road surface (x = 80..432)
  const roadGrad = ctx.createLinearGradient(80, 0, 432, 0);
  roadGrad.addColorStop(0.0, '#6d7178');
  roadGrad.addColorStop(0.08, '#84888e');
  roadGrad.addColorStop(0.26, '#767a81');
  roadGrad.addColorStop(0.50, '#898d94');
  roadGrad.addColorStop(0.74, '#767a81');
  roadGrad.addColorStop(0.92, '#84888e');
  roadGrad.addColorStop(1.0, '#6d7178');
  ctx.fillStyle = roadGrad;
  ctx.fillRect(80, 0, 352, h);

  // Longitudinal tire-wear streaks down all 4 lanes (signature Crazy Taxi road texture!)
  const wheelTracks = [110, 140, 192, 224, 288, 320, 372, 402];
  for (const tx of wheelTracks) {
    const tg = ctx.createLinearGradient(tx - 16, 0, tx + 16, 0);
    tg.addColorStop(0, 'rgba(58, 62, 68, 0)');
    tg.addColorStop(0.5, 'rgba(54, 58, 64, 0.28)');
    tg.addColorStop(1, 'rgba(58, 62, 68, 0)');
    ctx.fillStyle = tg;
    ctx.fillRect(tx - 16, 0, 32, h);
  }

  // Fine asphalt grain & subtle sunlit longitudinal streaking
  for (let i = 0; i < 4200; i++) {
    const x = 80 + rng() * 352;
    const y = rng() * h;
    const bright = rng() < 0.5;
    ctx.fillStyle = bright ? 'rgba(218,222,228,0.12)' : 'rgba(42,46,52,0.14)';
    ctx.fillRect(x, y, 2 + rng() * 3, 6 + rng() * 18);
  }

  // Crisp double solid amber-yellow centerline (matching hq2.jpg!)
  ctx.fillStyle = '#e8aa24';
  ctx.fillRect(249, 0, 5, h);
  ctx.fillRect(258, 0, 5, h);
  ctx.fillStyle = 'rgba(255, 228, 120, 0.45)';
  ctx.fillRect(250, 0, 2, h);
  ctx.fillRect(259, 0, 2, h);

  // Crisp dashed white lane dividers on left & right halves (matching hq1/hq2/hq3!)
  ctx.fillStyle = 'rgba(244, 246, 250, 0.88)';
  for (let y = 16; y < h; y += 84) {
    ctx.fillRect(164, y, 5, 44);
    ctx.fillRect(343, y, 5, 44);
  }

  // Optional San Francisco Cable Car steel tracks & center cable slot!
  if (hasCableTracks) {
    for (const laneCenter of [208, 304]) {
      // Steel left & right rails
      ctx.fillStyle = '#3b4048';
      ctx.fillRect(laneCenter - 19, 0, 4, h);
      ctx.fillRect(laneCenter + 15, 0, 4, h);
      ctx.fillStyle = '#c8d0d8';
      ctx.fillRect(laneCenter - 18, 0, 2, h);
      ctx.fillRect(laneCenter + 16, 0, 2, h);
      // Dark central cable grip slot
      ctx.fillStyle = '#252930';
      ctx.fillRect(laneCenter - 2, 0, 4, h);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Crisp asphalt intersection patch with worn tire arcs & bold white zebra crosswalks.
 */
function createIntersectionTexture(THREE) {
  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(8842);

  ctx.fillStyle = '#7d8188';
  ctx.fillRect(0, 0, s, s);

  for (let i = 0; i < 1600; i++) {
    const x = rng() * s;
    const y = rng() * s;
    ctx.fillStyle = rng() < 0.5 ? 'rgba(215,220,226,0.12)' : 'rgba(48,52,58,0.14)';
    ctx.fillRect(x, y, 3, 3);
  }

  // Subtle central tire wear smudge
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 108);
  g.addColorStop(0, 'rgba(60,64,70,0.22)');
  g.addColorStop(1, 'rgba(60,64,70,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  // Crisp white zebra crosswalk stripes on all 4 edges
  ctx.fillStyle = 'rgba(244, 246, 248, 0.86)';
  for (let p = 24; p <= s - 34; p += 18) {
    ctx.fillRect(p, 8, 9, 22);
    ctx.fillRect(p, s - 30, 9, 22);
    ctx.fillRect(8, p, 22, 9);
    ctx.fillRect(s - 30, p, 22, 9);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Multi-style 1999 Sega NAOMI architectural facade textures (Victorian, Glass Tower, Retail, Brick).
 */
function createBuildingWindowTexture(THREE, baseHex, style) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(baseHex ^ (style ? style.charCodeAt(0) * 997 : 13));

  const baseColor = '#' + baseHex.toString(16).padStart(6, '0');
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 512);

  // Subtle weathered stucco / brick / concrete texture
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(rng() * 256, rng() * 512, 4 + rng() * 8, 3 + rng() * 6);
  }

  if (style === 'tower') {
    // Sleek downtown skyscraper with sky-reflecting horizontal glass bands & pilasters
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let x = 0; x < 256; x += 64) ctx.fillRect(x, 0, 6, 512);

    for (let y = 18; y < 448; y += 34) {
      // Spandrel shadow
      ctx.fillStyle = 'rgba(20,30,45,0.22)';
      ctx.fillRect(0, y - 4, 256, 4);
      for (let x = 10; x < 246; x += 30) {
        const wg = ctx.createLinearGradient(x, y, x, y + 22);
        wg.addColorStop(0, '#5a94c8');
        wg.addColorStop(0.45, '#9ed0f5');
        wg.addColorStop(1, '#26435e');
        ctx.fillStyle = wg;
        ctx.fillRect(x, y, 22, 22);
        // Diagonal sunlit cloud reflection streak
        ctx.fillStyle = 'rgba(255,255,255,0.32)';
        ctx.beginPath();
        ctx.moveTo(x + 2, y + 2);
        ctx.lineTo(x + 12, y + 2);
        ctx.lineTo(x + 2, y + 14);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (style === 'victorian') {
    // Classic San Francisco ornate Victorian bay-window facade
    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    ctx.fillRect(0, 0, 256, 18); // Top cornice molding
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, 18, 256, 6);

    for (let y = 44; y < 430; y += 84) {
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(0, y - 10, 256, 7);
      for (let x = 20; x < 228; x += 76) {
        // White Victorian sash frame
        ctx.fillStyle = '#f8f5ee';
        ctx.fillRect(x - 4, y - 4, 52, 62);
        // Deep glass panes
        ctx.fillStyle = '#25394a';
        ctx.fillRect(x, y, 44, 54);
        // Sky reflection tint
        ctx.fillStyle = 'rgba(130, 192, 240, 0.42)';
        ctx.fillRect(x + 3, y + 3, 18, 24);
        // Window mullions
        ctx.fillStyle = '#f8f5ee';
        ctx.fillRect(x, y + 25, 44, 4);
        ctx.fillRect(x + 20, y, 4, 54);
      }
    }
  } else if (style === 'brick') {
    // Warm San Francisco brick commercial block
    ctx.fillStyle = 'rgba(85, 32, 22, 0.16)';
    for (let y = 0; y < 448; y += 10) {
      ctx.fillRect(0, y, 256, 2);
      const off = (y % 20 === 0) ? 0 : 12;
      for (let x = off; x < 256; x += 24) ctx.fillRect(x, y, 2, 10);
    }
    for (let y = 32; y < 430; y += 64) {
      for (let x = 18; x < 230; x += 56) {
        // Stone sill & lintel
        ctx.fillStyle = '#d6cfc2';
        ctx.fillRect(x - 3, y - 6, 42, 6);
        ctx.fillRect(x - 3, y + 40, 42, 5);
        ctx.fillStyle = '#243442';
        ctx.fillRect(x, y, 36, 40);
        ctx.fillStyle = 'rgba(160, 210, 248, 0.36)';
        ctx.fillRect(x + 3, y + 3, 14, 16);
      }
    }
  } else {
    // Retail / Landmark bright 1999 arcade stucco facade
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, 0, 256, 16);
    for (let y = 36; y < 430; y += 60) {
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(0, y - 8, 256, 4);
      for (let x = 16; x < 236; x += 56) {
        ctx.fillStyle = '#1f364d';
        ctx.fillRect(x, y, 38, 36);
        ctx.fillStyle = '#8cc7f2';
        ctx.fillRect(x + 3, y + 3, 32, 16);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(x + 5, y + 5, 10, 26);
      }
    }
  }

  // Ground-floor urban storefront windows + concrete base plinth
  ctx.fillStyle = '#2d323a';
  ctx.fillRect(0, 444, 256, 68);
  for (let x = 12; x < 244; x += 60) {
    const sg = ctx.createLinearGradient(x, 452, x, 504);
    sg.addColorStop(0, '#a8dbf7');
    sg.addColorStop(0.55, '#5989b5');
    sg.addColorStop(1, '#22303e');
    ctx.fillStyle = sg;
    ctx.fillRect(x, 452, 48, 46);
    ctx.fillStyle = 'rgba(255,244,200,0.38)';
    ctx.fillRect(x + 6, 466, 36, 26);
  }
  ctx.fillStyle = '#7c8088';
  ctx.fillRect(0, 500, 256, 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSignTexture(THREE, text, bgHex, fgHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#' + bgHex.toString(16).padStart(6, '0');
  ctx.fillRect(0, 0, 512, 128);

  // Subtle retro arcade diagonal sheen
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(180, 0); ctx.lineTo(90, 128); ctx.lineTo(0, 128);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#' + fgHex.toString(16).padStart(6, '0');
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.font = '900 48px Impact, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillText(text, 260, 70);
  ctx.fillStyle = '#' + fgHex.toString(16).padStart(6, '0');
  ctx.fillText(text, 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Serrated arching California palm frond texture with alpha cutout!
 */
function createPalmFrondTexture(THREE) {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Central stem rib
  ctx.strokeStyle = '#6c8c32';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(w / 2, h - 6);
  ctx.lineTo(w / 2, 10);
  ctx.stroke();

  // Radiating serrated leaflets
  for (let y = 18; y < h - 18; y += 9) {
    const t = (y - 18) / (h - 36); // 0 at tip, 1 at base
    const span = Math.sin(t * Math.PI) * 56 + 6;
    const green = t < 0.35 ? '#5b9e38' : (t < 0.7 ? '#3d7d2c' : '#2e6322');
    ctx.strokeStyle = green;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(w / 2, y);
    ctx.lineTo(w / 2 - span, y - 10);
    ctx.moveTo(w / 2, y);
    ctx.lineTo(w / 2 + span, y - 10);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Ringed California palm trunk bark texture.
 */
function createPalmTrunkTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#75563b';
  ctx.fillRect(0, 0, 64, 256);
  for (let y = 0; y < 256; y += 12) {
    ctx.fillStyle = '#573d27';
    ctx.fillRect(0, y, 64, 4);
    ctx.fillStyle = '#927050';
    ctx.fillRect(0, y + 4, 64, 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  return tex;
}

/**
 * Weathered Seaside Pier wooden plank deck texture.
 */
function createPierWoodTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(331999);
  ctx.fillStyle = '#a8835c';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    const tone = 148 + Math.floor(rng() * 34);
    ctx.fillStyle = `rgb(${tone}, ${Math.floor(tone * 0.78)}, ${Math.floor(tone * 0.56)})`;
    ctx.fillRect(0, y + 1, 256, 14);
    ctx.fillStyle = '#5e442c';
    ctx.fillRect(0, y, 256, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 6);
  return tex;
}

/**
 * Build a subdivided terrain-conforming road ribbon mesh along an avenue!
 */
function createConformingRoadMesh(THREE, x0, z0, x1, z1, totalWidth, segments, mat, yOffset) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const ux = dx / len;
  const uz = dz / len;
  // Perpendicular right vector
  const rx = -uz;
  const rz = ux;
  const hw = totalWidth * 0.5;

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const cx = x0 + dx * t;
    const cz = z0 + dz * t;
    const lx = cx - rx * hw;
    const lz = cz - rz * hw;
    const rpx = cx + rx * hw;
    const rpz = cz + rz * hw;
    const ly = getGroundHeight(lx, lz) + yOffset;
    const cy = getGroundHeight(cx, cz) + yOffset;
    const ry = getGroundHeight(rpx, rpz) + yOffset;

    // 3 vertices across width (left, center, right) so crowns match cross-slopes smoothly!
    positions.push(lx, ly, lz, cx, cy, cz, rpx, ry, rpz);
    const vCoord = (len * t) / 28;
    uvs.push(0, vCoord, 0.5, vCoord, 1, vCoord);

    if (i < segments) {
      const base = i * 3;
      indices.push(base, base + 3, base + 1, base + 1, base + 3, base + 4);
      indices.push(base + 1, base + 4, base + 2, base + 2, base + 4, base + 5);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

/**
 * Populate a Three.js scene with the entire sunny 1999 San Francisco Crazy Taxi city!
 */
export function buildCityScene(THREE, scene, cityData) {
  const group = new THREE.Group();
  scene.add(group);

  // 0. 360° Painted California Cobalt Sky Dome with Sunlit Cumulus Clouds!
  const skyGeo = new THREE.SphereGeometry(760, 32, 20);
  const skyMat = new THREE.MeshBasicMaterial({
    map: createSkyDomeTexture(THREE),
    side: THREE.BackSide,
    depthWrite: false,
    fog: false
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  // Distant misty California coastal hills ring along the north/east/west horizon
  const hillRingMat = new THREE.MeshBasicMaterial({ color: 0x6ea0c8, fog: true });
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    if (Math.sin(ang) > 0.35) continue; // keep south Pacific Ocean open!
    const hx = Math.cos(ang) * 440;
    const hz = Math.sin(ang) * 440;
    const hMesh = new THREE.Mesh(
      new THREE.ConeGeometry(95 + (i % 3) * 35, 58 + (i % 4) * 22, 7),
      hillRingMat
    );
    hMesh.position.set(hx, 18, hz);
    group.add(hMesh);
  }

  // 1. Continuous 3D Hills Terrain Mesh (128x128 grid covering -320..+320)
  const terrainGeo = new THREE.PlaneGeometry(640, 640, 128, 128);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const h = (vz >= 246 && Math.abs(vx) <= PIER_HALF_W + 2)
      ? Math.max(-2.2, -(vz - 246) * 0.08)
      : getGroundHeight(vx, vz);
    posAttr.setY(i, h);
  }
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshLambertMaterial({
    map: createTerrainCanvasTexture(THREE)
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 1B. High-Resolution Draped Weathered Asphalt Boulevards, Sidewalks & SF Cable Car Rails!
  const stdRoadTex = createRoadRibbonTexture(THREE, false);
  const cableRoadTex = createRoadRibbonTexture(THREE, true);
  const stdRoadMat = new THREE.MeshLambertMaterial({
    map: stdRoadTex,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  const cableRoadMat = new THREE.MeshLambertMaterial({
    map: cableRoadTex,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  const totalRibbonW = ROAD_WIDTH + SIDEWALK_WIDTH * 2;

  // North-South avenues (with iconic SF cable car tracks on x = -80 and x = 0!)
  for (const rx of ROAD_COORDS) {
    const isCableAve = (rx === -80 || rx === 0);
    const mesh = createConformingRoadMesh(
      THREE, rx, -252, rx, 248, totalRibbonW, 84,
      isCableAve ? cableRoadMat : stdRoadMat, 0.07
    );
    group.add(mesh);
  }
  // East-West avenues
  for (const rz of ROAD_COORDS) {
    const mesh = createConformingRoadMesh(
      THREE, -254, rz, 254, rz, totalRibbonW, 84, stdRoadMat, 0.09
    );
    group.add(mesh);
  }

  // Crisp zebra-crosswalk intersection squares on top of crossings
  const interMat = new THREE.MeshLambertMaterial({
    map: createIntersectionTexture(THREE),
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4
  });
  for (const cx of ROAD_COORDS) {
    for (const cz of ROAD_COORDS) {
      const patch = createConformingRoadMesh(
        THREE, cx, cz - ROAD_WIDTH * 0.54, cx, cz + ROAD_WIDTH * 0.54,
        ROAD_WIDTH * 1.08, 4, interMat, 0.12
      );
      group.add(patch);
    }
  }

  // Low yellow-painted center median divider on coastal boulevard (like hq3.jpg!)
  const medianMat = new THREE.MeshLambertMaterial({ color: 0xd9a825 });
  for (const segZ of [185, 215]) {
    const mH = getGroundHeight(0, segZ);
    const med = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, 22), medianMat);
    med.position.set(0, mH + 0.18, segZ);
    group.add(med);
  }

  // 2. Sparkling Deep-Turquoise Pacific Ocean + White Shoreline Surf Foam!
  const oceanGeo = new THREE.PlaneGeometry(1800, 700);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.MeshPhongMaterial({
    color: 0x0b7ec2,
    emissive: 0x06366d,
    emissiveIntensity: 0.25,
    shininess: 95,
    specular: 0xbce8ff
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.set(0, -1.65, 610);
  group.add(ocean);

  // Crisp sunlit coastal surf foam strip along beach waterline
  const surfMat = new THREE.MeshBasicMaterial({ color: 0xeaf7ff, transparent: true, opacity: 0.72 });
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(680, 6.5), surfMat);
  surf.rotation.x = -Math.PI / 2;
  surf.position.set(0, -1.52, WATER_Z - 4);
  group.add(surf);

  // Low white/concrete coastal seawall along West Side Beach boardwalk (hq3.jpg!)
  const seawallMat = new THREE.MeshLambertMaterial({ color: 0xc9c6bc });
  for (const [sx, sw] of [[-148, 255], [148, 255]]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.9, 1.1), seawallMat);
    wall.position.set(sx, 0.2, 251);
    group.add(wall);
  }

  // 3. Wooden Seaside Pier extending over the ocean
  const pierGroup = new THREE.Group();
  const pierDeckGeo = new THREE.BoxGeometry(PIER_HALF_W * 2, 1.0, 90);
  const pierDeckMat = new THREE.MeshLambertMaterial({ map: createPierWoodTexture(THREE) });
  const pierDeck = new THREE.Mesh(pierDeckGeo, pierDeckMat);
  pierDeck.position.set(0, 1.5, 290);
  pierGroup.add(pierDeck);

  const pilingGeo = new THREE.CylinderGeometry(0.6, 0.72, 6.5, 6);
  const pilingMat = new THREE.MeshLambertMaterial({ color: 0x5c402c });
  const railMat = new THREE.MeshLambertMaterial({ color: 0xf4f1ea });
  for (let pz = 256; pz <= 332; pz += 14) {
    for (const sx of [-PIER_HALF_W + 0.8, PIER_HALF_W - 0.8]) {
      const p = new THREE.Mesh(pilingGeo, pilingMat);
      p.position.set(sx, -1.0, pz);
      pierGroup.add(p);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.35, 0.35), railMat);
      post.position.set(sx, 2.65, pz);
      pierGroup.add(post);
    }
  }
  for (const sx of [-PIER_HALF_W + 0.8, PIER_HALF_W - 0.8]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 80), railMat);
    rail.position.set(sx, 3.2, 294);
    pierGroup.add(rail);
  }

  const pierSignMat = new THREE.MeshBasicMaterial({
    map: createSignTexture(THREE, 'SEASIDE PIER', 0x0284c7, 0xffea00),
    side: THREE.DoubleSide
  });
  const pierSign = new THREE.Mesh(new THREE.PlaneGeometry(21, 5.2), pierSignMat);
  pierSign.position.set(0, 9.6, 254);
  pierGroup.add(pierSign);
  for (const sx of [-10.5, 10.5]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.85, 10.5, 0.85), pilingMat);
    post.position.set(sx, 6.5, 254);
    pierGroup.add(post);
  }
  group.add(pierGroup);

  // 4. Arcade Jump Ramps (high-visibility yellow/black chevron stripes!)
  const rampCanvas = document.createElement('canvas');
  rampCanvas.width = 128;
  rampCanvas.height = 128;
  const rctx = rampCanvas.getContext('2d');
  rctx.fillStyle = '#ffbe0b';
  rctx.fillRect(0, 0, 128, 128);
  rctx.fillStyle = '#141414';
  for (let y = 0; y < 128; y += 32) {
    rctx.beginPath();
    rctx.moveTo(0, y + 16);
    rctx.lineTo(64, y);
    rctx.lineTo(128, y + 16);
    rctx.lineTo(128, y + 26);
    rctx.lineTo(64, y + 10);
    rctx.lineTo(0, y + 26);
    rctx.fill();
  }
  const rampTex = new THREE.CanvasTexture(rampCanvas);
  rampTex.colorSpace = THREE.SRGBColorSpace;
  const rampMat = new THREE.MeshLambertMaterial({ map: rampTex });

  for (const r of JUMP_RAMPS) {
    const wedge = new THREE.BufferGeometry();
    const hw = r.width * 0.5;
    const hl = r.length * 0.5;
    const baseY = getGroundHeight(r.x, r.z) - r.height * 0.5;
    const highZ = r.dirZ < 0 ? -hl : hl;
    const lowZ = -highZ;
    const verts = new Float32Array([
      -hw, 0, lowZ,   hw, 0, lowZ,   hw, r.height, highZ,
      -hw, 0, lowZ,   hw, r.height, highZ,  -hw, r.height, highZ,
      -hw, 0, highZ,  hw, 0, highZ,  hw, r.height, highZ,
      -hw, 0, highZ,  hw, r.height, highZ,  -hw, r.height, highZ,
      -hw, 0, lowZ,  -hw, r.height, highZ,  -hw, 0, highZ,
      hw, 0, lowZ,   hw, 0, highZ,   hw, r.height, highZ
    ]);
    const uvs = new Float32Array([
      0, 0, 1, 0, 1, 1,
      0, 0, 1, 1, 0, 1,
      0, 0, 1, 0, 1, 1,
      0, 0, 1, 1, 0, 1,
      0, 0, 1, 1, 1, 0,
      0, 0, 1, 0, 1, 1
    ]);
    wedge.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    wedge.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    wedge.computeVertexNormals();
    const mesh = new THREE.Mesh(wedge, rampMat);
    mesh.position.set(r.x, baseY, r.z);
    group.add(mesh);
  }

  // 5. Detailed 1999 San Francisco Buildings, Awnings, Parapets & Landmark Pylon Signs
  const matCache = new Map();
  const roofMat = new THREE.MeshLambertMaterial({ color: 0x5c626b });
  const parapetMat = new THREE.MeshLambertMaterial({ color: 0xd6d2c8 });
  const hvacMat = new THREE.MeshLambertMaterial({ color: 0x8e96a0 });
  const poleDarkMat = new THREE.MeshLambertMaterial({ color: 0x383e46 });

  function getBuildingMats(hex, style) {
    const key = `${hex}_${style}`;
    if (!matCache.has(key)) {
      const sideMat = new THREE.MeshLambertMaterial({
        map: createBuildingWindowTexture(THREE, hex, style)
      });
      matCache.set(key, [sideMat, sideMat, roofMat, roofMat, sideMat, sideMat]);
    }
    return matCache.get(key);
  }

  const dummy = new THREE.Object3D();
  const corniceEntries = [];
  const hvacEntries = [];

  for (const b of cityData.buildings) {
    const minGroundY = Math.min(
      getGroundHeight(b.x - b.w * 0.5, b.z - b.d * 0.5),
      getGroundHeight(b.x + b.w * 0.5, b.z - b.d * 0.5),
      getGroundHeight(b.x - b.w * 0.5, b.z + b.d * 0.5),
      getGroundHeight(b.x + b.w * 0.5, b.z + b.d * 0.5)
    );
    const totalH = b.h + 8;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(b.w, totalH, b.d),
      getBuildingMats(b.color, b.style || 'retail')
    );
    mesh.position.set(b.x, minGroundY - 8 + totalH * 0.5, b.z);
    mesh.receiveShadow = true;
    group.add(mesh);

    const topY = minGroundY + b.h;
    const avgGroundY = getGroundHeight(b.x, b.z);

    // Queue architectural rooftop cornice rim & rooftop HVAC block for InstancedMesh batching
    corniceEntries.push({ x: b.x, y: topY + 0.25, z: b.z, sx: b.w + 0.7, sy: 0.75, sz: b.d + 0.7 });

    if (!b.landmark && b.h >= 20) {
      hvacEntries.push({ x: b.x + b.w * 0.14, y: topY + 1.3, z: b.z - b.d * 0.12, sx: b.w * 0.35, sy: 2.2, sz: b.d * 0.32 });
    }

    // Colorful retail shopfront awning band wrapping lower facade
    if (b.style === 'retail' || b.landmark) {
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(b.w + 1.6, 0.85, b.d + 1.6),
        new THREE.MeshLambertMaterial({ color: b.awningColor || b.color })
      );
      awning.position.set(b.x, avgGroundY + 4.3, b.z);
      group.add(awning);
    }

    // Extra iconic landmark silhouettes, bold storefront signs & tall retro roadside pylons!
    if (b.landmark) {
      const signTex = createSignTexture(THREE, b.landmark.name, b.landmark.color, b.landmark.accent);
      const signMat = new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide });

      // Crisp 4-sided storefront/rooftop marquee billboard (like FILA in hq2.jpg!)
      const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(b.w * 0.96, 6.4), signMat);
      signMesh.position.set(b.x, topY + 4.0, b.z);
      group.add(signMesh);

      const signMesh2 = signMesh.clone();
      signMesh2.rotation.y = Math.PI / 2;
      group.add(signMesh2);

      // Tall retro California roadside pylon sign standing near the curb!
      const px = b.x + (b.landmark.dropX >= b.x ? b.w * 0.5 + 3.2 : -(b.w * 0.5 + 3.2));
      const pz = b.z;
      const pGy = getGroundHeight(px, pz);
      const pylonPole = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 16, 6), poleDarkMat);
      pylonPole.position.set(px, pGy + 8, pz);
      const pylonBox = new THREE.Mesh(new THREE.BoxGeometry(10.5, 3.2, 1.2), signMat);
      pylonBox.position.set(px, pGy + 15.6, pz);
      group.add(pylonPole, pylonBox);

      if (b.landmark.id === 'church') {
        const spire = new THREE.Mesh(
          new THREE.ConeGeometry(8, 22, 4),
          new THREE.MeshLambertMaterial({ color: 0xb91c1c })
        );
        spire.position.set(b.x, topY + 11, b.z);
        spire.rotation.y = Math.PI / 4;
        group.add(spire);
      } else if (b.landmark.id === 'tower') {
        const needle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.4, 2.2, 28, 8),
          new THREE.MeshLambertMaterial({ color: 0xf1f5f9 })
        );
        needle.position.set(b.x, topY + 14, b.z);
        group.add(needle);
      } else if (b.landmark.id === 'stadium') {
        const poleMat = new THREE.MeshLambertMaterial({ color: 0xdce1e8 });
        const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff8d6 });
        for (const [sx, sz] of [[-18, -18], [18, -18], [-18, 18], [18, 18]]) {
          const pole = new THREE.Mesh(new THREE.BoxGeometry(1.2, 16, 1.2), poleMat);
          pole.position.set(b.x + sx, topY + 8, b.z + sz);
          group.add(pole);
          const bank = new THREE.Mesh(new THREE.BoxGeometry(5, 2.5, 1.4), lightMat);
          bank.position.set(b.x + sx, topY + 16, b.z + sz);
          group.add(bank);
        }
      }
    }
  }

  // Batch rooftop cornices & HVAC blocks into 2 InstancedMeshes for crisp 60FPS!
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  if (corniceEntries.length > 0) {
    const instCornice = new THREE.InstancedMesh(unitBoxGeo, parapetMat, corniceEntries.length);
    for (let i = 0; i < corniceEntries.length; i++) {
      const e = corniceEntries[i];
      dummy.position.set(e.x, e.y, e.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(e.sx, e.sy, e.sz);
      dummy.updateMatrix();
      instCornice.setMatrixAt(i, dummy.matrix);
    }
    group.add(instCornice);
  }
  if (hvacEntries.length > 0) {
    const instHvac = new THREE.InstancedMesh(unitBoxGeo, hvacMat, hvacEntries.length);
    for (let i = 0; i < hvacEntries.length; i++) {
      const e = hvacEntries[i];
      dummy.position.set(e.x, e.y, e.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(e.sx, e.sy, e.sz);
      dummy.updateMatrix();
      instHvac.setMatrixAt(i, dummy.matrix);
    }
    group.add(instHvac);
  }

  // 6. Authentic California Multi-Frond Palm Trees & Lush Layered Boulevard Trees (Instanced!)
  const palmTrunkMat = new THREE.MeshLambertMaterial({ map: createPalmTrunkTexture(THREE) });
  const palmFrondMat = new THREE.MeshLambertMaterial({
    map: createPalmFrondTexture(THREE),
    alphaTest: 0.35,
    side: THREE.DoubleSide
  });
  const dateClusterMat = new THREE.MeshLambertMaterial({ color: 0x9c6b27 });
  const leafyDarkMat = new THREE.MeshLambertMaterial({ color: 0x2f6b36 });
  const leafyBrightMat = new THREE.MeshLambertMaterial({ color: 0x4b8f42 });
  const barkMat = new THREE.MeshLambertMaterial({ color: 0x6b4f3a });

  const palmTrunkGeo = new THREE.CylinderGeometry(0.28, 0.56, 1, 7);
  const crownCoreGeo = new THREE.SphereGeometry(0.72, 7, 6);
  const treeTrunkGeo = new THREE.CylinderGeometry(0.32, 0.48, 1, 6);
  const leafyGeo = new THREE.DodecahedronGeometry(2.8, 1);

  // Build one arched palm frond blade geometry (curved droop!)
  const frondGeo = new THREE.PlaneGeometry(2.15, 5.2, 1, 5);
  const fPos = frondGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const fy = fPos.getY(i);
    const u = (fy + 2.6) / 5.2;
    const zCurve = u * 4.7;
    const yArch = Math.sin(u * Math.PI * 0.78) * 1.65 - u * u * 1.15;
    fPos.setY(i, yArch);
    fPos.setZ(i, zCurve);
  }
  frondGeo.computeVertexNormals();

  const palms = cityData.trees.filter((t) => t.palm);
  const leafies = cityData.trees.filter((t) => !t.palm);
  const FRONDS_PER_PALM = 7;

  if (palms.length > 0) {
    const instPalmTrunks = new THREE.InstancedMesh(palmTrunkGeo, palmTrunkMat, palms.length);
    const instPalmCores = new THREE.InstancedMesh(crownCoreGeo, dateClusterMat, palms.length);
    const instPalmFronds = new THREE.InstancedMesh(frondGeo, palmFrondMat, palms.length * FRONDS_PER_PALM);

    let frondIdx = 0;
    for (let i = 0; i < palms.length; i++) {
      const t = palms[i];
      const gy = getGroundHeight(t.x, t.z);
      const baseRot = t.rot || 0;

      dummy.position.set(t.x, gy + t.height * 0.5, t.z);
      dummy.rotation.set(0, baseRot, 0);
      dummy.scale.set(1, t.height, 1);
      dummy.updateMatrix();
      instPalmTrunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, gy + t.height - 0.15, t.z);
      dummy.rotation.set(0, baseRot, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      instPalmCores.setMatrixAt(i, dummy.matrix);

      for (let f = 0; f < FRONDS_PER_PALM; f++) {
        dummy.position.set(t.x, gy + t.height + 0.05, t.z);
        dummy.rotation.order = 'YXZ';
        dummy.rotation.set((f % 2 === 0) ? 0.06 : 0.26, baseRot + (f / FRONDS_PER_PALM) * Math.PI * 2 + (f % 2) * 0.15, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        instPalmFronds.setMatrixAt(frondIdx++, dummy.matrix);
      }
      dummy.rotation.order = 'XYZ';
    }
    group.add(instPalmTrunks, instPalmCores, instPalmFronds);
  }

  if (leafies.length > 0) {
    const instTreeTrunks = new THREE.InstancedMesh(treeTrunkGeo, barkMat, leafies.length);
    const instLeafDark = new THREE.InstancedMesh(leafyGeo, leafyDarkMat, leafies.length);
    const instLeafBright = new THREE.InstancedMesh(leafyGeo, leafyBrightMat, leafies.length);

    for (let i = 0; i < leafies.length; i++) {
      const t = leafies[i];
      const gy = getGroundHeight(t.x, t.z);

      dummy.position.set(t.x, gy + t.height * 0.275, t.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, t.height * 0.55, 1);
      dummy.updateMatrix();
      instTreeTrunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, gy + t.height * 0.68, t.z);
      dummy.scale.set(1.15, 0.92, 1.15);
      dummy.updateMatrix();
      instLeafDark.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x + 0.6, gy + t.height * 0.88, t.z - 0.4);
      dummy.scale.set(0.82, 0.78, 0.82);
      dummy.updateMatrix();
      instLeafBright.setMatrixAt(i, dummy.matrix);
    }
    group.add(instTreeTrunks, instLeafDark, instLeafBright);
  }

  // 6B. San Francisco Curved-Arm Boulevard Streetlights along Main Avenues (Instanced!)
  const lampPostGeo = new THREE.CylinderGeometry(0.14, 0.22, 8.6, 6);
  const lampArmGeo = new THREE.BoxGeometry(2.6, 0.16, 0.16);
  const lampHeadGeo = new THREE.BoxGeometry(0.95, 0.26, 0.42);
  const lampPoleMat = new THREE.MeshLambertMaterial({ color: 0x4b5563 });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });

  const lampSpots = [];
  for (const ax of [-160, -80, 0, 80, 160]) {
    for (let az = -200; az <= 200; az += 80) {
      const side = ((ax + az) % 160 === 0) ? 1 : -1;
      const lx = ax + side * 12.6;
      lampSpots.push({ lx, az, side, gy: getGroundHeight(lx, az) });
    }
  }
  const instLampPoles = new THREE.InstancedMesh(lampPostGeo, lampPoleMat, lampSpots.length);
  const instLampArms = new THREE.InstancedMesh(lampArmGeo, lampPoleMat, lampSpots.length);
  const instLampHeads = new THREE.InstancedMesh(lampHeadGeo, lampGlowMat, lampSpots.length);
  for (let i = 0; i < lampSpots.length; i++) {
    const s = lampSpots[i];
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);

    dummy.position.set(s.lx, s.gy + 4.3, s.az);
    dummy.updateMatrix();
    instLampPoles.setMatrixAt(i, dummy.matrix);

    dummy.position.set(s.lx - s.side * 1.2, s.gy + 8.5, s.az);
    dummy.updateMatrix();
    instLampArms.setMatrixAt(i, dummy.matrix);

    dummy.position.set(s.lx - s.side * 2.3, s.gy + 8.35, s.az);
    dummy.updateMatrix();
    instLampHeads.setMatrixAt(i, dummy.matrix);
  }
  group.add(instLampPoles, instLampArms, instLampHeads);

  // 7. Knockable Destructible Street Props (returned so game.js can launch them on impact!)
  const coneGeo = new THREE.ConeGeometry(0.45, 1.15, 6);
  const coneMat = new THREE.MeshLambertMaterial({ color: 0xff5400 });
  const crateGeo = new THREE.BoxGeometry(1.25, 1.25, 1.25);
  const crateMat = new THREE.MeshLambertMaterial({ color: 0xc99663 });
  const hydrantGeo = new THREE.CylinderGeometry(0.32, 0.38, 1.1, 6);
  const hydrantMat = new THREE.MeshLambertMaterial({ color: 0xd62828 });
  const umbrellaPoleGeo = new THREE.CylinderGeometry(0.08, 0.08, 3.0, 5);
  const umbrellaTopGeo = new THREE.ConeGeometry(2.4, 0.9, 8);

  const propMeshes = [];
  for (const p of cityData.props) {
    let mesh;
    const gy = getGroundHeight(p.x, p.z);
    if (p.kind === 'cone') {
      mesh = new THREE.Mesh(coneGeo, coneMat);
      p.y = gy + 0.58;
    } else if (p.kind === 'crate') {
      mesh = new THREE.Mesh(crateGeo, crateMat);
      p.y = gy + 0.62;
    } else if (p.kind === 'hydrant') {
      mesh = new THREE.Mesh(hydrantGeo, hydrantMat);
      p.y = gy + 0.55;
    } else {
      mesh = new THREE.Group();
      const pole = new THREE.Mesh(umbrellaPoleGeo, barkMat);
      pole.position.y = 1.5;
      const top = new THREE.Mesh(umbrellaTopGeo, new THREE.MeshLambertMaterial({ color: p.color || 0xe63946 }));
      top.position.y = 3.0;
      mesh.add(pole, top);
      p.y = gy;
    }
    mesh.position.set(p.x, p.y, p.z);
    p.homeX = p.x;
    p.homeY = p.y;
    p.homeZ = p.z;
    p.mesh = mesh;
    group.add(mesh);
    propMeshes.push(p);
  }

  // 8. Iconic Golden Gate Red Suspension Bridge Silhouette on the Horizon!
  const bridgeGroup = new THREE.Group();
  const bridgeMat = new THREE.MeshLambertMaterial({ color: 0xc93b2b });
  const bridgeSpan = new THREE.Mesh(new THREE.BoxGeometry(420, 3.0, 9), bridgeMat);
  bridgeSpan.position.set(-180, 24, 425);
  bridgeGroup.add(bridgeSpan);

  for (const tx of [-285, -75]) {
    // Twin Art-Deco tower legs + cross braces
    for (const tz of [419, 431]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(4.5, 82, 4.5), bridgeMat);
      leg.position.set(tx, 39, tz);
      bridgeGroup.add(leg);
    }
    for (const ty of [42, 60, 76]) {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(4.0, 3.2, 16), bridgeMat);
      brace.position.set(tx, ty, 425);
      bridgeGroup.add(brace);
    }
  }
  // Sweeping catenary suspension cables between towers
  for (let i = 0; i < 14; i++) {
    const t0 = i / 14;
    const t1 = (i + 1) / 14;
    const x0 = -285 + t0 * 210;
    const x1 = -285 + t1 * 210;
    const y0 = 28 + Math.pow((t0 - 0.5) * 2, 2) * 50;
    const y1 = 28 + Math.pow((t1 - 0.5) * 2, 2) * 50;
    const segLen = Math.hypot(x1 - x0, y1 - y0);
    const cable = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.5, 1.3, 1.3), bridgeMat);
    cable.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, 425);
    cable.rotation.z = Math.atan2(y1 - y0, x1 - x0);
    bridgeGroup.add(cable);
  }
  group.add(bridgeGroup);

  return { group, propMeshes, skyDome };
}
