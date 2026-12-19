/**
 * CRAZY TAXI — Three.js 1999 Sega NAOMI Arcade Recreation
 *
 * Authentic 1999 Sega Arcade visuals & 60FPS open-city driving:
 * - Canary-yellow 1960s American convertible cab with top-deck checkered stripes,
 *   chrome trunk spine, full-width silver taillight panel, twin whip antennas,
 *   tan leather interior, black-cased glowing TAXI roof sign & authentic plates
 * - Iconic giant floating 3D glossy green overhead navigation arrow
 * - Floating 3D octagonal "$" dollar-sign rings & concentric pickup circles
 * - Wavering translucent green drop-off barrier fence & checkered pad
 * - Sculpted 1999 arcade traffic (sedans, vans, buses & San Francisco Cable Cars!)
 * - Authentic arcade HUD: outlined yellow "game time", mechanical rolling-drum
 *   TOTAL EARNED / FARE taximeter, destination snapshot postcard + km readout,
 *   projected floating green customer timer, metallic (D)/(R) shifter & giant "GO!"
 */

import * as THREE from './vendor/three.module.min.js';
import {
  CITY_HALF,
  ROAD_COORDS,
  WATER_Z,
  PIER_HALF_W,
  PIER_END_Z,
  LANDMARKS,
  getGroundHeight,
  getGroundNormal,
  generateCityData,
  resolveBuildingCollision,
  buildCityScene
} from './city.js';
import { CrazyAudio } from './audio.js';

export const HIGH_SCORE_KEY = 'crazy_taxi_3js_high_score_v1';
export const INITIAL_CLOCK = 60.0;

export const DRIVERS = [
  { id: 'axel',  name: 'AXEL',     cabColor: 0xffe200, shirtColor: 0x2b3a4a, hairColor: 0xf4d03f, skinColor: 0xf1c27d, hairStyle: 'spikes',   plate: '1NOM155', cabNum: '19', topSpeed: 47, accel: 35, turnRate: 2.35, tagline: 'ALL-AROUND SPEED' },
  { id: 'bdjoe', name: 'B.D. JOE', cabColor: 0xffdf00, shirtColor: 0x1e3a6e, hairColor: 0x3b2416, skinColor: 0x9c6234, hairStyle: 'cap',      plate: '2HOP260', cabNum: '24', topSpeed: 49, accel: 33, turnRate: 2.45, tagline: 'SMOOTH DRIFTER' },
  { id: 'gena',  name: 'GENA',     cabColor: 0xffe810, shirtColor: 0xd62828, hairColor: 0xfbe072, skinColor: 0xf5cba7, hairStyle: 'ponytail', plate: '5EXY515', cabNum: '88', topSpeed: 46, accel: 38, turnRate: 2.55, tagline: 'QUICK LAUNCH' },
  { id: 'gus',   name: 'GUS',      cabColor: 0xffd500, shirtColor: 0x246a73, hairColor: 0x5c626d, skinColor: 0xe0ac69, hairStyle: 'slick',    plate: '4GUS999', cabNum: '55', topSpeed: 48, accel: 34, turnRate: 2.25, tagline: 'HEAVY CRUISER' }
];

export function computeFareRating(remainingFareTime, totalFareTime) {
  const ratio = totalFareTime > 0 ? remainingFareTime / totalFareTime : 0;
  if (ratio >= 0.48) return { label: 'SPEEDY!', timeBonus: 5, tipBonus: 80, color: '#39ff7a' };
  if (ratio >= 0.22) return { label: 'NORMAL',  timeBonus: 3, tipBonus: 35, color: '#ffe14d' };
  return { label: 'SLOW', timeBonus: 2, tipBonus: 10, color: '#ff8a3d' };
}

export function computeLicenseRank(earnings) {
  if (earnings >= 3200) return { rank: 'CLASS S', title: 'CRAZY LEGEND!', color: '#39ff7a' };
  if (earnings >= 2200) return { rank: 'CLASS A', title: 'MASTER CABBIE', color: '#5ce1ff' };
  if (earnings >= 1400) return { rank: 'CLASS B', title: 'CITY CRUISER',  color: '#ffe14d' };
  if (earnings >= 800)  return { rank: 'CLASS C', title: 'STREET ROOKIE', color: '#ff9f43' };
  if (earnings >= 350)  return { rank: 'CLASS D', title: 'SUNDAY DRIVER', color: '#ff6b6b' };
  return { rank: 'CLASS E', title: 'NO LICENSE', color: '#d0d7e2' };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

// -----------------------------------------------------------------------------
// Procedural Arcade Textures for Taxi Cab, Dollar Icons, Traffic & Drop Zone
// -----------------------------------------------------------------------------
function createCabDoorTexture(cabHex, cabNum) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#' + cabHex.toString(16).padStart(6, '0');
  ctx.fillRect(0, 0, 512, 128);

  // Subtle horizontal chrome spear highlight near top of door
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 14, 512, 6);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 20, 512, 3);

  // Crisp classic Crazy Taxi black-and-white checkered side stripe
  const sy = 48;
  for (let x = 0; x < 512; x += 18) {
    ctx.fillStyle = ((x / 18) % 2 === 0) ? '#111111' : '#ffffff';
    ctx.fillRect(x, sy, 18, 13);
    ctx.fillStyle = ((x / 18) % 2 === 0) ? '#ffffff' : '#111111';
    ctx.fillRect(x, sy + 13, 18, 13);
  }

  // Bold "TAXI" lettering & cab number badge in center door panel
  ctx.fillStyle = '#' + cabHex.toString(16).padStart(6, '0');
  ctx.fillRect(172, 41, 168, 42);
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 4;
  ctx.strokeRect(172, 41, 168, 42);
  ctx.fillStyle = '#111111';
  ctx.font = '900 32px Impact, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`TAXI ${cabNum || '19'}`, 256, 63);

  // Lower rocker panel shading
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 108, 512, 20);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Signature 1999 Crazy Taxi rear trunk top-deck texture:
 * Canary yellow deck with iconic twin black-and-white checkered stripes running
 * along both outer rear fender edges + sleek center chrome spine rib! (hqdefault/hq1/hq2/hq3)
 */
function createCabTrunkTopTexture(cabHex) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#' + cabHex.toString(16).padStart(6, '0');
  ctx.fillRect(0, 0, 256, 256);

  // Twin iconic checkered stripes running along outer top edges of rear deck!
  const sq = 16;
  for (let y = 12; y < 236; y += sq) {
    const row = Math.floor(y / sq);
    // Left top fender edge stripe (2 squares wide)
    ctx.fillStyle = (row % 2 === 0) ? '#111111' : '#ffffff';
    ctx.fillRect(10, y, 12, sq);
    ctx.fillStyle = (row % 2 === 0) ? '#ffffff' : '#111111';
    ctx.fillRect(22, y, 12, sq);
    // Right top fender edge stripe (2 squares wide)
    ctx.fillStyle = (row % 2 === 0) ? '#ffffff' : '#111111';
    ctx.fillRect(222, y, 12, sq);
    ctx.fillStyle = (row % 2 === 0) ? '#111111' : '#ffffff';
    ctx.fillRect(234, y, 12, sq);
  }

  // Subtle trunk lid seam lines
  ctx.strokeStyle = 'rgba(85, 62, 0, 0.42)';
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 14, 172, 232);

  // Gleaming thin silver/chrome center spine molding down trunk lid!
  const spineGrad = ctx.createLinearGradient(123, 0, 133, 0);
  spineGrad.addColorStop(0, '#64748b');
  spineGrad.addColorStop(0.5, '#ffffff');
  spineGrad.addColorStop(1, '#475569');
  ctx.fillStyle = spineGrad;
  ctx.fillRect(124, 6, 8, 244);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLicensePlateTexture(plateText) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e8ecf2';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 8;
  ctx.strokeRect(5, 5, 246, 118);
  ctx.fillStyle = '#b91c1c';
  ctx.font = 'italic 900 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('California', 128, 34);
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '900 54px Impact, "Arial Black", monospace';
  ctx.fillText(plateText || '2HOP260', 128, 92);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFrontGrilleTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#161b22';
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = '#e2e8f0';
  for (let y = 12; y < 90; y += 18) ctx.fillRect(8, y, 240, 5);
  for (let x = 16; x < 248; x += 22) ctx.fillRect(x, 8, 4, 80);
  ctx.fillStyle = '#ffd000';
  ctx.beginPath();
  ctx.moveTo(128, 22); ctx.lineTo(150, 48); ctx.lineTo(128, 74); ctx.lineTo(106, 48);
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(64, 128, 12, 64, 128, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
  grad.addColorStop(0.65, 'rgba(0, 0, 0, 0.36)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  ctx.save();
  ctx.scale(1, 2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  ctx.restore();
  return new THREE.CanvasTexture(c);
}

/**
 * Authentic black-framed illuminated TAXI roof light (hq1.jpg / hqdefault.jpg)!
 */
function createTaxiRoofTexture() {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#15181e';
  ctx.fillRect(0, 0, 192, 64);
  ctx.strokeStyle = '#38404d';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 186, 58);
  ctx.fillStyle = '#fff04d';
  ctx.font = '900 44px Impact, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TAXI', 96, 35);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Iconic 1999 Crazy Taxi spinning "$" Dollar-Sign Octagonal Halo Texture (hq1.jpg)!
 */
function createDollarIconTexture(colorHex) {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, s, s);

  const hexStr = '#' + colorHex.toString(16).padStart(6, '0');

  // Bold 8-sided faceted outer ring (exact shape of the floating orange rings in hq1.jpg!)
  function drawOctagon(r) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const x = 128 + Math.cos(a) * r;
      const y = 128 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  // Dark outline behind octagon ring
  drawOctagon(112);
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 34;
  ctx.stroke();

  // Bright saturated main ring
  drawOctagon(112);
  ctx.strokeStyle = hexStr;
  ctx.lineWidth = 22;
  ctx.stroke();

  // Subtle sunlit highlight rim
  drawOctagon(116);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Chunky centered "$" Dollar Sign with crisp dark outline!
  ctx.font = '900 156px Impact, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 18;
  ctx.strokeStyle = '#111111';
  ctx.strokeText('$', 128, 136);
  ctx.fillStyle = hexStr;
  ctx.fillText('$', 128, 136);
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.strokeText('$', 128, 134);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDropZoneTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(20, 255, 110, 0.28)';
  ctx.fillRect(0, 0, 256, 256);

  const step = 32;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#39ff7a' : '#111111';
    ctx.fillRect(i * step, 0, step, 22);
    ctx.fillRect(i * step, 234, step, 22);
    ctx.fillRect(0, i * step, 22, step);
    ctx.fillRect(234, i * step, 22, step);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DROP', 128, 108);
  ctx.fillText('OFF', 128, 154);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Translucent wavy arcade drop-off barrier wall texture!
 */
function createDropFenceTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0.0, 'rgba(57, 255, 122, 0.0)');
  g.addColorStop(0.28, 'rgba(57, 255, 122, 0.42)');
  g.addColorStop(0.65, 'rgba(34, 255, 96, 0.68)');
  g.addColorStop(1.0, 'rgba(170, 255, 195, 0.92)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);

  // Classic diagonal arcade energy chevron stripes
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  for (let x = -64; x < 320; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 128);
    ctx.lineTo(x + 14, 128);
    ctx.lineTo(x + 56, 18);
    ctx.lineTo(x + 42, 18);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  return tex;
}

/**
 * Paint a stylized 1999 Sega arcade postcard illustration for the Destination PiP box!
 * (Matches the white-framed destination snapshot on the left in hq2.jpg & hq3.jpg!)
 */
function drawLandmarkPostcard(canvas, lm) {
  if (!canvas || !lm) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const mainHex = '#' + lm.color.toString(16).padStart(6, '0');
  const accHex = '#' + lm.accent.toString(16).padStart(6, '0');

  // Bright California cobalt sky + fluffy clouds
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.65);
  sky.addColorStop(0, '#1e5fd4');
  sky.addColorStop(0.65, '#68aef8');
  sky.addColorStop(1, '#cde6ff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(38, 28, 28, 12, 0, 0, Math.PI * 2);
  ctx.ellipse(115, 22, 34, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  if (lm.id === 'beach' || lm.id === 'pier') {
    // Ocean + Golden Sand / Wooden Pier postcard (just like West side beach in hq3.jpg!)
    ctx.fillStyle = '#0e7dc2';
    ctx.fillRect(0, h * 0.56, w, h * 0.18);
    ctx.fillStyle = '#e5cf9c';
    ctx.fillRect(0, h * 0.72, w, h * 0.28);
    if (lm.id === 'pier') {
      ctx.fillStyle = '#a47e53';
      ctx.beginPath();
      ctx.moveTo(42, h); ctx.lineTo(120, h); ctx.lineTo(95, h * 0.54); ctx.lineTo(66, h * 0.54);
      ctx.closePath();
      ctx.fill();
    } else {
      // Coastal boardwalk curve + beach pavilion
      ctx.fillStyle = '#cfd3d8';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.68); ctx.lineTo(w * 0.68, h); ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#4a3d33';
      ctx.fillRect(14, h * 0.48, 52, 24);
    }
    // Signature foreground California palm trees
    for (const px of [106, 132]) {
      ctx.strokeStyle = '#6b4c32';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(px, h * 0.88); ctx.lineTo(px + 6, h * 0.26); ctx.stroke();
      ctx.strokeStyle = '#2d7a36';
      ctx.lineWidth = 4;
      for (let a = 0; a < 6; a++) {
        const ang = (a / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(px + 6, h * 0.26);
        ctx.lineTo(px + 6 + Math.cos(ang) * 24, h * 0.26 + Math.sin(ang) * 16 + 6);
        ctx.stroke();
      }
    }
  } else {
    // Weathered street & sidewalk foreground
    ctx.fillStyle = '#858a92';
    ctx.fillRect(0, h * 0.68, w, h * 0.32);
    ctx.fillStyle = '#d4d7dc';
    ctx.fillRect(0, h * 0.64, w, 9);
    // Perspective street lines
    ctx.strokeStyle = '#f2c12e';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, h * 0.90); ctx.lineTo(w, h * 0.78); ctx.stroke();

    // Angled 3D retail/landmark building perspective (like FILA in hq2.jpg!)
    ctx.fillStyle = '#e8ecf2';
    ctx.beginPath();
    ctx.moveTo(26, h * 0.68); ctx.lineTo(26, h * 0.28); ctx.lineTo(138, h * 0.14); ctx.lineTo(138, h * 0.74);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Colored architectural fascia & windows
    ctx.fillStyle = mainHex;
    ctx.beginPath();
    ctx.moveTo(26, h * 0.28); ctx.lineTo(138, h * 0.14); ctx.lineTo(138, h * 0.38); ctx.lineTo(26, h * 0.44);
    ctx.closePath();
    ctx.fill();

    // Crisp signage text angled on building roof
    ctx.save();
    ctx.translate(82, h * 0.30);
    ctx.rotate(-0.12);
    ctx.fillStyle = accHex;
    ctx.font = '900 16px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lm.name.split(' ')[0], 0, 0);
    ctx.restore();

    // Storefront glass panes
    ctx.fillStyle = '#335c81';
    for (let x = 36; x < 126; x += 22) {
      ctx.fillRect(x, h * 0.48, 16, 22);
    }

    // Landmark special silhouette accents
    if (lm.id === 'church') {
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath(); ctx.moveTo(76, 6); ctx.lineTo(96, 36); ctx.lineTo(56, 36); ctx.closePath(); ctx.fill();
    } else if (lm.id === 'tower') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(79, 4, 4, 24);
    }
  }
}

// -----------------------------------------------------------------------------
// Build Authentic 1999 Crazy Taxi '60s American Convertible Land-Yacht!
// Tuned specifically to nail the iconic rear-3/4 view seen in hqdefault/hq1/hq2/hq3!
// -----------------------------------------------------------------------------
function createDriverHairMesh(driver) {
  const g = new THREE.Group();
  const hairMat = new THREE.MeshLambertMaterial({ color: driver.hairColor });
  if (driver.hairStyle === 'spikes') {
    const spikeGeo = new THREE.ConeGeometry(0.11, 0.34, 5);
    const offsets = [
      [0, 0.24, -0.04, -0.25, 0],
      [-0.12, 0.22, 0.02, -0.1, 0.45],
      [0.12, 0.22, 0.02, -0.1, -0.45],
      [0, 0.21, 0.12, 0.35, 0],
      [0, 0.15, 0.18, 0.65, 0]
    ];
    for (const [x, y, z, rx, rz] of offsets) {
      const s = new THREE.Mesh(spikeGeo, hairMat);
      s.position.set(x, y, z);
      s.rotation.set(rx, 0, rz);
      g.add(s);
    }
  } else if (driver.hairStyle === 'cap') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.245, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    dome.position.set(0, 0.03, 0);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.28), new THREE.MeshLambertMaterial({ color: 0xffd000 }));
    brim.position.set(0, 0.06, -0.18);
    g.add(dome, brim);
  } else if (driver.hairStyle === 'ponytail') {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.245, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), hairMat);
    crown.position.set(0, 0.02, 0.02);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.50, 7), hairMat);
    tail.position.set(0, 0.04, 0.30);
    tail.rotation.x = 1.25;
    g.add(crown, tail);
  } else {
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.44), hairMat);
    top.position.set(0, 0.17, 0.02);
    g.add(top);
  }
  return g;
}

function createTaxiMesh(driver) {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const cabMat = new THREE.MeshPhongMaterial({ color: driver.cabColor, shininess: 120, specular: 0xfffce0 });
  const doorMat = new THREE.MeshPhongMaterial({ map: createCabDoorTexture(driver.cabColor, driver.cabNum), shininess: 95, specular: 0xfff8cc });
  const trunkTopMat = new THREE.MeshPhongMaterial({ map: createCabTrunkTopTexture(driver.cabColor), shininess: 115, specular: 0xfffbe0 });
  const chromeMat = new THREE.MeshPhongMaterial({ color: 0xe8eef5, shininess: 160, specular: 0xffffff });
  const rearFasciaMat = new THREE.MeshPhongMaterial({ color: 0xbac3ce, shininess: 130, specular: 0xffffff });
  const interiorMat = new THREE.MeshLambertMaterial({ color: 0xd4b68c }); // Classic warm tan/camel leather (hqdefault/hq2/hq3!)
  const bootMat = new THREE.MeshLambertMaterial({ color: 0x6b4628 });     // Rich brown folded soft-top boot!
  const floorMat = new THREE.MeshLambertMaterial({ color: 0x1a1e26 });
  const glassMat = new THREE.MeshPhongMaterial({ color: 0x5c7a94, transparent: true, opacity: 0.62, shininess: 140 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfffde7 });
  const brakeMat = new THREE.MeshBasicMaterial({ color: 0xc21414 });
  const reverseMat = new THREE.MeshBasicMaterial({ color: 0xdbe2ea });
  const plateMat = new THREE.MeshBasicMaterial({ map: createLicensePlateTexture(driver.plate) });

  // 1. Long, Wide, Flat '60s American Convertible Hull (exact Impala/Eldorado proportions!)
  const bodyMats = [doorMat, doorMat, cabMat, floorMat, cabMat, cabMat];
  const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.62, 5.25), bodyMats);
  lowerHull.position.set(0, 0.66, 0.04);
  bodyGroup.add(lowerHull);

  // Sculpted front hood with subtle central bulge
  const hoodDeck = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.22, 1.80), cabMat);
  hoodDeck.position.set(0, 1.07, -1.66);
  bodyGroup.add(hoodDeck);

  const hoodBulge = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.10, 1.62), cabMat);
  hoodBulge.position.set(0, 1.18, -1.62);
  bodyGroup.add(hoodBulge);

  const ornament = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.30, 6), chromeMat);
  ornament.rotation.x = -Math.PI / 2;
  ornament.position.set(0, 1.25, -2.42);
  bodyGroup.add(ornament);

  // Iconic Wide Flat Rear Trunk Deck with Top-Edge Checkered Stripes & Center Chrome Spine!
  const trunkDeckMats = [cabMat, cabMat, trunkTopMat, floorMat, cabMat, cabMat];
  const trunkDeck = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.24, 1.56), trunkDeckMats);
  trunkDeck.position.set(0, 1.08, 1.88);
  bodyGroup.add(trunkDeck);

  // Subtle sleek rear quarter-panel edge crests & side chrome spears
  for (const side of [-1, 1]) {
    const fFender = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 1.92), cabMat);
    fFender.position.set(side * 1.04, 1.09, -1.60);
    bodyGroup.add(fFender);

    // Chrome horizontal body molding spear
    const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 5.10), chromeMat);
    sideTrim.position.set(side * 1.21, 0.94, 0.04);
    bodyGroup.add(sideTrim);

    // Chrome side wing mirrors
    const mirrorStem = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.05), chromeMat);
    mirrorStem.position.set(side * 1.24, 1.22, -0.80);
    const mirrorHead = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.08), chromeMat);
    mirrorHead.position.set(side * 1.34, 1.25, -0.80);
    bodyGroup.add(mirrorStem, mirrorHead);
  }

  // 2. Iconic Full-Width Silver/Chrome Rear Taillight Fascia + Twin Round Taillights per side!
  // (Exact rear-view silhouette from hqdefault.jpg, hq1.jpg, hq2.jpg, hq3.jpg!)
  const rearFascia = new THREE.Mesh(new THREE.BoxGeometry(2.30, 0.34, 0.12), rearFasciaMat);
  rearFascia.position.set(0, 0.85, 2.63);
  bodyGroup.add(rearFascia);

  // Chrome trim bars framing top & bottom of rear taillight panel
  const fasciaTopChrome = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.05, 0.16), chromeMat);
  fasciaTopChrome.position.set(0, 1.04, 2.64);
  const fasciaBotChrome = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.05, 0.16), chromeMat);
  fasciaBotChrome.position.set(0, 0.67, 2.64);
  bodyGroup.add(fasciaTopChrome, fasciaBotChrome);

  // Pairs of iconic circular chrome-ringed red taillights on left & right of rear panel!
  for (const tx of [-0.94, -0.66, 0.66, 0.94]) {
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.12, 12), chromeMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(tx, 0.85, 2.67);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.09, 12), brakeMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(tx, 0.85, 2.71);
    bodyGroup.add(bezel, lens);
  }

  // Subtle reverse backup lamp lenses right next to the license plate
  for (const side of [-1, 1]) {
    const revLens = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.08, 10), reverseMat);
    revLens.rotation.x = Math.PI / 2;
    revLens.position.set(side * 0.44, 0.85, 2.70);
    bodyGroup.add(revLens);
  }

  // Crisp Centered California License Plate (1NOM155 / 2HOP260 / 5EXY515 / 4GUS999)
  const plateMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.30), plateMat);
  plateMesh.position.set(0, 0.84, 2.71);
  bodyGroup.add(plateMesh);

  // Classic Front Grille + Quad Round Headlights
  const grille = new THREE.Mesh(
    new THREE.PlaneGeometry(1.58, 0.42),
    new THREE.MeshBasicMaterial({ map: createFrontGrilleTexture() })
  );
  grille.rotation.y = Math.PI;
  grille.position.set(0, 0.78, -2.60);
  bodyGroup.add(grille);

  for (const hx of [-0.98, -0.70, 0.70, 0.98]) {
    const hBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.12, 12), chromeMat);
    hBezel.rotation.x = Math.PI / 2;
    hBezel.position.set(hx, 0.92, -2.58);
    const hBulb = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.08, 12), headMat);
    hBulb.rotation.x = Math.PI / 2;
    hBulb.position.set(hx, 0.92, -2.61);
    bodyGroup.add(hBezel, hBulb);
  }

  // Heavy Sculpted Wrap-Around Chrome Bumpers with Iconic Twin Vertical Bumperettes!
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.50, 0.25, 0.28), chromeMat);
  frontBumper.position.set(0, 0.49, -2.66);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.26, 0.30), chromeMat);
  rearBumper.position.set(0, 0.50, 2.73);
  bodyGroup.add(frontBumper, rearBumper);

  // Twin vertical bumper guards on BOTH left and right sides (exact detail in hq1.jpg!)
  for (const bx of [-0.84, -0.68, 0.68, 0.84]) {
    const rb = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.18), chromeMat);
    rb.position.set(bx, 0.54, 2.84);
    bodyGroup.add(rb);
  }
  for (const bx of [-0.74, 0.74]) {
    const fb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.22), chromeMat);
    fb.position.set(bx, 0.54, -2.76);
    bodyGroup.add(fb);

    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.42, 8), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(bx * 0.85, 0.33, 2.72);
    bodyGroup.add(pipe);
  }

  // 3. Tan/Camel Open Convertible Cabin + Dark Brown Folded Convertible Top Boot!
  const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.14, 1.98), floorMat);
  cabinFloor.position.set(0, 0.94, 0.10);
  bodyGroup.add(cabinFloor);

  const frontSeatBase = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.22, 0.62), interiorMat);
  frontSeatBase.position.set(0, 1.06, -0.14);
  const frontSeatBack = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.42, 0.16), interiorMat);
  frontSeatBack.position.set(0, 1.28, 0.14);
  frontSeatBack.rotation.x = -0.14;

  const rearSeatBase = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.22, 0.58), interiorMat);
  rearSeatBase.position.set(0, 1.06, 0.64);
  const rearSeatBack = new THREE.Mesh(new THREE.BoxGeometry(1.90, 0.42, 0.18), interiorMat);
  rearSeatBack.position.set(0, 1.28, 0.92);
  rearSeatBack.rotation.x = -0.16;
  bodyGroup.add(frontSeatBase, frontSeatBack, rearSeatBase, rearSeatBack);

  // Dark brown folded convertible soft-top boot sitting behind rear seat!
  const topBoot = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.22, 0.34), bootMat);
  topBoot.position.set(0, 1.22, 1.14);
  bodyGroup.add(topBoot);

  // Dashboard + Chrome-rimmed Steering Wheel
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.24, 0.34), bootMat);
  dash.position.set(0, 1.20, -0.70);
  bodyGroup.add(dash);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(-0.50, 1.32, -0.48);
  steeringWheel.rotation.x = 0.48;
  const swRim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.032, 8, 16), chromeMat);
  const swSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.03), chromeMat);
  steeringWheel.add(swRim, swSpoke);
  bodyGroup.add(steeringWheel);

  // 4. Swept Chrome-Framed Windshield + Black-Cased Glowing Yellow "TAXI" Roof Sign (hq1.jpg!)
  const windshieldGroup = new THREE.Group();
  windshieldGroup.position.set(0, 1.44, -0.76);
  windshieldGroup.rotation.x = 0.42;
  const glass = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.60, 0.06), glassMat);
  const topFrame = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.08, 0.10), chromeMat);
  topFrame.position.y = 0.31;
  const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.64, 0.10), chromeMat);
  leftPillar.position.x = -1.04;
  const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.64, 0.10), chromeMat);
  rightPillar.position.x = 1.04;
  const rearViewMirror = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.06), floorMat);
  rearViewMirror.position.set(0, 0.18, 0.08);
  windshieldGroup.add(glass, topFrame, leftPillar, rightPillar, rearViewMirror);
  bodyGroup.add(windshieldGroup);

  const roofSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.28, 0.28),
    new THREE.MeshBasicMaterial({ map: createTaxiRoofTexture() })
  );
  roofSign.position.set(0, 1.86, -0.60);
  bodyGroup.add(roofSign);

  // Twin Flexible Rear-Fender Whip Antennas (left & right — signature detail in hq1/hq2/hq3!)
  const antennaPivots = [];
  for (const side of [-1, 1]) {
    const ap = new THREE.Group();
    ap.position.set(side * 1.06, 1.22, 1.72);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 1.15, 5), chromeMat);
    rod.position.y = 0.57;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), chromeMat);
    tip.position.y = 1.16;
    ap.add(rod, tip);
    bodyGroup.add(ap);
    antennaPivots.push(ap);
  }

  // 5. Recognizable Crazy Taxi Driver (natural arcade proportions from rear view!)
  const driverGroup = new THREE.Group();
  driverGroup.position.set(-0.50, 1.18, -0.06);
  const driverTorsoMat = new THREE.MeshLambertMaterial({ color: driver.shirtColor });
  const driverSkinMat = new THREE.MeshLambertMaterial({ color: driver.skinColor });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.54, 0.34), driverTorsoMat);
  torso.position.set(0, 0.24, 0);
  const armGeo = new THREE.BoxGeometry(0.14, 0.14, 0.44);
  const lArm = new THREE.Mesh(armGeo, driverSkinMat);
  lArm.position.set(-0.28, 0.30, -0.24);
  const rArm = new THREE.Mesh(armGeo, driverSkinMat);
  rArm.position.set(0.26, 0.30, -0.24);

  const driverHeadGroup = new THREE.Group();
  driverHeadGroup.position.set(0, 0.66, -0.02);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.225, 10, 10), driverSkinMat);
  const shades = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.10), floorMat);
  shades.position.set(0, 0.02, -0.20);
  driverHeadGroup.add(head, shades);

  let driverHairMesh = createDriverHairMesh(driver);
  driverHeadGroup.add(driverHairMesh);

  driverGroup.add(torso, lArm, rArm, driverHeadGroup);
  bodyGroup.add(driverGroup);

  // 6. Back-seat Passenger Figure (visible & bouncing while carrying a fare, like hq2/hq3!)
  const passengerSeatGroup = new THREE.Group();
  passengerSeatGroup.position.set(0.18, 1.18, 0.62);
  const pTorsoMat = new THREE.MeshLambertMaterial({ color: 0xe67e22 });
  const pTorso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.34), pTorsoMat);
  pTorso.position.set(0, 0.24, 0);
  const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.21, 8, 8), new THREE.MeshLambertMaterial({ color: 0xd9a06c }));
  pHead.position.set(0, 0.64, 0);
  const pHair = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), new THREE.MeshLambertMaterial({ color: 0x2b3a55 }));
  pHair.position.set(0, 0.66, 0.02);
  const pArm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.44, 0.13), pTorsoMat);
  pArm.position.set(0.34, 0.52, 0);
  pArm.rotation.z = -0.38;
  passengerSeatGroup.add(pTorso, pHead, pHair, pArm);
  passengerSeatGroup.visible = false;
  bodyGroup.add(passengerSeatGroup);

  // 7. Crazy Dash Twin Turbo Exhaust Flames!
  const flameGroup = new THREE.Group();
  const flameMatOuter = new THREE.MeshBasicMaterial({ color: 0xff7b00, transparent: true, opacity: 0.88 });
  const flameMatInner = new THREE.MeshBasicMaterial({ color: 0x72efdd, transparent: true, opacity: 0.96 });
  for (const sx of [-0.62, 0.62]) {
    const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.95, 6), flameMatOuter);
    f1.rotation.x = Math.PI / 2;
    f1.position.set(sx, 0.34, 3.72);
    const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.20, 6), flameMatInner);
    f2.rotation.x = Math.PI / 2;
    f2.position.set(sx, 0.34, 3.40);
    flameGroup.add(f1, f2);
  }
  flameGroup.visible = false;
  bodyGroup.add(flameGroup);

  // 8. Classic Whitewall Tires & Deep-Dish Chrome Hubcaps!
  const tireGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.38, 16);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshLambertMaterial({ color: 0x15181e });
  const whitewallGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.40, 16);
  whitewallGeo.rotateZ(Math.PI / 2);
  const whitewallMat = new THREE.MeshLambertMaterial({ color: 0xf4f6f9 });
  const hubGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.42, 12);
  hubGeo.rotateZ(Math.PI / 2);
  const spinnerGeo = new THREE.BoxGeometry(0.45, 0.06, 0.24);

  const wheels = [];
  const frontPivots = [];
  const wheelPos = [
    [-1.18, 0.45, -1.60, true],
    [ 1.18, 0.45, -1.60, true],
    [-1.18, 0.45,  1.56, false],
    [ 1.18, 0.45,  1.56, false]
  ];
  for (const [wx, wy, wz, isFront] of wheelPos) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, wy, wz);
    const wMesh = new THREE.Group();
    wMesh.add(
      new THREE.Mesh(tireGeo, tireMat),
      new THREE.Mesh(whitewallGeo, whitewallMat),
      new THREE.Mesh(hubGeo, chromeMat),
      new THREE.Mesh(spinnerGeo, chromeMat)
    );
    pivot.add(wMesh);
    root.add(pivot);
    wheels.push(wMesh);
    if (isFront) frontPivots.push(pivot);
  }

  // 9. Soft Contact Drop Shadow Plane underneath the cab
  const groundShadow = new THREE.Group();
  const shadowMat = new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    transparent: true,
    depthWrite: false
  });
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.25, 6.2), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  groundShadow.add(shadowPlane);
  groundShadow.shadowMat = shadowMat;

  return {
    root,
    bodyGroup,
    wheels,
    frontPivots,
    brakeMat,
    reverseMat,
    flameGroup,
    passengerSeatGroup,
    pTorsoMat,
    cabMat,
    doorMat,
    trunkTopMat,
    plateMat,
    driverTorsoMat,
    driverSkinMat,
    driverGroup,
    driverHeadGroup,
    setDriverAppearance(nextDriver) {
      cabMat.color.setHex(nextDriver.cabColor);
      doorMat.map = createCabDoorTexture(nextDriver.cabColor, nextDriver.cabNum);
      doorMat.needsUpdate = true;
      trunkTopMat.map = createCabTrunkTopTexture(nextDriver.cabColor);
      trunkTopMat.needsUpdate = true;
      plateMat.map = createLicensePlateTexture(nextDriver.plate);
      plateMat.needsUpdate = true;
      driverTorsoMat.color.setHex(nextDriver.shirtColor);
      driverSkinMat.color.setHex(nextDriver.skinColor);
      driverHeadGroup.remove(driverHairMesh);
      driverHairMesh = createDriverHairMesh(nextDriver);
      driverHeadGroup.add(driverHairMesh);
    },
    steeringWheel,
    antennaPivots,
    groundShadow
  };
}

// -----------------------------------------------------------------------------
// Build Giant Floating 3D Glossy Green Overhead Navigation Arrow (hq2 / hq3!)
// -----------------------------------------------------------------------------
function createOverheadArrow() {
  const pivot = new THREE.Group();
  const shape = new THREE.Shape();
  // Bold chunky Sega NAOMI Crazy Taxi 3D arrow silhouette
  shape.moveTo(0, 0.98);
  shape.lineTo(0.76, 0.08);
  shape.lineTo(0.32, 0.08);
  shape.lineTo(0.32, -0.84);
  shape.lineTo(-0.32, -0.84);
  shape.lineTo(-0.32, 0.08);
  shape.lineTo(-0.76, 0.08);
  shape.closePath();

  const extrude = new THREE.ExtrudeGeometry(shape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2
  });
  extrude.center();
  extrude.rotateX(-Math.PI / 2);

  const mat = new THREE.MeshPhongMaterial({
    color: 0x1fd855,
    emissive: 0x0a6624,
    emissiveIntensity: 0.42,
    shininess: 130,
    specular: 0xeaffef
  });

  const mesh = new THREE.Mesh(extrude, mat);
  // Tilted toward the camera so the iconic chunky 3D arrowhead silhouette reads clearly from every angle!
  pivot.rotation.x = 0.62;
  pivot.add(mesh);
  return { pivot, mesh, mat };
}

// -----------------------------------------------------------------------------
// Build Iconic Passenger with Giant Spinning "$" Dollar-Sign Ring (hq1.jpg!)
// -----------------------------------------------------------------------------
const dollarTexCache = new Map();
function getDollarTexture(colorHex) {
  if (!dollarTexCache.has(colorHex)) {
    dollarTexCache.set(colorHex, createDollarIconTexture(colorHex));
  }
  return dollarTexCache.get(colorHex);
}

function createPassengerVisual(colorHex) {
  const group = new THREE.Group();

  // Concentric glowing colored pickup circle on street (exact match to hq1.jpg!)
  const ringMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(4.5, 5.7, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.28;
  group.add(ring);

  const innerRing = new THREE.Mesh(
    new THREE.RingGeometry(2.8, 3.35, 20),
    new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
  );
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.27;
  group.add(innerRing);

  // Subtle translucent vertical aura
  const auraMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const aura = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.1, 4.2, 16, 1, true), auraMat);
  aura.position.y = 2.2;
  group.add(aura);

  // Stylized 1999 arcade pedestrian waving enthusiastically for a cab!
  const person = new THREE.Group();
  const pantsMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const lLeg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.96, 0.28), pantsMat);
  lLeg.position.set(-0.18, 0.48, 0);
  const rLeg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.96, 0.28), pantsMat);
  rLeg.position.set(0.18, 0.48, 0);
  const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.88, 0.42), new THREE.MeshLambertMaterial({ color: colorHex }));
  shirt.position.y = 1.40;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.30, 8, 8), new THREE.MeshLambertMaterial({ color: 0xf1c27d }));
  head.position.y = 2.12;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.31, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshLambertMaterial({ color: 0x2b1d12 }));
  hair.position.y = 2.16;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.84, 0.20), new THREE.MeshLambertMaterial({ color: colorHex }));
  arm.position.set(0.50, 1.92, 0);
  arm.rotation.z = -0.35;
  person.add(lLeg, rLeg, shirt, head, hair, arm);
  group.add(person);

  // ICONIC GIANT FLOATING SPINNING "$" DOLLAR-SIGN OCTAGONAL RING (hq1.jpg!)
  const badge = new THREE.Group();
  const dollarMat = new THREE.MeshBasicMaterial({
    map: getDollarTexture(colorHex),
    transparent: true,
    alphaTest: 0.12,
    side: THREE.DoubleSide
  });
  const p1 = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 3.5), dollarMat);
  const p2 = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 3.5), dollarMat);
  p2.rotation.y = Math.PI / 2;
  badge.add(p1, p2);
  badge.position.y = 4.65;
  group.add(badge);

  return { group, ring, aura, person, arm, badge };
}

// -----------------------------------------------------------------------------
// Build Sculpted 1999 Arcade Traffic Vehicles (Sedans, Vans, Buses, Cable Cars!)
// -----------------------------------------------------------------------------
let sharedTrafficShadowMat = null;
function getTrafficShadowMat() {
  if (!sharedTrafficShadowMat) {
    sharedTrafficShadowMat = new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      opacity: 0.72,
      depthWrite: false
    });
  }
  return sharedTrafficShadowMat;
}

function createTrafficCarMesh(colorHex, vehicleKind) {
  const g = new THREE.Group();
  const isBus = vehicleKind === 'bus';
  const isCableCar = vehicleKind === 'cablecar';
  const isSuv = vehicleKind === 'suv';

  const w = isBus ? 2.65 : (isCableCar ? 2.55 : (isSuv ? 2.22 : 2.12));
  const h = isBus ? 2.55 : (isCableCar ? 2.65 : (isSuv ? 1.15 : 0.88));
  const l = isBus ? 8.6 : (isCableCar ? 7.8 : (isSuv ? 4.8 : 4.5));

  const bodyMat = new THREE.MeshPhongMaterial({ color: colorHex, shininess: 70, specular: 0xdbeafe });
  const glassMat = new THREE.MeshPhongMaterial({ color: 0x3b5875, shininess: 110, specular: 0xbae6fd });
  const chromeMat = new THREE.MeshPhongMaterial({ color: 0xdce4ed, shininess: 110 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xd61f1f });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff8d6 });

  if (isCableCar) {
    // Iconic San Francisco Maroon & Cream Cable Car!
    const lower = new THREE.Mesh(new THREE.BoxGeometry(w, 1.15, l), new THREE.MeshLambertMaterial({ color: 0x8b1e24 }));
    lower.position.y = 1.0;
    const upper = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 1.15, l - 0.6), new THREE.MeshLambertMaterial({ color: 0xf4e8c1 }));
    upper.position.y = 2.15;
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, 0.72, l - 1.0), glassMat);
    winBand.position.y = 2.15;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.34, l + 0.2), new THREE.MeshLambertMaterial({ color: 0x5c3a21 }));
    roof.position.y = 2.88;
    const clerestory = new THREE.Mesh(new THREE.BoxGeometry(w * 0.55, 0.28, l * 0.68), new THREE.MeshLambertMaterial({ color: 0x8b1e24 }));
    clerestory.position.y = 3.16;
    const goldStripe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.14, l + 0.04), new THREE.MeshLambertMaterial({ color: 0xf4b41a }));
    goldStripe.position.y = 1.54;
    g.add(lower, upper, winBand, roof, clerestory, goldStripe);
  } else if (isBus) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), bodyMat);
    body.position.y = h * 0.5 + 0.42;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.34, l + 0.02), new THREE.MeshLambertMaterial({ color: 0xf8fafc }));
    stripe.position.y = 1.38;
    const winStrip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.85, l * 0.86), glassMat);
    winStrip.position.y = 2.15;
    g.add(body, stripe, winStrip);
  } else {
    // Sculpted Sedan or SUV with cabin greenhouse, chrome bumpers, headlights & taillights (hq2/hq3!)
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), bodyMat);
    body.position.y = h * 0.5 + 0.42;
    g.add(body);

    const cabLen = isSuv ? l * 0.68 : l * 0.50;
    const cabH = isSuv ? 0.82 : 0.68;
    const cabZ = isSuv ? 0.36 : 0.18;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, cabH, cabLen), bodyMat);
    cabin.position.set(0, h + 0.42 + cabH * 0.45, cabZ);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, cabH * 0.72, cabLen * 0.88), glassMat);
    glass.position.set(0, h + 0.42 + cabH * 0.46, cabZ);
    g.add(cabin, glass);
  }

  // Front & Rear Chrome Bumpers + Headlights + Red Taillights
  const fBump = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.22, 0.20), chromeMat);
  fBump.position.set(0, 0.48, -l * 0.5 - 0.04);
  const rBump = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.22, 0.20), chromeMat);
  rBump.position.set(0, 0.48, l * 0.5 + 0.04);
  g.add(fBump, rBump);

  for (const sx of [-w * 0.34, w * 0.34]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.20, 0.08), headMat);
    hl.position.set(sx, 0.88, -l * 0.5 - 0.02);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.20, 0.08), tailMat);
    tl.position.set(sx, 0.88, l * 0.5 + 0.02);
    g.add(hl, tl);
  }

  // Wheels
  const wheelMat = new THREE.MeshLambertMaterial({ color: 0x14171d });
  const hubMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
  const wGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 10);
  wGeo.rotateZ(Math.PI / 2);
  const hGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.34, 8);
  hGeo.rotateZ(Math.PI / 2);
  const zOff = l * 0.33;
  for (const [wx, wz] of [[-w * 0.5, -zOff], [w * 0.5, -zOff], [-w * 0.5, zOff], [w * 0.5, zOff]]) {
    const wm = new THREE.Mesh(wGeo, wheelMat);
    wm.position.set(wx, 0.42, wz);
    const hm = new THREE.Mesh(hGeo, hubMat);
    hm.position.set(wx, 0.42, wz);
    g.add(wm, hm);
  }

  // Enable directional sun shadows on traffic vehicles
  g.traverse((obj) => {
    if (obj.isMesh) obj.castShadow = true;
  });

  // Contact Drop Shadow underneath every traffic car (crucial for grounded NAOMI look!)
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.28, l * 1.15), getTrafficShadowMat());
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.24;
  shadow.castShadow = false;
  g.add(shadow);

  return g;
}

// -----------------------------------------------------------------------------
// Main CRAZY TAXI Three.js Game Class
// -----------------------------------------------------------------------------
export class CrazyTaxiGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.audio = new CrazyAudio();
    this.driverIdx = 0;

    // Mode: 'TITLE' | 'PLAYING' | 'GAME_OVER'
    this.mode = 'TITLE';
    this.paused = false;

    // Arcade session telemetry
    this.clock = INITIAL_CLOCK;
    this.earnings = 0;
    this.customersServed = 0;
    this.bestEarnings = this._loadHighScore();
    this.lastCountdownSec = 11;

    // Active fare, combo & HUD animation state
    this.activeFare = null;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.calloutTimer = 0;
    this.voiceCaptionTimer = 0;
    this.timeBonusTimer = 0;
    this.cameraShake = 0;

    // Input state
    this.keys = {};
    this.touch = { left: false, right: false, gas: false, brake: false, drift: false, dash: false };
    this.prevDashBtn = false;
    this.prevHornBtn = false;
    this.prevStartBtn = false;
    this.brakeReleaseDashWindow = 0;
    this.gamepadConnected = false;

    // Cab physics state
    this.cab = {
      x: 0, y: 0, z: 165,
      vx: 0, vy: 0, vz: 0,
      heading: 0,
      speed: 0,
      steerAngle: 0,
      grounded: true,
      airtime: 0,
      drifting: false,
      driftAccum: 0,
      dashTimer: 0,
      dashCooldown: 0,
      pitch: 0,
      roll: 0,
      gear: 'D'
    };

    // World entities & arcade FX pools
    this.cityData = generateCityData();
    this.propMeshes = [];
    this.pedestrians = [];
    this.sailboats = [];
    this.traffic = [];
    this.passengers = [];
    this.smokeParticles = [];
    this.cashParticles = [];
    this.sparkParticles = [];
    this.skidMarks = [];
    this.skidCursor = 0;
    this.skyDome = null;
    this.sunLight = null;
    this.sunTarget = null;
    this._projVec = new THREE.Vector3();

    this.audio.onVoiceCaption = (speaker, text, role, durationMs) => {
      this._showVoiceCaption(speaker, text, role, (durationMs || 2200) / 1000);
    };

    this._initThree();
    this._initTraffic();
    this._spawnInitialPassengers();
    this._bindEvents();
    this._updateDriverUi();
    this._updateHud();

    this.lastTime = 0;
    this.frameCount = 0;
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  get driver() {
    return DRIVERS[this.driverIdx] || DRIVERS[0];
  }

  _loadHighScore() {
    try {
      const v = parseInt(localStorage.getItem(HIGH_SCORE_KEY), 10);
      return Number.isFinite(v) && v > 0 ? v : 0;
    } catch (_) {
      return 0;
    }
  }

  _saveHighScore(val) {
    try {
      localStorage.setItem(HIGH_SCORE_KEY, String(Math.round(val)));
    } catch (_) {
      // ignore storage errors
    }
  }

  _initThree() {
    const renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer = renderer;

    const scene = new THREE.Scene();
    // Crisp California sky fallback + airy sunlit coastal haze matching NAOMI footage
    scene.background = new THREE.Color(0x3d90fa);
    scene.fog = new THREE.Fog(0xaed4fa, 225, 610);
    this.scene = scene;

    const camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.5, 1100);
    this.camera = camera;
    scene.add(camera);

    // Sun-drenched 1999 Sega NAOMI arcade daylight + moving directional shadow frustum
    const hemi = new THREE.HemisphereLight(0xdaf0ff, 0x8a7d6c, 1.05);
    scene.add(hemi);

    const sunTarget = new THREE.Object3D();
    sunTarget.position.set(0, 0, 165);
    scene.add(sunTarget);
    this.sunTarget = sunTarget;

    const sun = new THREE.DirectionalLight(0xfff4d6, 1.55);
    sun.position.set(65, 110, 220);
    sun.target = sunTarget;
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 280;
    sun.shadow.camera.left = -78;
    sun.shadow.camera.right = 78;
    sun.shadow.camera.top = 78;
    sun.shadow.camera.bottom = -78;
    sun.shadow.bias = -0.0008;
    scene.add(sun);
    this.sunLight = sun;

    // Giant Floating 3D Glossy Green Overhead Arrow anchored in top-center of camera view!
    this.arrow = createOverheadArrow();
    this.arrow.pivot.position.set(0, 1.48, -4.65);
    this.arrow.pivot.scale.set(0.72, 0.72, 0.72);
    camera.add(this.arrow.pivot);

    // Build Sunny 1999 San Francisco City + Painted Cumulus Sky Dome + Street Life
    const built = buildCityScene(THREE, scene, this.cityData);
    this.propMeshes = built.propMeshes;
    this.skyDome = built.skyDome;
    this.pedestrians = built.pedestrians || [];
    this.sailboats = built.sailboats || [];

    // Build Yellow Convertible Taxi + Ground Contact Shadow (enable real shadows on cab!)
    this.taxiVisual = createTaxiMesh(this.driver);
    this.taxiVisual.root.traverse((obj) => {
      if (obj.isMesh) obj.castShadow = true;
    });
    scene.add(this.taxiVisual.root);
    scene.add(this.taxiVisual.groundShadow);

    // Build Reusable Drop-Off Zone with Checkered Pad + Wavering Translucent Green Barrier Fence!
    const dropGroup = new THREE.Group();
    const dropPad = new THREE.Mesh(
      new THREE.PlaneGeometry(22, 22),
      new THREE.MeshBasicMaterial({ map: createDropZoneTexture(), transparent: true, side: THREE.DoubleSide })
    );
    dropPad.rotation.x = -Math.PI / 2;
    dropPad.position.y = 0.30;

    const fenceTex = createDropFenceTexture();
    const dropFence = new THREE.Mesh(
      new THREE.CylinderGeometry(11.4, 11.4, 4.4, 24, 1, true),
      new THREE.MeshBasicMaterial({
        map: fenceTex,
        transparent: true,
        opacity: 0.80,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    dropFence.position.y = 2.3;

    const dropBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(7.0, 9.2, 100, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x39ff7a, transparent: true, opacity: 0.17, side: THREE.DoubleSide, depthWrite: false })
    );
    dropBeam.position.y = 50;
    dropGroup.add(dropPad, dropFence, dropBeam);
    dropGroup.visible = false;
    scene.add(dropGroup);
    this.dropZone = { group: dropGroup, beam: dropBeam, fence: dropFence, fenceTex };

    // Tire smoke particle pool
    const smokeGeo = new THREE.DodecahedronGeometry(0.55, 0);
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(
        smokeGeo,
        new THREE.MeshBasicMaterial({ color: 0xf4f7fb, transparent: true, opacity: 0 })
      );
      m.visible = false;
      scene.add(m);
      this.smokeParticles.push({ mesh: m, life: 0, maxLife: 0.45, vx: 0, vy: 0, vz: 0 });
    }

    // 3D Flying Cash Bill particle pool (iconic Crazy Taxi money burst on stunts & drop-offs!)
    const cashCanvas = document.createElement('canvas');
    cashCanvas.width = 64;
    cashCanvas.height = 32;
    const cctx = cashCanvas.getContext('2d');
    cctx.fillStyle = '#22c55e';
    cctx.fillRect(0, 0, 64, 32);
    cctx.strokeStyle = '#14532d';
    cctx.lineWidth = 4;
    cctx.strokeRect(2, 2, 60, 28);
    cctx.fillStyle = '#dcfce7';
    cctx.font = '900 22px Impact, sans-serif';
    cctx.textAlign = 'center';
    cctx.textBaseline = 'middle';
    cctx.fillText('$', 32, 17);
    const cashTex = new THREE.CanvasTexture(cashCanvas);
    cashTex.colorSpace = THREE.SRGBColorSpace;
    const cashGeo = new THREE.PlaneGeometry(0.85, 0.42);
    const cashMat = new THREE.MeshBasicMaterial({ map: cashTex, side: THREE.DoubleSide });
    for (let i = 0; i < 28; i++) {
      const m = new THREE.Mesh(cashGeo, cashMat);
      m.visible = false;
      scene.add(m);
      this.cashParticles.push({ mesh: m, life: 0, maxLife: 1.05, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0 });
    }

    // Arcade collision spark burst pool
    const sparkGeo = new THREE.BoxGeometry(0.18, 0.18, 0.55);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffd000 });
    for (let i = 0; i < 20; i++) {
      const m = new THREE.Mesh(sparkGeo, sparkMat);
      m.visible = false;
      scene.add(m);
      this.sparkParticles.push({ mesh: m, life: 0, maxLife: 0.35, vx: 0, vy: 0, vz: 0 });
    }

    // Persistent asphalt tire skid mark decal ring buffer (Crazy Drift & hard braking!)
    const skidGeo = new THREE.PlaneGeometry(0.42, 1.35);
    skidGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 96; i++) {
      const sm = new THREE.Mesh(
        skidGeo,
        new THREE.MeshBasicMaterial({
          color: 0x14161a,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -5
        })
      );
      sm.visible = false;
      scene.add(sm);
      this.skidMarks.push({ mesh: sm, life: 0, maxLife: 5.5 });
    }

    this._resize();
  }

  _resize() {
    const parent = this.canvas.parentElement;
    const w = Math.max(320, parent ? parent.clientWidth : window.innerWidth);
    const h = Math.max(200, parent ? parent.clientHeight : window.innerHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _initTraffic() {
    // 1999 realistic muted/vibrant California street traffic colors (hq2 / hq3!)
    const colors = [0x6e8b82, 0x3b4f6b, 0x9b2c2c, 0x4b5563, 0xd8dce0, 0xb87333, 0x2f5d62, 0x7c5c8a];
    let idx = 0;

    for (let i = 0; i < ROAD_COORDS.length; i++) {
      const coord = ROAD_COORDS[i];
      for (const axis of ['z', 'x']) {
        for (const dir of [-1, 1]) {
          if ((idx % 2) === 0) {
            const onCableAve = axis === 'z' && (coord === -80 || coord === 0);
            const vehicleKind = onCableAve
              ? 'cablecar'
              : (idx % 10 === 0 ? 'bus' : (idx % 4 === 0 ? 'suv' : 'sedan'));
            const isLarge = vehicleKind === 'bus' || vehicleKind === 'cablecar';
            const laneOffset = onCableAve ? 4.2 : 5.4;
            const posAlong = -210 + ((idx * 97) % 420);
            const x = axis === 'z' ? coord + (dir > 0 ? -laneOffset : laneOffset) : posAlong;
            const z = axis === 'x' ? coord + (dir > 0 ? laneOffset : -laneOffset) : posAlong;
            const color = vehicleKind === 'bus' ? 0x1e40af : colors[idx % colors.length];
            const mesh = createTrafficCarMesh(color, vehicleKind);
            this.scene.add(mesh);

            this.traffic.push({
              mesh,
              axis,
              coord,
              dir,
              laneOffset,
              x, z,
              speed: vehicleKind === 'cablecar' ? 9.5 : (vehicleKind === 'bus' ? 11.5 : 15 + (idx % 4) * 2.5),
              halfW: isLarge ? 1.45 : 1.15,
              halfL: isLarge ? 4.2 : 2.3,
              nearMissCooldown: 0
            });
          }
          idx++;
        }
      }
    }
  }

  _spawnInitialPassengers() {
    for (const p of this.passengers) {
      this.scene.remove(p.visual.group);
    }
    this.passengers = [];
    for (let i = 0; i < 9; i++) {
      this._spawnOnePassenger();
    }
  }

  _spawnOnePassenger() {
    const spots = this.cityData.passengerSpots;
    for (let attempt = 0; attempt < 25; attempt++) {
      const spot = spots[Math.floor(Math.random() * spots.length)];
      const dCab = Math.hypot(spot.x - this.cab.x, spot.z - this.cab.z);
      if (dCab < 34) continue;
      let tooClose = false;
      for (const other of this.passengers) {
        if (Math.hypot(spot.x - other.x, spot.z - other.z) < 52) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      const candidates = LANDMARKS.filter((lm) => Math.hypot(lm.dropX - spot.x, lm.dropZ - spot.z) >= 105);
      const dest = candidates[Math.floor(Math.random() * candidates.length)] || LANDMARKS[0];
      const dist = Math.hypot(dest.dropX - spot.x, dest.dropZ - spot.z);

      // Authentic 4-tier 1999 Crazy Taxi color-coded distance scale (Green / Yellow / Orange / Red)!
      let color, colorName, baseFare, fareTime;
      if (dist >= 325) {
        color = 0x22ee55; colorName = 'GREEN';  baseFare = 320; fareTime = 27;
      } else if (dist >= 225) {
        color = 0xffe024; colorName = 'YELLOW'; baseFare = 215; fareTime = 21;
      } else if (dist >= 150) {
        color = 0xff6e1a; colorName = 'ORANGE'; baseFare = 145; fareTime = 16;
      } else {
        color = 0xff2b2b; colorName = 'RED';    baseFare = 105; fareTime = 13;
      }

      const visual = createPassengerVisual(color);
      const gy = getGroundHeight(spot.x, spot.z);
      visual.group.position.set(spot.x, gy, spot.z);
      this.scene.add(visual.group);

      this.passengers.push({
        x: spot.x,
        z: spot.z,
        y: gy,
        dest,
        dist,
        color,
        colorName,
        baseFare,
        fareTime,
        visual
      });
      return;
    }
  }

  // ---------------------------------------------------------------------------
  // Game Lifecycle
  // ---------------------------------------------------------------------------
  selectDriver(idx, speakPreview = false) {
    this.driverIdx = (idx + DRIVERS.length) % DRIVERS.length;
    this.taxiVisual.setDriverAppearance(this.driver);
    this._updateDriverUi();
    if (speakPreview) {
      this.audio.speakDriverSelect(this.driver);
    }
  }

  startGame() {
    this.audio.unlock();
    this.audio.playPickup();
    this.audio.startMusic();

    this.mode = 'PLAYING';
    this.paused = false;
    this.clock = INITIAL_CLOCK;
    this.earnings = 0;
    this.customersServed = 0;
    this.activeFare = null;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.cameraShake = 0;
    this.lastCountdownSec = 11;
    this.dropZone.group.visible = false;
    this.taxiVisual.passengerSeatGroup.visible = false;

    const startX = 0;
    const startZ = 168;
    this.cab = {
      x: startX,
      y: getGroundHeight(startX, startZ),
      z: startZ,
      vx: 0, vy: 0, vz: 0,
      heading: 0,
      speed: 0,
      steerAngle: 0,
      grounded: true,
      airtime: 0,
      drifting: false,
      driftAccum: 0,
      dashTimer: 0,
      dashCooldown: 0,
      pitch: 0,
      roll: 0,
      gear: 'D'
    };

    for (const p of this.propMeshes) {
      p.x = p.homeX; p.y = p.homeY; p.z = p.homeZ;
      p.vx = p.vy = p.vz = 0;
      p.rx = p.ry = p.rz = 0;
      p.vrx = p.vry = p.vrz = 0;
      p.knocked = false;
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.rotation.set(0, 0, 0);
    }
    for (const sk of this.skidMarks) {
      sk.life = 0;
      sk.mesh.visible = false;
    }
    for (const cp of this.cashParticles) {
      cp.life = 0;
      cp.mesh.visible = false;
    }
    for (const sp of this.sparkParticles) {
      sp.life = 0;
      sp.mesh.visible = false;
    }

    this._spawnInitialPassengers();
    this._syncOverlays();
    // Iconic giant orange-red "GO!" callout + Announcer "Hey hey hey! Make some crazy money! Ready? GO!"
    this._showCallout('GO!', '#ff5a00', 1.1, true);
    this.audio.speakStartGo(this.driver);
    this._updateHud();
  }

  _endGame() {
    this.mode = 'GAME_OVER';
    this.audio.setDriveState(0, 0, false, false);
    this.audio.stopMusic();
    this.audio.playTimeOver();

    const sl = document.getElementById('dash-speedlines');
    if (sl) sl.classList.remove('active');

    if (this.earnings > this.bestEarnings) {
      this.bestEarnings = Math.round(this.earnings);
      this._saveHighScore(this.bestEarnings);
    }
    const lic = computeLicenseRank(this.earnings);
    this.audio.speakTimeOver(lic.rank, lic.title);
    this._syncOverlays();
    this._updateHud();
  }

  // ---------------------------------------------------------------------------
  // Input Aggregation (Keyboard + Gamepad + Ergonomic Touch Deck)
  // ---------------------------------------------------------------------------
  _readInput() {
    const k = this.keys;
    const t = this.touch;

    let steer = 0;
    if (k.ArrowLeft || k.KeyA || t.left) steer += 1;
    if (k.ArrowRight || k.KeyD || t.right) steer -= 1;

    let gas = (k.ArrowUp || k.KeyW || t.gas) ? 1 : 0;
    let brake = (k.ArrowDown || k.KeyS || t.brake) ? 1 : 0;
    let drift = !!(k.Space || t.drift);
    let dashHeld = !!(k.ShiftLeft || k.ShiftRight || t.dash);
    let hornHeld = !!(k.KeyH);
    let startHeld = false;

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let anyPad = false;
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (!p || !p.connected) continue;
      anyPad = true;

      const ax = p.axes && p.axes.length > 0 ? p.axes[0] : 0;
      if (Math.abs(ax) > 0.16) steer = clamp(-ax, -1, 1);
      if (p.buttons[14] && p.buttons[14].pressed) steer = 1;
      if (p.buttons[15] && p.buttons[15].pressed) steer = -1;

      const rt = p.buttons[7] ? p.buttons[7].value : 0;
      const lt = p.buttons[6] ? p.buttons[6].value : 0;
      if (rt > 0.08) gas = Math.max(gas, rt);
      if (lt > 0.08) brake = Math.max(brake, lt);
      if (p.buttons[0] && p.buttons[0].pressed) gas = 1;
      if (p.buttons[2] && p.buttons[2].pressed) brake = 1;
      if ((p.buttons[1] && p.buttons[1].pressed) || (p.buttons[5] && p.buttons[5].pressed)) dashHeld = true;
      if ((p.buttons[3] && p.buttons[3].pressed) || (p.buttons[4] && p.buttons[4].pressed)) drift = true;
      if (p.buttons[9] && p.buttons[9].pressed) startHeld = true;
    }

    if (anyPad !== this.gamepadConnected) {
      this.gamepadConnected = anyPad;
      const badge = document.getElementById('gamepad-status');
      if (badge) badge.classList.toggle('hidden', !anyPad);
    }

    const dashPressed = dashHeld && !this.prevDashBtn;
    const hornPressed = hornHeld && !this.prevHornBtn;
    const startPressed = startHeld && !this.prevStartBtn;

    this.prevDashBtn = dashHeld;
    this.prevHornBtn = hornHeld;
    this.prevStartBtn = startHeld;

    return { steer, gas, brake, drift, dashPressed, hornPressed, startPressed };
  }

  // ---------------------------------------------------------------------------
  // Main Simulation Step
  // ---------------------------------------------------------------------------
  _step(dt) {
    this.frameCount++;
    const inp = this._readInput();

    if (inp.startPressed) {
      if (this.mode === 'TITLE' || this.mode === 'GAME_OVER') {
        this.startGame();
        return;
      } else if (this.mode === 'PLAYING') {
        this._togglePause();
        return;
      }
    }

    if (this.voiceCaptionTimer > 0) {
      this.voiceCaptionTimer -= dt;
      if (this.voiceCaptionTimer <= 0) {
        const vb = document.getElementById('voice-banner');
        if (vb) vb.classList.add('hidden');
      }
    }
    if (this.timeBonusTimer > 0) {
      this.timeBonusTimer -= dt;
      if (this.timeBonusTimer <= 0) {
        const tb = document.getElementById('time-bonus-pop');
        if (tb) tb.classList.add('hidden');
      }
    }

    if (this.mode !== 'PLAYING' || this.paused) {
      this.audio.setDriveState(0, 0, false, false);
      this._stepTraffic(dt);
      this._stepCityLife(dt);
      this._animateVisuals(dt);
      this._updateTitleCamera(dt);
      return;
    }

    if (inp.hornPressed) {
      this.audio.playHorn();
    }

    this.clock = Math.max(0, this.clock - dt);
    if (this.clock <= 10.0 && Math.ceil(this.clock) < this.lastCountdownSec && this.clock > 0) {
      this.lastCountdownSec = Math.ceil(this.clock);
      this.audio.playCountdownTick();
      this.audio.speakCountdown(this.lastCountdownSec);
    }
    if (this.clock <= 0) {
      this._endGame();
      return;
    }

    if (this.activeFare) {
      this.activeFare.timeLeft = Math.max(0, this.activeFare.timeLeft - dt);
      // Authentic ticking taximeter cents while driving with a customer!
      this.activeFare.runningMeter += (this.cab.speed * 0.14 + 0.5) * dt;
      if (this.activeFare.timeLeft <= 0) {
        this._showCallout('CUSTOMER BAILED!', '#ff3b30', 1.6);
        this.audio.playCrash();
        this.audio.speakCustomerBail();
        this.activeFare = null;
        this.dropZone.group.visible = false;
        this.taxiVisual.passengerSeatGroup.visible = false;
        this._spawnOnePassenger();
      }
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }
    if (this.calloutTimer > 0) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) {
        const el = document.getElementById('arcade-callout');
        if (el) {
          el.classList.add('hidden');
          el.classList.remove('giant-go');
        }
      }
    }
    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 2.8);
    }

    this._stepCabPhysics(dt, inp);
    this._stepTraffic(dt);
    this._stepProps(dt);
    this._stepCityLife(dt);
    this._stepPassengersAndDropoff(dt);
    this._stepFX(dt);
    this._animateVisuals(dt);
    this._updateChaseCamera(dt);
    this._updateOverheadArrow(dt);
    this._updateHud();
  }

  _stepCabPhysics(dt, inp) {
    const c = this.cab;
    const d = this.driver;

    if (c.dashCooldown > 0) c.dashCooldown -= dt;
    if (c.dashTimer > 0) c.dashTimer -= dt;

    if (inp.brake > 0.5 && inp.gas < 0.2) {
      this.brakeReleaseDashWindow = 0.34;
    } else if (this.brakeReleaseDashWindow > 0) {
      this.brakeReleaseDashWindow -= dt;
    }

    const wantDash = (inp.dashPressed || (this.brakeReleaseDashWindow > 0 && inp.gas > 0.7 && c.speed > 4))
      && c.dashCooldown <= 0 && c.grounded;

    if (wantDash) {
      c.dashTimer = 0.85;
      c.dashCooldown = 2.0;
      this.brakeReleaseDashWindow = 0;
      const fx = -Math.sin(c.heading);
      const fz = -Math.cos(c.heading);
      c.vx += fx * 22;
      c.vz += fz * 22;
      this.cameraShake = Math.max(this.cameraShake, 0.35);
      this.audio.playCrazyDash();
      this.audio.speakCrazyDash(this.driver);
      this._showCallout('CRAZY DASH!', '#5ce1ff', 1.0);
    }

    const fx = -Math.sin(c.heading);
    const fz = -Math.cos(c.heading);
    const rx = Math.cos(c.heading);
    const rz = -Math.sin(c.heading);

    let forwardVel = c.vx * fx + c.vz * fz;
    let lateralVel = c.vx * rx + c.vz * rz;

    c.gear = (forwardVel < -1.5 || (inp.brake > 0.4 && Math.abs(forwardVel) < 2.0)) ? 'R' : 'D';

    const speedMag = Math.hypot(c.vx, c.vz);
    const steerFactor = clamp(speedMag / 7.5, 0, 1);
    const revSign = forwardVel < -1.0 ? -1 : 1;
    const driftBoostTurn = (inp.drift && speedMag > 14 && c.grounded) ? 1.38 : 1.0;

    c.steerAngle += (inp.steer * 0.52 - c.steerAngle) * Math.min(1, dt * 12);
    if (c.grounded) {
      c.heading += inp.steer * d.turnRate * steerFactor * revSign * driftBoostTurn * dt;
    } else {
      c.heading += inp.steer * 0.65 * dt;
    }

    const nfx = -Math.sin(c.heading);
    const nfz = -Math.cos(c.heading);
    const nrx = Math.cos(c.heading);
    const nrz = -Math.sin(c.heading);

    if (c.grounded) {
      const maxSpd = c.dashTimer > 0 ? d.topSpeed + 18 : d.topSpeed;
      if (inp.gas > 0.05) {
        const accelBoost = c.dashTimer > 0 ? 1.75 : 1.0;
        forwardVel += inp.gas * d.accel * accelBoost * dt;
      }
      if (inp.brake > 0.05) {
        if (forwardVel > 1.8) {
          forwardVel -= inp.brake * 54 * dt;
        } else {
          forwardVel -= inp.brake * 24 * dt;
        }
      }

      if (inp.gas < 0.05 && inp.brake < 0.05) {
        forwardVel *= Math.pow(0.28, dt);
      }
      forwardVel = clamp(forwardVel, -18, maxSpd);

      const isDrifting = inp.drift && Math.abs(forwardVel) > 15 && Math.abs(inp.steer) > 0.15;
      c.drifting = isDrifting || (Math.abs(lateralVel) > 7.5 && speedMag > 16);
      const lateralGrip = isDrifting ? 2.1 : 8.5;
      lateralVel *= Math.max(0, 1 - lateralGrip * dt);

      c.vx = nfx * forwardVel + nrx * lateralVel;
      c.vz = nfz * forwardVel + nrz * lateralVel;

      if (c.drifting && Math.abs(lateralVel) > 4.5) {
        c.driftAccum += dt;
        if (this.frameCount % 2 === 0) {
          this._spawnSmoke(c.x - nfx * 1.6, c.y + 0.25, c.z - nfz * 1.6);
          this._spawnSkidPair(c.x, c.z, c.heading, nfx, nfz, nrx, nrz);
        }
        if (c.driftAccum >= 0.85) {
          c.driftAccum = 0;
          this._awardCrazyBonus('CRAZY DRIFT!', 15);
        }
      } else {
        if (inp.brake > 0.6 && forwardVel > 14 && this.frameCount % 3 === 0) {
          this._spawnSkidPair(c.x, c.z, c.heading, nfx, nfz, nrx, nrz);
        }
        c.driftAccum = Math.max(0, c.driftAccum - dt * 2);
      }
    }

    const prevGround = getGroundHeight(c.x, c.z);
    c.x += c.vx * dt;
    c.z += c.vz * dt;

    const col = resolveBuildingCollision(c.x, c.z, 2.2, this.cityData.buildings);
    if (col.hit) {
      c.x = col.x;
      c.z = col.z;
      const vn = c.vx * col.normalX + c.vz * col.normalZ;
      if (vn < 0) {
        if (-vn > 12) {
          this.audio.playCrash();
          this.cameraShake = Math.max(this.cameraShake, 0.45);
          this._spawnSparks(c.x - col.normalX * 1.4, c.y + 0.8, c.z - col.normalZ * 1.4, 8);
          this.audio.speakCrash(this.driver, !!this.activeFare);
        }
        c.vx -= col.normalX * vn * 1.35;
        c.vz -= col.normalZ * vn * 1.35;
        c.vx *= 0.78;
        c.vz *= 0.78;
      }
    }

    c.x = clamp(c.x, -CITY_HALF + 8, CITY_HALF - 8);
    if (c.z < -CITY_HALF + 8) {
      c.z = -CITY_HALF + 8;
      if (c.vz < 0) c.vz *= -0.4;
    }
    const onPier = Math.abs(c.x) <= PIER_HALF_W - 1.2 && c.z >= 246 && c.z <= PIER_END_Z - 2;
    if (c.z > WATER_Z + 2 && !onPier) {
      this.audio.playCrash();
      this.cameraShake = Math.max(this.cameraShake, 0.4);
      this._showCallout('WATCH THE OCEAN!', '#5ce1ff', 1.2);
      c.z = 254;
      c.vx *= 0.25;
      c.vz = -10;
      c.vy = 4;
    } else if (c.z > PIER_END_Z - 2) {
      c.z = PIER_END_Z - 2;
      if (c.vz > 0) c.vz = -Math.abs(c.vz) * 0.5;
    }

    const groundY = getGroundHeight(c.x, c.z);
    const slopeVy = (groundY - prevGround) / Math.max(0.008, dt);

    if (c.grounded) {
      if (c.vy > slopeVy + 5.5 && speedMag > 20) {
        c.grounded = false;
        c.airtime = 0;
      } else {
        c.y = groundY;
        c.vy = clamp(slopeVy, -12, 26);
      }
    }

    if (!c.grounded) {
      c.airtime += dt;
      c.vy -= 26.0 * dt;
      c.y += c.vy * dt;
      if (c.y <= groundY) {
        c.y = groundY;
        if (c.airtime >= 0.52) {
          const jumpTip = Math.min(80, Math.round(c.airtime * 32));
          this._awardCrazyBonus('CRAZY JUMP!', jumpTip);
          this._spawnSmoke(c.x, c.y + 0.3, c.z);
          this._spawnSparks(c.x, c.y + 0.25, c.z, 6);
          this.cameraShake = Math.max(this.cameraShake, 0.32);
        }
        c.grounded = true;
        c.airtime = 0;
        c.vy = 0;
      }
    }

    c.speed = Math.hypot(c.vx, c.vz);

    const n = getGroundNormal(c.x, c.z);
    const forwardSlope = -(n.x * nfx + n.z * nfz);
    const sideSlope = n.x * nrx + n.z * nrz;
    const dashLift = c.dashTimer > 0 ? 0.08 : 0;
    const targetPitch = (c.grounded ? Math.atan(forwardSlope) : clamp(c.vy * 0.022, -0.35, 0.35)) + dashLift;
    const targetRoll = (c.grounded ? Math.atan(sideSlope) : 0) - inp.steer * clamp(c.speed / 45, 0, 1) * 0.11;
    c.pitch += (targetPitch - c.pitch) * Math.min(1, dt * 10);
    c.roll += (targetRoll - c.roll) * Math.min(1, dt * 10);

    this.audio.setDriveState(c.speed / d.topSpeed, c.drifting && c.grounded ? clamp(Math.abs(lateralVel) / 14, 0, 1) : 0, c.dashTimer > 0, true);
    this.taxiVisual.brakeMat.color.setHex(inp.brake > 0.1 ? 0xff2a2a : 0xa81010);
    this.taxiVisual.reverseMat.color.setHex(c.gear === 'R' ? 0xffffff : 0x8b95a3);
    this.taxiVisual.flameGroup.visible = c.dashTimer > 0;
    if (c.dashTimer > 0) {
      const fScale = 0.8 + Math.random() * 0.6;
      this.taxiVisual.flameGroup.scale.set(1, 1, fScale);
    }

    const sl = document.getElementById('dash-speedlines');
    if (sl) {
      sl.classList.toggle('active', c.dashTimer > 0 || c.speed > d.topSpeed * 0.96);
    }
  }

  _stepTraffic(dt) {
    const c = this.cab;
    for (let i = 0; i < this.traffic.length; i++) {
      const car = this.traffic[i];
      if (car.nearMissCooldown > 0) car.nearMissCooldown -= dt;

      if (car.axis === 'z') {
        car.z += car.dir * car.speed * dt;
        if (car.z > 246) car.z = -246;
        if (car.z < -246) car.z = 246;
      } else {
        car.x += car.dir * car.speed * dt;
        if (car.x > 256) car.x = -256;
        if (car.x < -256) car.x = 256;
      }

      const gy = getGroundHeight(car.x, car.z);
      car.mesh.position.set(car.x, gy, car.z);
      car.mesh.rotation.y = car.axis === 'z'
        ? (car.dir > 0 ? Math.PI : 0)
        : (car.dir > 0 ? -Math.PI / 2 : Math.PI / 2);

      // Pitch traffic vehicles smoothly with San Francisco hill slopes!
      const fwdStep = 1.6;
      const aheadH = car.axis === 'z'
        ? getGroundHeight(car.x, car.z + car.dir * fwdStep)
        : getGroundHeight(car.x + car.dir * fwdStep, car.z);
      car.mesh.rotation.x = Math.atan2(aheadH - gy, fwdStep);

      if (this.mode === 'PLAYING' && !this.paused) {
        const dx = c.x - car.x;
        const dz = c.z - car.z;
        const dist = Math.hypot(dx, dz);
        const hitDist = car.halfW + 1.55;

        if (dist < hitDist && Math.abs(c.y - gy) < 2.2) {
          const nx = dx / (dist || 1);
          const nz = dz / (dist || 1);
          c.x += nx * (hitDist - dist + 0.2);
          c.z += nz * (hitDist - dist + 0.2);
          c.vx = c.vx * 0.55 + nx * 12;
          c.vz = c.vz * 0.55 + nz * 12;
          car.nearMissCooldown = 1.6;
          this.cameraShake = Math.max(this.cameraShake, 0.5);
          this._spawnSparks((c.x + car.x) * 0.5, c.y + 0.9, (c.z + car.z) * 0.5, 10);
          this.audio.playCrash();
          this.audio.speakCrash(this.driver, !!this.activeFare);
        } else if (dist < hitDist + 3.0 && c.speed > 24 && car.nearMissCooldown <= 0 && Math.abs(c.y - gy) < 3.0) {
          car.nearMissCooldown = 1.8;
          this._awardCrazyBonus('CRAZY THROUGH!', 12);
        }
      }
    }
  }

  _stepProps(dt) {
    const c = this.cab;
    for (let i = 0; i < this.propMeshes.length; i++) {
      const p = this.propMeshes[i];
      if (!p.knocked) {
        const dx = p.x - c.x;
        const dz = p.z - c.z;
        if (dx * dx + dz * dz < 6.5 && Math.abs(p.y - c.y) < 3.0) {
          p.knocked = true;
          const spd = Math.max(14, c.speed);
          const len = Math.hypot(dx, dz) || 1;
          p.vx = (dx / len) * spd * 0.8 + c.vx * 0.55;
          p.vz = (dz / len) * spd * 0.8 + c.vz * 0.55;
          p.vy = 7 + Math.random() * 6;
          p.vrx = (Math.random() - 0.5) * 12;
          p.vry = (Math.random() - 0.5) * 10;
          p.vrz = (Math.random() - 0.5) * 12;
          this.earnings += 5;
          this.audio.playBonusTick(1);
        }
      } else {
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        p.vy -= 22 * dt;
        p.y += p.vy * dt;
        p.rx += p.vrx * dt;
        p.ry += p.vry * dt;
        p.rz += p.vrz * dt;
        const gy = getGroundHeight(p.x, p.z);
        if (p.y < gy + 0.35) {
          p.y = gy + 0.35;
          p.vy *= -0.35;
          p.vx *= 0.65;
          p.vz *= 0.65;
          p.vrx *= 0.6;
          p.vrz *= 0.6;
        }
        p.mesh.position.set(p.x, p.y, p.z);
        p.mesh.rotation.set(p.rx, p.ry, p.rz);
      }
    }
  }

  _stepPassengersAndDropoff(dt) {
    const c = this.cab;
    const t = this.frameCount * 0.08;

    for (let i = this.passengers.length - 1; i >= 0; i--) {
      const p = this.passengers[i];
      p.visual.group.visible = !this.activeFare;
      if (this.activeFare) continue;

      const s = 1 + Math.sin(t + i) * 0.10;
      p.visual.ring.scale.set(s, s, 1);
      p.visual.badge.rotation.y += dt * 2.4;
      p.visual.badge.position.y = 4.65 + Math.sin(t * 1.4 + i) * 0.38;
      p.visual.arm.rotation.z = -0.35 + Math.sin(t * 2.2 + i) * 0.45;

      const dist = Math.hypot(c.x - p.x, c.z - p.z);
      if (dist < 10.5 && c.speed < 16 && c.grounded) {
        this.activeFare = {
          landmark: p.dest,
          color: p.color,
          colorName: p.colorName,
          baseFare: p.baseFare,
          runningMeter: p.baseFare,
          timeLeft: p.fareTime,
          totalTime: p.fareTime,
          tipPool: 0
        };
        this.scene.remove(p.visual.group);
        this.passengers.splice(i, 1);

        const dy = getGroundHeight(p.dest.dropX, p.dest.dropZ);
        this.dropZone.group.position.set(p.dest.dropX, dy, p.dest.dropZ);
        this.dropZone.group.visible = true;

        this.taxiVisual.pTorsoMat.color.setHex(p.color);
        this.taxiVisual.passengerSeatGroup.visible = true;

        // Paint destination postcard illustration into left HUD snapshot frame!
        const prevCanvas = document.getElementById('dest-preview-canvas');
        drawLandmarkPostcard(prevCanvas, p.dest);

        this.audio.playPickup();
        this.audio.speakPickup(this.driver, p.dest.name);
        this._showCallout(`TAKE ME TO ${p.dest.name}!`, '#39ff7a', 2.0);
        break;
      }
    }

    if (this.activeFare) {
      const lm = this.activeFare.landmark;
      this.dropZone.beam.rotation.y += dt * 1.5;
      this.dropZone.fenceTex.offset.x += dt * 0.45;
      this.dropZone.fence.scale.y = 0.92 + Math.sin(this.frameCount * 0.14) * 0.12;

      const dist = Math.hypot(c.x - lm.dropX, c.z - lm.dropZ);
      if (dist < 14.5 && c.speed < 14 && c.grounded) {
        const rating = computeFareRating(this.activeFare.timeLeft, this.activeFare.totalTime);
        const totalPayout = Math.round((this.activeFare.runningMeter + this.activeFare.tipPool + rating.tipBonus) * 100) / 100;
        this.earnings += totalPayout;
        this.customersServed++;
        this.clock = Math.min(99, this.clock + rating.timeBonus);
        this.lastCountdownSec = Math.ceil(this.clock) + 1;

        this.audio.playDropoff(rating.label === 'SPEEDY!');
        this.audio.speakDropoff(rating.label, rating.timeBonus, this.driver);
        this._showCallout(`${rating.label}  +$${totalPayout.toFixed(0)}  +${rating.timeBonus}s`, rating.color, 2.2);
        this._showTimeBonusPop(rating.timeBonus);
        this._spawnCashBurst(c.x, c.y + 2.0, c.z, rating.label === 'SPEEDY!' ? 14 : 8);

        this.activeFare = null;
        this.dropZone.group.visible = false;
        this.taxiVisual.passengerSeatGroup.visible = false;
        this._spawnOnePassenger();
      }
    }
  }

  _awardCrazyBonus(label, baseTip) {
    this.comboCount = Math.min(8, this.comboCount + 1);
    this.comboTimer = 2.6;
    const tip = baseTip * this.comboCount;
    if (this.activeFare) {
      this.activeFare.tipPool += tip;
    } else {
      this.earnings += tip;
    }
    this.audio.playBonusTick(this.comboCount);
    this.audio.speakStunt(label, this.comboCount, this.driver, !!this.activeFare);
    this._spawnCashBurst(this.cab.x, this.cab.y + 1.8, this.cab.z, Math.min(8, 3 + this.comboCount));
    const multTag = this.comboCount > 1 ? ` ${this.comboCount}X` : '';
    this._showCallout(`${label}${multTag} +$${tip}`, '#ffe600', 1.15);
  }

  _stepCityLife(dt) {
    const c = this.cab;
    const t = this.frameCount * 0.05;

    // Gentle bobbing sailboats on the sunlit Pacific bay
    for (let i = 0; i < this.sailboats.length; i++) {
      const b = this.sailboats[i];
      b.mesh.position.y = b.baseY + Math.sin(t + b.phase) * 0.25;
      b.mesh.rotation.z = Math.sin(t * 0.9 + b.phase) * 0.05;
    }

    // Animated strolling sidewalk pedestrians (dive out of the way like 1999 Crazy Taxi!)
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (p.dodgeTimer > 0) {
        p.dodgeTimer -= dt;
        p.x += p.dodgeVx * dt;
        p.z += p.dodgeVz * dt;
        p.dodgeVy -= 20 * dt;
        p.y += p.dodgeVy * dt;
        const gy = getGroundHeight(p.x, p.z);
        if (p.y < gy) {
          p.y = gy;
          p.dodgeVy = 0;
        }
        p.mesh.position.set(p.x, p.y, p.z);
        p.mesh.rotation.z = Math.sin(p.dodgeTimer * 14) * 0.35;
        continue;
      }

      p.mesh.rotation.z = 0;
      if (p.axis === 'z') {
        p.z += p.dir * p.speed * dt;
        if (p.z > 236) p.dir = -1;
        if (p.z < -236) p.dir = 1;
        p.mesh.rotation.y = p.dir > 0 ? 0 : Math.PI;
      } else {
        p.x += p.dir * p.speed * dt;
        if (p.x > 236) p.dir = -1;
        if (p.x < -236) p.dir = 1;
        p.mesh.rotation.y = p.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      }

      p.y = getGroundHeight(p.x, p.z);
      p.mesh.position.set(p.x, p.y, p.z);
      const stride = Math.sin(this.frameCount * 0.16 + p.phase) * 0.45;
      p.lLeg.rotation.x = stride;
      p.rLeg.rotation.x = -stride;

      if (this.mode === 'PLAYING' && c.speed > 7) {
        const dx = p.x - c.x;
        const dz = p.z - c.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < 64 && Math.abs(p.y - c.y) < 3.0) {
          const d = Math.sqrt(dSq) || 1;
          p.dodgeVx = (dx / d) * 11;
          p.dodgeVz = (dz / d) * 11;
          p.dodgeVy = 5.5;
          p.dodgeTimer = 0.65;
        }
      }
    }
  }

  _spawnSmoke(x, y, z) {
    for (let i = 0; i < this.smokeParticles.length; i++) {
      const sp = this.smokeParticles[i];
      if (sp.life <= 0) {
        sp.life = sp.maxLife;
        sp.mesh.position.set(x + (Math.random() - 0.5) * 1.1, y, z + (Math.random() - 0.5) * 1.1);
        sp.mesh.scale.setScalar(0.5);
        sp.vx = (Math.random() - 0.5) * 2;
        sp.vy = 2.2 + Math.random() * 1.5;
        sp.vz = (Math.random() - 0.5) * 2;
        sp.mesh.visible = true;
        return;
      }
    }
  }

  _spawnCashBurst(x, y, z, count) {
    let spawned = 0;
    for (let i = 0; i < this.cashParticles.length && spawned < count; i++) {
      const cp = this.cashParticles[i];
      if (cp.life <= 0) {
        cp.life = cp.maxLife;
        cp.mesh.position.set(x + (Math.random() - 0.5) * 1.2, y, z + (Math.random() - 0.5) * 1.2);
        const ang = Math.random() * Math.PI * 2;
        const spd = 3.5 + Math.random() * 6.5;
        cp.vx = Math.cos(ang) * spd + this.cab.vx * 0.25;
        cp.vz = Math.sin(ang) * spd + this.cab.vz * 0.25;
        cp.vy = 6.5 + Math.random() * 5.0;
        cp.rx = (Math.random() - 0.5) * 10;
        cp.ry = (Math.random() - 0.5) * 12;
        cp.mesh.visible = true;
        spawned++;
      }
    }
  }

  _spawnSparks(x, y, z, count) {
    let spawned = 0;
    for (let i = 0; i < this.sparkParticles.length && spawned < count; i++) {
      const sp = this.sparkParticles[i];
      if (sp.life <= 0) {
        sp.life = sp.maxLife;
        sp.mesh.position.set(x, y, z);
        const ang = Math.random() * Math.PI * 2;
        const spd = 6 + Math.random() * 11;
        sp.vx = Math.cos(ang) * spd;
        sp.vz = Math.sin(ang) * spd;
        sp.vy = 3.5 + Math.random() * 5.5;
        sp.mesh.rotation.set(Math.random() * 3, Math.random() * 3, 0);
        sp.mesh.visible = true;
        spawned++;
      }
    }
  }

  _spawnSkidPair(cx, cz, heading, fx, fz, rx, rz) {
    for (const side of [-1.05, 1.05]) {
      const sk = this.skidMarks[this.skidCursor];
      this.skidCursor = (this.skidCursor + 1) % this.skidMarks.length;
      const wx = cx - fx * 1.56 + rx * side;
      const wz = cz - fz * 1.56 + rz * side;
      const wy = getGroundHeight(wx, wz) + 0.23;
      sk.life = sk.maxLife;
      sk.mesh.position.set(wx, wy, wz);
      sk.mesh.rotation.set(0, heading, 0);
      sk.mesh.material.opacity = 0.52;
      sk.mesh.visible = true;
    }
  }

  _stepFX(dt) {
    for (let i = 0; i < this.smokeParticles.length; i++) {
      const sp = this.smokeParticles[i];
      if (sp.life <= 0) continue;
      sp.life -= dt;
      if (sp.life <= 0) {
        sp.mesh.visible = false;
        continue;
      }
      sp.mesh.position.x += sp.vx * dt;
      sp.mesh.position.y += sp.vy * dt;
      sp.mesh.position.z += sp.vz * dt;
      const t = 1 - sp.life / sp.maxLife;
      sp.mesh.scale.setScalar(0.5 + t * 1.9);
      sp.mesh.material.opacity = (1 - t) * 0.55;
    }

    for (let i = 0; i < this.cashParticles.length; i++) {
      const cp = this.cashParticles[i];
      if (cp.life <= 0) continue;
      cp.life -= dt;
      if (cp.life <= 0) {
        cp.mesh.visible = false;
        continue;
      }
      cp.vy -= 11.5 * dt;
      cp.vx *= Math.pow(0.45, dt);
      cp.vz *= Math.pow(0.45, dt);
      cp.mesh.position.x += cp.vx * dt;
      cp.mesh.position.y += cp.vy * dt;
      cp.mesh.position.z += cp.vz * dt;
      cp.mesh.rotation.x += cp.rx * dt;
      cp.mesh.rotation.y += cp.ry * dt;
    }

    for (let i = 0; i < this.sparkParticles.length; i++) {
      const sp = this.sparkParticles[i];
      if (sp.life <= 0) continue;
      sp.life -= dt;
      if (sp.life <= 0) {
        sp.mesh.visible = false;
        continue;
      }
      sp.vy -= 22 * dt;
      sp.mesh.position.x += sp.vx * dt;
      sp.mesh.position.y += sp.vy * dt;
      sp.mesh.position.z += sp.vz * dt;
      sp.mesh.scale.setScalar(sp.life / sp.maxLife);
    }

    for (let i = 0; i < this.skidMarks.length; i++) {
      const sk = this.skidMarks[i];
      if (sk.life <= 0) continue;
      sk.life -= dt;
      if (sk.life <= 0) {
        sk.mesh.visible = false;
        continue;
      }
      sk.mesh.material.opacity = Math.min(0.52, (sk.life / sk.maxLife) * 0.72);
    }
  }

  _animateVisuals(dt) {
    const c = this.cab;
    this.taxiVisual.root.position.set(c.x, c.y, c.z);
    this.taxiVisual.root.rotation.y = c.heading;
    this.taxiVisual.bodyGroup.rotation.x = c.pitch;
    this.taxiVisual.bodyGroup.rotation.z = c.roll;

    for (const p of this.taxiVisual.frontPivots) {
      p.rotation.y = c.steerAngle;
    }
    const spin = c.speed * dt * 2.1;
    for (const w of this.taxiVisual.wheels) {
      w.rotation.x -= spin;
    }

    if (this.taxiVisual.steeringWheel) {
      this.taxiVisual.steeringWheel.rotation.z = c.steerAngle * 2.4;
    }
    if (this.taxiVisual.driverGroup) {
      this.taxiVisual.driverGroup.rotation.z = -c.steerAngle * 0.25;
      this.taxiVisual.driverHeadGroup.rotation.y = c.steerAngle * 0.45;
    }
    if (this.taxiVisual.passengerSeatGroup.visible) {
      this.taxiVisual.passengerSeatGroup.rotation.z = -c.steerAngle * 0.35 + Math.sin(this.frameCount * 0.25) * 0.05;
    }

    // Twin whipping rear-fender antennas bend back with speed & sway with steering!
    if (this.taxiVisual.antennaPivots) {
      const targetBendX = clamp(c.speed * 0.014 + (c.dashTimer > 0 ? 0.32 : 0), 0, 0.80) + Math.sin(this.frameCount * 0.28) * 0.04;
      const targetBendZ = -c.steerAngle * 0.52;
      for (const ap of this.taxiVisual.antennaPivots) {
        ap.rotation.x += (targetBendX - ap.rotation.x) * Math.min(1, dt * 10);
        ap.rotation.z += (targetBendZ - ap.rotation.z) * Math.min(1, dt * 10);
      }
    }

    const gy = getGroundHeight(c.x, c.z);
    const heightAboveGround = Math.max(0, c.y - gy);
    const shadowScale = clamp(1 - heightAboveGround * 0.045, 0.45, 1.0);
    this.taxiVisual.groundShadow.position.set(c.x, gy + 0.24, c.z);
    this.taxiVisual.groundShadow.rotation.y = c.heading;
    this.taxiVisual.groundShadow.scale.set(shadowScale, 1, shadowScale);
    this.taxiVisual.groundShadow.shadowMat.opacity = clamp(0.88 - heightAboveGround * 0.06, 0.18, 0.88);

    // Keep real-time directional sun shadow frustum centered around the player cab!
    if (this.sunLight && this.sunTarget) {
      this.sunTarget.position.set(c.x, c.y, c.z);
      this.sunLight.position.set(c.x + 65, c.y + 115, c.z + 55);
      this.sunTarget.updateMatrixWorld();
    }
  }

  _updateChaseCamera(dt) {
    const c = this.cab;
    const fx = -Math.sin(c.heading);
    const fz = -Math.cos(c.heading);

    // Authentic lower & closer 1999 Sega NAOMI arcade chase framing (matches hqdefault/hq1/hq2/hq3!)
    const distBack = c.dashTimer > 0 ? 9.0 : 7.3 + clamp(c.speed / 45, 0, 1) * 1.1;
    const heightUp = 3.15 + clamp(c.speed / 50, 0, 1) * 0.35;

    const desiredX = c.x - fx * distBack;
    const desiredZ = c.z - fz * distBack;
    const desiredY = Math.max(getGroundHeight(desiredX, desiredZ) + 1.6, c.y + heightUp);

    const lerpRate = Math.min(1, dt * 9.5);
    this.camera.position.x += (desiredX - this.camera.position.x) * lerpRate;
    this.camera.position.y += (desiredY - this.camera.position.y) * lerpRate;
    this.camera.position.z += (desiredZ - this.camera.position.z) * lerpRate;

    const shakeMag = this.cameraShake * 0.45;
    const sx = shakeMag > 0 ? (Math.random() - 0.5) * shakeMag : 0;
    const sy = shakeMag > 0 ? (Math.random() - 0.5) * shakeMag : 0;
    this.camera.lookAt(c.x + fx * 8.0 + sx, c.y + 1.55 + sy, c.z + fz * 8.0);

    // Keep 360° painted California cumulus sky dome centered on camera!
    if (this.skyDome) {
      this.skyDome.position.set(this.camera.position.x, -45, this.camera.position.z);
    }

    const targetFov = c.dashTimer > 0 ? 79 : 66 + clamp(c.speed / 50, 0, 1) * 6;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 8);
      this.camera.updateProjectionMatrix();
    }
  }

  _updateTitleCamera(dt) {
    // Showcase angle behind & slightly orbiting the gleaming yellow cab looking down the sunny SF avenue!
    const a = Math.sin(this.frameCount * 0.006) * 0.55;
    const r = 9.4;
    const tx = this.cab.x + Math.sin(a) * r;
    const tz = this.cab.z + Math.cos(a) * r;
    this.camera.position.set(tx, this.cab.y + 3.25, tz);
    this.camera.lookAt(this.cab.x, this.cab.y + 1.5, this.cab.z - 6.0);
    if (this.skyDome) {
      this.skyDome.position.set(this.camera.position.x, -45, this.camera.position.z);
    }
    this.arrow.pivot.visible = false;
  }

  _updateOverheadArrow(dt) {
    this.arrow.pivot.visible = (this.mode === 'PLAYING');
    let targetX = 0;
    let targetZ = 0;
    let arrowColor = 0x1fd855;

    if (this.activeFare) {
      targetX = this.activeFare.landmark.dropX;
      targetZ = this.activeFare.landmark.dropZ;
      const dist = Math.hypot(targetX - this.cab.x, targetZ - this.cab.z);
      const ratio = this.activeFare.timeLeft / this.activeFare.totalTime;
      // Shifts green -> yellow -> bright orange-red as you approach drop-off or run low on time!
      if (dist < 48 || ratio < 0.22) {
        arrowColor = 0xff3b24;
      } else if (dist < 95 || ratio < 0.45) {
        arrowColor = 0xffd60a;
      } else {
        arrowColor = 0x1fd855;
      }
    } else if (this.passengers.length > 0) {
      let bestDist = Infinity;
      for (const p of this.passengers) {
        const d = Math.hypot(p.x - this.cab.x, p.z - this.cab.z);
        if (d < bestDist) {
          bestDist = d;
          targetX = p.x;
          targetZ = p.z;
        }
      }
      arrowColor = 0x1fd855;
    }

    const dx = targetX - this.cab.x;
    const dz = targetZ - this.cab.z;
    const worldAngle = Math.atan2(-dx, -dz);
    const relAngle = worldAngle - this.cab.heading;

    let diff = ((relAngle - this.arrow.mesh.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    this.arrow.mesh.rotation.y += diff * Math.min(1, dt * 11);
    this.arrow.mesh.position.y = Math.sin(this.frameCount * 0.14) * 0.06;
    this.arrow.mat.color.setHex(arrowColor);
    this.arrow.mat.emissive.setHex(arrowColor);
    this.arrow.mat.emissiveIntensity = 0.32;
  }

  // ---------------------------------------------------------------------------
  // Authentic 1999 Arcade HUD, Mechanical Taximeter & Projected Fare Timer
  // ---------------------------------------------------------------------------
  _showCallout(text, color, duration, isGiantGo) {
    const el = document.getElementById('arcade-callout');
    if (!el) return;
    el.textContent = text;
    el.style.color = color || '#ffe600';
    el.classList.toggle('giant-go', !!isGiantGo);
    el.classList.remove('hidden');
    this.calloutTimer = duration || 1.4;
  }

  _showVoiceCaption(speaker, text, role, duration) {
    const banner = document.getElementById('voice-banner');
    const spkEl = document.getElementById('voice-speaker');
    const txtEl = document.getElementById('voice-text');
    if (!banner || !spkEl || !txtEl) return;
    spkEl.textContent = speaker || 'ANNOUNCER';
    txtEl.textContent = String(text || '').toUpperCase();
    banner.classList.remove('role-announcer', 'role-driver', 'role-customer', 'hidden');
    banner.classList.add(`role-${role || 'announcer'}`);
    // Retrigger entrance pop animation cleanly
    banner.style.animation = 'none';
    void banner.offsetWidth;
    banner.style.animation = '';
    this.voiceCaptionTimer = duration || 2.4;
  }

  _showTimeBonusPop(seconds) {
    const el = document.getElementById('time-bonus-pop');
    if (!el || !seconds) return;
    el.textContent = `+${seconds} SEC!`;
    el.classList.remove('hidden');
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    this.timeBonusTimer = 0.95;
  }

  _updateDrumDigits(container, amount, intDigits) {
    if (!container) return;
    const cells = container.querySelectorAll('.drum-cell');
    if (cells.length < intDigits + 2) return;
    const clamped = Math.max(0, Math.min(Math.pow(10, intDigits) - 0.01, amount));
    const whole = Math.floor(clamped);
    const cents = Math.floor((clamped - whole) * 100);
    const wholeStr = String(whole).padStart(intDigits, '0');
    const centStr = String(cents).padStart(2, '0');

    let seenNonZero = false;
    for (let i = 0; i < intDigits; i++) {
      const ch = wholeStr[i];
      if (ch !== '0' || i === intDigits - 1) seenNonZero = true;
      cells[i].textContent = ch;
      cells[i].classList.toggle('dim', !seenNonZero);
    }
    cells[intDigits].textContent = centStr[0];
    cells[intDigits + 1].textContent = centStr[1];
  }

  _updateHud() {
    const clockEl = document.getElementById('hud-clock');
    const earnEl = document.getElementById('hud-earnings');
    const fareSection = document.getElementById('hud-fare-section');
    const fareDrums = document.getElementById('hud-fare-drums');
    const destCard = document.getElementById('hud-dest-card');
    const fareDest = document.getElementById('hud-fare-dest');
    const fareDist = document.getElementById('hud-fare-dist');
    const fareTimerEl = document.getElementById('hud-fare-timer');
    const gearD = document.getElementById('hud-gear-d');
    const gearR = document.getElementById('hud-gear-r');
    const comboEl = document.getElementById('combo-badge');

    if (clockEl) {
      clockEl.textContent = Math.ceil(this.clock).toString().padStart(2, '0');
      clockEl.classList.toggle('urgent', this.clock <= 10 && this.mode === 'PLAYING');
    }

    if (comboEl) {
      const showCombo = this.mode === 'PLAYING' && this.comboCount >= 2 && this.comboTimer > 0;
      comboEl.classList.toggle('hidden', !showCombo);
      if (showCombo) {
        comboEl.textContent = `CRAZY COMBO ${this.comboCount}X!`;
      }
    }

    // Mechanical rolling-drum TOTAL EARNED taximeter
    this._updateDrumDigits(earnEl, this.earnings, 4);

    // Metallic vertical (D) / (R) arcade shifter plate
    const isRev = this.cab.gear === 'R';
    if (gearD) {
      gearD.classList.toggle('active', !isRev);
      gearD.classList.toggle('dash', !isRev && this.cab.dashTimer > 0);
    }
    if (gearR) {
      gearR.classList.toggle('active', isRev);
    }

    // Active passenger HUD: FARE meter + Destination Snapshot Card + Floating Cab Timer!
    const hasFare = !!(this.activeFare && this.mode === 'PLAYING');
    if (fareSection) fareSection.classList.toggle('hidden', !hasFare);
    if (destCard) destCard.classList.toggle('hidden', !hasFare);
    if (fareTimerEl) fareTimerEl.classList.toggle('hidden', !hasFare);

    if (hasFare) {
      const currentFareVal = this.activeFare.runningMeter + this.activeFare.tipPool;
      this._updateDrumDigits(fareDrums, currentFareVal, 3);

      const lm = this.activeFare.landmark;
      const distM = Math.hypot(lm.dropX - this.cab.x, lm.dropZ - this.cab.z);
      if (fareDest) fareDest.textContent = lm.name;
      if (fareDist) {
        // Authentic arcade km readout (scaled generously like 1.28km / 0.42km in hq2/hq3!)
        const km = Math.max(0.01, (distM * 3.2) / 1000);
        fareDist.textContent = `${km.toFixed(2)}km`;
      }

      if (fareTimerEl) {
        const secs = Math.ceil(this.activeFare.timeLeft);
        const ratio = this.activeFare.timeLeft / this.activeFare.totalTime;
        fareTimerEl.textContent = String(secs);
        fareTimerEl.classList.toggle('warn', ratio <= 0.45 && ratio > 0.22);
        fareTimerEl.classList.toggle('danger', ratio <= 0.22);

        // Project 3D position right beside passenger inside the cab onto screen! (hq2/hq3!)
        const rx = Math.cos(this.cab.heading);
        const rz = -Math.sin(this.cab.heading);
        this._projVec.set(
          this.cab.x + rx * 1.15,
          this.cab.y + 2.35,
          this.cab.z + rz * 1.15
        );
        this._projVec.project(this.camera);
        if (this._projVec.z < 1) {
          const sx = clamp((this._projVec.x * 0.5 + 0.5) * 100, 18, 86);
          const sy = clamp((-this._projVec.y * 0.5 + 0.5) * 100, 20, 78);
          fareTimerEl.style.left = `${sx}%`;
          fareTimerEl.style.top = `${sy}%`;
        }
      }
    }
  }

  _syncOverlays() {
    const titleOv = document.getElementById('title-overlay');
    const overOv = document.getElementById('gameover-overlay');
    const pauseOv = document.getElementById('pause-overlay');

    if (titleOv) titleOv.classList.toggle('hidden', this.mode !== 'TITLE');
    if (overOv) overOv.classList.toggle('hidden', this.mode !== 'GAME_OVER');
    if (pauseOv) pauseOv.classList.toggle('hidden', !(this.mode === 'PLAYING' && this.paused));

    if (this.mode === 'GAME_OVER') {
      const lic = computeLicenseRank(this.earnings);
      const rEl = document.getElementById('go-rank');
      const tEl = document.getElementById('go-title');
      const sEl = document.getElementById('go-stats');
      if (rEl) { rEl.textContent = lic.rank; rEl.style.color = lic.color; }
      if (tEl) tEl.textContent = lic.title;
      if (sEl) sEl.textContent = `TOTAL EARNED: $${this.earnings.toFixed(2)}  •  CUSTOMERS: ${this.customersServed}  •  BEST: $${this.bestEarnings}`;
    }
  }

  _updateDriverUi() {
    const cards = document.querySelectorAll('.driver-card');
    cards.forEach((el, idx) => {
      el.classList.toggle('selected', idx === this.driverIdx);
    });
    const bestEl = document.getElementById('title-best');
    if (bestEl) bestEl.textContent = `BEST RECORD: $${this.bestEarnings}.00`;
  }

  _togglePause() {
    if (this.mode !== 'PLAYING') return;
    this.paused = !this.paused;
    this._syncOverlays();
    const btn = document.getElementById('btn-pause');
    if (btn) btn.textContent = this.paused ? 'RESUME' : 'PAUSE';
  }

  // ---------------------------------------------------------------------------
  // Main Loop & Events
  // ---------------------------------------------------------------------------
  _loop(now) {
    if (!this.lastTime) this.lastTime = now;
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    this._step(dt);
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame(this._loop);
  }

  _bindEvents() {
    const prevent = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
    window.addEventListener('keydown', (e) => {
      if (prevent.has(e.code)) e.preventDefault();
      this.audio.unlock();
      this.keys[e.code] = true;
      if (e.repeat) return;

      if (e.code === 'Enter' && (this.mode === 'TITLE' || this.mode === 'GAME_OVER')) {
        this.startGame();
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        this._togglePause();
      } else if (e.code === 'KeyM') {
        this._toggleMute();
      } else if (e.code === 'KeyV') {
        this._toggleVoice();
      } else if (e.code === 'KeyB') {
        this._toggleMusic();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    window.addEventListener('blur', () => {
      for (const k in this.keys) this.keys[k] = false;
      for (const k in this.touch) this.touch[k] = false;
      this.audio.setDriveState(0, 0, false, false);
    });

    window.addEventListener('resize', () => this._resize());

    const btnPlay = document.getElementById('btn-play');
    const btnAgain = document.getElementById('btn-again');
    const btnPause = document.getElementById('btn-pause');
    const btnResume = document.getElementById('btn-resume');
    const btnRestart = document.getElementById('btn-restart');
    const btnSound = document.getElementById('btn-sound');
    const btnVoice = document.getElementById('btn-voice');
    const btnMusic = document.getElementById('btn-music');
    const btnTouch = document.getElementById('btn-touch');
    const touchDeck = document.getElementById('touch-deck');

    if (btnPlay) btnPlay.addEventListener('click', () => this.startGame());
    if (btnAgain) btnAgain.addEventListener('click', () => this.startGame());
    if (btnPause) btnPause.addEventListener('click', () => { this._togglePause(); btnPause.blur(); });
    if (btnResume) btnResume.addEventListener('click', () => this._togglePause());
    if (btnRestart) btnRestart.addEventListener('click', () => { this.startGame(); btnRestart.blur(); });
    if (btnSound) btnSound.addEventListener('click', () => { this._toggleMute(); btnSound.blur(); });
    if (btnVoice) btnVoice.addEventListener('click', () => { this._toggleVoice(); btnVoice.blur(); });
    if (btnMusic) btnMusic.addEventListener('click', () => { this._toggleMusic(); btnMusic.blur(); });

    document.querySelectorAll('.driver-card').forEach((card, idx) => {
      card.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.playBonusTick(idx + 1);
        this.selectDriver(idx, true);
      });
    });

    if (btnTouch && touchDeck) {
      const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
      if (isTouch) {
        touchDeck.classList.remove('hidden');
        btnTouch.classList.add('active');
      }
      btnTouch.addEventListener('click', () => {
        touchDeck.classList.toggle('hidden');
        btnTouch.classList.toggle('active', !touchDeck.classList.contains('hidden'));
        btnTouch.blur();
      });
    }

    document.querySelectorAll('.drive-btn[data-control]').forEach((btn) => {
      const ctrl = btn.getAttribute('data-control');
      const pointers = new Set();
      const down = (e) => {
        e.preventDefault();
        this.audio.unlock();
        pointers.add(e.pointerId);
        if (btn.setPointerCapture) btn.setPointerCapture(e.pointerId);
        this.touch[ctrl] = true;
        btn.classList.add('pressed');
      };
      const up = (e) => {
        e.preventDefault();
        pointers.delete(e.pointerId);
        if (pointers.size === 0) {
          this.touch[ctrl] = false;
          btn.classList.remove('pressed');
        }
      };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
    });
  }

  _toggleMute() {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.muted);
    const btn = document.getElementById('btn-sound');
    if (btn) {
      btn.textContent = this.audio.muted ? 'SFX: OFF' : 'SFX';
      btn.classList.toggle('active', !this.audio.muted);
    }
  }

  _toggleVoice() {
    this.audio.unlock();
    this.audio.setVoiceEnabled(!this.audio.voiceEnabled);
    const btn = document.getElementById('btn-voice');
    if (btn) {
      btn.textContent = this.audio.voiceEnabled ? 'VOX' : 'VOX: OFF';
      btn.classList.toggle('active', this.audio.voiceEnabled);
    }
  }

  _toggleMusic() {
    this.audio.unlock();
    this.audio.setMusicEnabled(!this.audio.musicEnabled);
    const btn = document.getElementById('btn-music');
    if (btn) {
      btn.textContent = this.audio.musicEnabled ? 'BGM' : 'BGM: OFF';
      btn.classList.toggle('active', this.audio.musicEnabled);
    }
  }
}

// Boot on DOM ready in browser
if (typeof document !== 'undefined') {
  const boot = () => {
    const canvas = document.getElementById('game-canvas');
    if (canvas) {
      window.crazyTaxiGame = new CrazyTaxiGame(canvas);
    }
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        refreshing = true;
        location.reload();
      });
      navigator.serviceWorker.register('./sw.js', { scope: './' })
        .then((reg) => reg.update().catch(() => {}))
        .catch(() => {});
    }

    let deferredInstall = null;
    const btnInstall = document.getElementById('btn-install');
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstall = e;
      if (btnInstall) btnInstall.classList.remove('hidden');
    });
    window.addEventListener('appinstalled', () => {
      deferredInstall = null;
      if (btnInstall) btnInstall.classList.add('hidden');
    });
    if (btnInstall) {
      btnInstall.addEventListener('click', () => {
        if (!deferredInstall) return;
        deferredInstall.prompt();
        deferredInstall.userChoice.finally(() => {
          deferredInstall = null;
          btnInstall.classList.add('hidden');
        });
      });
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
}
