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

function createSculptedSideFlankGeo(side) {
  // Authentic 1960s American convertible side profile (rear +Z to front -Z) with
  // carved wheel arches, swooping beltline, barrel-curved flanks, and tapered Cadillac/Impala tailfins!
  const s = new THREE.Shape();
  // Start at rear lower valance (z = +2.54, y = 0.44)
  s.moveTo(2.54, 0.44);
  // Underbody to rear wheel arch
  s.lineTo(2.12, 0.36);
  // Semicircular rear wheel arch around z = +1.56, r = 0.56
  s.absarc(1.56, 0.44, 0.56, 0, Math.PI, false);
  // Smooth lower rocker panel between wheels
  s.lineTo(-1.04, 0.34);
  // Semicircular front wheel arch around z = -1.60, r = 0.56
  s.absarc(-1.60, 0.44, 0.56, 0, Math.PI, false);
  // Front lower chin curving up to nose
  s.lineTo(-2.54, 0.42);
  s.quadraticCurveTo(-2.64, 0.72, -2.54, 1.06);
  // Hooded headlight brow sweeping smoothly back along front fender
  s.quadraticCurveTo(-1.85, 1.18, -0.82, 1.16);
  // Sleek convertible cockpit beltline dip
  s.quadraticCurveTo(0.05, 1.12, 0.96, 1.17);
  // Iconic rising 1960s swept rear tailfin crest!
  s.quadraticCurveTo(1.88, 1.24, 2.52, 1.38);
  // Tailfin trailing edge curving cleanly down into rear fascia
  s.quadraticCurveTo(2.64, 1.05, 2.54, 0.44);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3,
    curveSegments: 16
  });
  // Shape was drawn in (x=Z, y=Y) and extruded along +Z; rotate so shape X -> world +Z and extrusion -> world X!
  geo.rotateY(-Math.PI / 2);
  geo.translate(0.11, 0, 0);

  // Sculpt true 3D compound automotive curves: barrel-sided sheet metal, blade-tapered tailfins,
  // and Coke-bottle nose/tail plan-view taper!
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const yNorm = Math.max(0, Math.min(1, (y - 0.50) / 0.90));
    const finFactor = z > 0.95 ? Math.min(1, (z - 0.95) / 1.55) : 0;
    // Sleek taper toward top fender shoulder & razor-thin sculpted tailfin crest!
    const pinch = 1.0 - yNorm * (0.28 + finFactor * 0.36);
    x *= pinch;

    // Gentle outward tumblehome / barrel-side bulge along the door height
    const barrelT = Math.max(0, Math.min(1, (y - 0.34) / 0.88));
    const barrel = Math.sin(barrelT * Math.PI) * 0.055;
    x += side * barrel;

    // Plan-view taper at nose & tail so the car isn't rectangular from above or behind!
    if (z < -1.35) {
      const nt = Math.min(1, (-1.35 - z) / 1.30);
      x -= side * nt * nt * 0.13;
    } else if (z > 1.35) {
      const rt = Math.min(1, (z - 1.35) / 1.30);
      x -= side * rt * rt * 0.11;
    }

    // Subtle lower-valance tuck behind rear wheel so wide tires stand out cleanly
    if (z > 1.55 && y < 0.68) {
      const tuck = (0.68 - y) / 0.38;
      x -= side * tuck * 0.065;
    }

    pos.setX(i, x);
  }
  geo.computeVertexNormals();
  return geo;
}

function createWrapBumperGeo(isFront) {
  // Sleek curved wrap-around chrome bumper arc (top-down XZ shape extruded vertically!)
  const s = new THREE.Shape();
  const dir = isFront ? -1 : 1;
  const hw = 1.18;
  const wrapBack = 0.44;
  // Outer curve
  s.moveTo(-hw, -dir * wrapBack);
  s.quadraticCurveTo(-hw, dir * 0.16, 0, dir * 0.24);
  s.quadraticCurveTo(hw, dir * 0.16, hw, -dir * wrapBack);
  // Inner curve
  s.lineTo(hw - 0.14, -dir * wrapBack);
  s.quadraticCurveTo(hw - 0.14, dir * 0.02, 0, dir * 0.08);
  s.quadraticCurveTo(-(hw - 0.14), dir * 0.02, -(hw - 0.14), -dir * wrapBack);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.20,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 3,
    curveSegments: 14
  });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0.10, 0);
  geo.computeVertexNormals();
  return geo;
}

function createCurvedTireGeo() {
  // Rounded sidewall rubber tire profile via LatheGeometry (no sharp cylinder edges!)
  const pts = [
    new THREE.Vector2(0.28, -0.20),
    new THREE.Vector2(0.41, -0.20),
    new THREE.Vector2(0.455, -0.15),
    new THREE.Vector2(0.468, 0.0),
    new THREE.Vector2(0.455, 0.15),
    new THREE.Vector2(0.41, 0.20),
    new THREE.Vector2(0.28, 0.20)
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.rotateZ(Math.PI / 2);
  return geo;
}

function createBenchSeatGeo(width, seatDepth, backHeight) {
  // Contoured plush convertible bench seat side profile extruded across X!
  const s = new THREE.Shape();
  s.moveTo(-seatDepth * 0.5, 0);
  s.lineTo(seatDepth * 0.5, 0);
  s.quadraticCurveTo(seatDepth * 0.62, 0.12, seatDepth * 0.56, backHeight);
  s.quadraticCurveTo(seatDepth * 0.44, backHeight + 0.08, seatDepth * 0.34, backHeight);
  s.lineTo(seatDepth * 0.22, 0.22);
  s.lineTo(-seatDepth * 0.42, 0.22);
  s.quadraticCurveTo(-seatDepth * 0.56, 0.18, -seatDepth * 0.5, 0);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2
  });
  geo.rotateY(-Math.PI / 2);
  geo.translate(width * 0.5, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

function createTaxiMesh(driver) {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Rich sunlit clearcoat Sega NAOMI golden yellow + genuine mirror-reflective chrome!
  const cabMat = new THREE.MeshStandardMaterial({
    color: driver.cabColor,
    metalness: 0.16,
    roughness: 0.22,
    envMapIntensity: 1.05
  });
  const doorMat = new THREE.MeshStandardMaterial({
    map: createCabDoorTexture(driver.cabColor, driver.cabNum),
    metalness: 0.14,
    roughness: 0.25,
    envMapIntensity: 0.95
  });
  const trunkTopMat = new THREE.MeshStandardMaterial({
    map: createCabTrunkTopTexture(driver.cabColor),
    metalness: 0.16,
    roughness: 0.22,
    envMapIntensity: 1.05
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xf4f8fc,
    metalness: 0.94,
    roughness: 0.10,
    envMapIntensity: 1.55
  });
  const rearFasciaMat = new THREE.MeshStandardMaterial({
    color: 0xc2ccd8,
    metalness: 0.80,
    roughness: 0.22,
    envMapIntensity: 1.3
  });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0xd9b88c, roughness: 0.72, metalness: 0.04 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.65, metalness: 0.05 });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x1a1e26, roughness: 0.85 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x161a20, metalness: 0.5, roughness: 0.5 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x69a3cc,
    transparent: true,
    opacity: 0.54,
    metalness: 0.35,
    roughness: 0.08,
    envMapIntensity: 1.6,
    side: THREE.DoubleSide
  });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfffde7 });
  const brakeMat = new THREE.MeshBasicMaterial({ color: 0xd41414 });
  const reverseMat = new THREE.MeshBasicMaterial({ color: 0xdbe2ea });
  const plateMat = new THREE.MeshBasicMaterial({ map: createLicensePlateTexture(driver.plate) });

  // 1. Sculpted Compound-Curved Side Body Flanks with Carved Wheel Arches & Tapered Tailfin Blades!
  for (const side of [-1, 1]) {
    const flank = new THREE.Mesh(createSculptedSideFlankGeo(side), cabMat);
    flank.position.set(side * 1.02, 0, 0);
    bodyGroup.add(flank);

    // Barrel-curved checkered TAXI door graphic panel hugging the curved side sheet metal!
    const doorGeo = new THREE.PlaneGeometry(1.96, 0.54, 1, 6);
    const dPos = doorGeo.attributes.position;
    for (let i = 0; i < dPos.count; i++) {
      const wy = 0.76 + dPos.getY(i);
      const barrelT = Math.max(0, Math.min(1, (wy - 0.34) / 0.88));
      dPos.setZ(i, Math.sin(barrelT * Math.PI) * 0.052);
    }
    doorGeo.computeVertexNormals();
    const doorPanel = new THREE.Mesh(doorGeo, doorMat);
    doorPanel.position.set(side * 1.185, 0.76, -0.02);
    doorPanel.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    bodyGroup.add(doorPanel);

    // Sculpted chrome side torpedo molding spear sweeping cleanly above the wheel arches
    const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 4.78, 8), chromeMat);
    spear.rotation.x = Math.PI / 2;
    spear.position.set(side * 1.195, 1.05, 0.0);
    bodyGroup.add(spear);

    // Gleaming chrome tailfin crest spear along the razor-sleek top ridge of each rear fin!
    const finTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 1.54, 8), chromeMat);
    finTrim.rotation.x = Math.PI / 2 - 0.13;
    finTrim.position.set(side * 0.99, 1.32, 1.80);
    bodyGroup.add(finTrim);

    // Rounded chrome wheel-well arch moldings framing front & rear tires!
    for (const wz of [-1.60, 1.56]) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.032, 8, 18, Math.PI), chromeMat);
      arch.rotation.y = Math.PI / 2;
      arch.position.set(side * 1.21, 0.44, wz);
      bodyGroup.add(arch);
    }

    // Bullet-shaped chrome wing mirrors!
    const mStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.18, 6), chromeMat);
    mStem.rotation.z = side * -1.1;
    mStem.position.set(side * 1.18, 1.21, -0.82);
    const mHead = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), chromeMat);
    mHead.scale.set(1.0, 0.72, 1.35);
    mHead.position.set(side * 1.29, 1.25, -0.82);
    bodyGroup.add(mStem, mHead);
  }

  // Central underbody chassis tub connecting left & right sculpted flanks
  const chassisTub = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.44, 5.02), darkMetalMat);
  chassisTub.position.set(0, 0.56, 0.0);
  bodyGroup.add(chassisTub);

  // 2. Smooth Crowned Front Hood Deck with Sculpted Power Dome & Chrome Jet Hood Ornament!
  const hoodGeo = new THREE.PlaneGeometry(2.04, 1.86, 12, 8);
  hoodGeo.rotateX(-Math.PI / 2);
  const hPos = hoodGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    const x = hPos.getX(i);
    const z = hPos.getZ(i); // -0.93 (front) .. +0.93 (cowl)
    const nx = x / 1.02;
    const nz = (z + 0.93) / 1.86; // 0 front .. 1 back
    const crown = (1 - nx * nx) * 0.14;
    const dome = Math.max(0, 1 - (x * x) / 0.22) * 0.075 * Math.sin(nz * Math.PI);
    const noseDrop = (1 - nz) * (1 - nz) * -0.14;
    hPos.setY(i, crown + dome + noseDrop);
  }
  hoodGeo.computeVertexNormals();
  const hoodMesh = new THREE.Mesh(hoodGeo, cabMat);
  hoodMesh.position.set(0, 1.13, -1.66);
  bodyGroup.add(hoodMesh);

  // Solid front cowl filler beneath hood nose (narrowed for deep open front wheel wells!)
  const frontNoseCore = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.62, 1.78), cabMat);
  frontNoseCore.position.set(0, 0.80, -1.65);
  bodyGroup.add(frontNoseCore);

  // Chrome hood center spear + jet-age hood ornament
  const hoodSpear = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.025, 1.56, 6), chromeMat);
  hoodSpear.rotation.x = Math.PI / 2 + 0.06;
  hoodSpear.position.set(0, 1.24, -1.68);
  const ornament = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.34, 8), chromeMat);
  ornament.rotation.x = -Math.PI / 2;
  ornament.position.set(0, 1.21, -2.44);
  bodyGroup.add(hoodSpear, ornament);

  // 3. Gently Crowned Curved Rear Trunk Deck with Iconic Checkered Stripes & 3D Chrome Spine!
  const trunkGeo = new THREE.PlaneGeometry(1.94, 1.52, 12, 8);
  trunkGeo.rotateX(-Math.PI / 2);
  const tPos = trunkGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i); // -0.76 (front) .. +0.76 (rear)
    const nx = x / 0.97;
    const nz = (z + 0.76) / 1.52;
    const crown = (1 - nx * nx) * 0.11;
    const tailSlope = nz * nz * -0.10;
    tPos.setY(i, crown + tailSlope);
  }
  trunkGeo.computeVertexNormals();
  const trunkMesh = new THREE.Mesh(trunkGeo, trunkTopMat);
  trunkMesh.position.set(0, 1.16, 1.84);
  bodyGroup.add(trunkMesh);

  // Solid rear trunk volume beneath decklid (narrowed for clean rear wheel wells)
  const rearTrunkCore = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.62, 1.50), cabMat);
  rearTrunkCore.position.set(0, 0.82, 1.84);
  bodyGroup.add(rearTrunkCore);

  // Raised 3D gleaming chrome trunk spine + classic V-crest emblem
  const trunkSpine = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.38, 8), chromeMat);
  trunkSpine.rotation.x = Math.PI / 2 - 0.06;
  trunkSpine.position.set(0, 1.25, 1.86);
  bodyGroup.add(trunkSpine);

  // 4. Sculpted Full-Width Silver Rear Taillight Cove + All 6 Classic Impala Round Taillights!
  const rearFascia = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.34, 0.12), rearFasciaMat);
  rearFascia.position.set(0, 0.86, 2.59);
  bodyGroup.add(rearFascia);

  const fasciaTopChrome = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.08, 8), chromeMat);
  fasciaTopChrome.rotation.z = Math.PI / 2;
  fasciaTopChrome.position.set(0, 1.04, 2.63);
  const fasciaBotChrome = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.08, 8), chromeMat);
  fasciaBotChrome.rotation.z = Math.PI / 2;
  fasciaBotChrome.position.set(0, 0.68, 2.63);
  bodyGroup.add(fasciaTopChrome, fasciaBotChrome);

  // Iconic triple round chrome-ringed red taillights on each side (all 6 gleaming cleanly across the cove!)
  for (const tx of [-0.84, -0.65, -0.46, 0.46, 0.65, 0.84]) {
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.020, 8, 14), chromeMat);
    bezel.position.set(tx, 0.86, 2.66);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), brakeMat);
    lens.scale.set(1, 1, 0.55);
    lens.position.set(tx, 0.86, 2.66);
    bodyGroup.add(bezel, lens);
  }

  // Backup reverse lights flanking the recessed California license plate
  for (const side of [-1, 1]) {
    const revLens = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.06, 10), reverseMat);
    revLens.rotation.x = Math.PI / 2;
    revLens.position.set(side * 0.33, 0.86, 2.65);
    bodyGroup.add(revLens);
  }

  // Centered California License Plate (1NOM155 / 2HOP260 / 5EXY515 / 4GUS999)
  const plateMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.27), plateMat);
  plateMesh.position.set(0, 0.85, 2.665);
  bodyGroup.add(plateMesh);

  // Classic Front Grille + Hooded Quad Round Chrome Headlights
  const grille = new THREE.Mesh(
    new THREE.PlaneGeometry(1.48, 0.36),
    new THREE.MeshBasicMaterial({ map: createFrontGrilleTexture() })
  );
  grille.rotation.y = Math.PI;
  grille.position.set(0, 0.76, -2.59);
  bodyGroup.add(grille);

  for (const hx of [-0.98, -0.72, 0.72, 0.98]) {
    const hBezel = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.026, 8, 14), chromeMat);
    hBezel.position.set(hx, 0.90, -2.59);
    const hBulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), headMat);
    hBulb.scale.set(1, 1, 0.45);
    hBulb.position.set(hx, 0.90, -2.58);
    bodyGroup.add(hBezel, hBulb);
  }

  // 5. Curved Wrap-Around Chrome Front & Rear Bumpers + Rounded Bullet Bumperettes + Dual Exhausts!
  const frontBumper = new THREE.Mesh(createWrapBumperGeo(true), chromeMat);
  frontBumper.position.set(0, 0.50, -2.54);
  const rearBumper = new THREE.Mesh(createWrapBumperGeo(false), chromeMat);
  rearBumper.position.set(0, 0.51, 2.55);
  bodyGroup.add(frontBumper, rearBumper);

  const bumperetteGeo = new THREE.CapsuleGeometry(0.055, 0.22, 5, 8);
  for (const bx of [-0.74, 0.74]) {
    const rb = new THREE.Mesh(bumperetteGeo, chromeMat);
    rb.position.set(bx, 0.55, 2.79);
    const fb = new THREE.Mesh(bumperetteGeo, chromeMat);
    fb.position.set(bx, 0.54, -2.76);
    bodyGroup.add(rb, fb);

    // Chrome dual exhaust tailpipes with dark interior bore
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.082, 0.46, 10), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(bx * 0.82, 0.33, 2.66);
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 8), darkMetalMat);
    bore.rotation.x = Math.PI / 2;
    bore.position.set(bx * 0.82, 0.33, 2.88);
    bodyGroup.add(pipe, bore);
  }

  // 6. Plush Contoured Tan Leather Convertible Interior + Rounded Folded Soft-Top Boot!
  const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.12, 1.92), floorMat);
  cabinFloor.position.set(0, 0.82, 0.08);
  bodyGroup.add(cabinFloor);

  const frontSeat = new THREE.Mesh(createBenchSeatGeo(1.70, 0.64, 0.60), interiorMat);
  frontSeat.position.set(0, 0.88, -0.14);
  const rearSeat = new THREE.Mesh(createBenchSeatGeo(1.70, 0.60, 0.58), interiorMat);
  rearSeat.position.set(0, 0.88, 0.64);
  bodyGroup.add(frontSeat, rearSeat);

  // Rounded leather folded convertible soft-top boot hugging the rear cockpit lip!
  const bootBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 1.72, 6, 10), bootMat);
  bootBar.rotation.z = Math.PI / 2;
  bootBar.position.set(0, 1.20, 1.12);
  bodyGroup.add(bootBar);

  // Contoured padded dashboard + chrome gauge bezel + tilted 3-spoke classic steering wheel!
  const dash = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 1.66, 6, 10), bootMat);
  dash.rotation.z = Math.PI / 2;
  dash.position.set(0, 1.18, -0.72);
  bodyGroup.add(dash);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(-0.48, 1.30, -0.46);
  steeringWheel.rotation.x = 0.50;
  const swRim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.028, 8, 18), chromeMat);
  const swHub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 10), bootMat);
  swHub.rotation.x = Math.PI / 2;
  const swSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.032, 0.024), chromeMat);
  const swSpokeV = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.20, 0.024), chromeMat);
  swSpokeV.position.y = -0.10;
  steeringWheel.add(swRim, swHub, swSpoke, swSpokeV);
  bodyGroup.add(steeringWheel);

  // 7. Curved Panoramic Wrap-Around 1960s Windshield + Aerodynamic Rounded TAXI Roof Sign!
  const windshieldGroup = new THREE.Group();
  windshieldGroup.position.set(0, 1.38, -0.68);
  windshieldGroup.rotation.x = 0.40;

  // Curved cylindrical arc glass (authentic 1959-63 panoramic wrap-around!)
  const wsRadius = 1.65;
  const wsArc = 1.24;
  const wsGlassGeo = new THREE.CylinderGeometry(wsRadius, wsRadius, 0.56, 20, 1, true, Math.PI - wsArc * 0.5, wsArc);
  const wsGlass = new THREE.Mesh(wsGlassGeo, glassMat);
  wsGlass.position.z = wsRadius - 0.16;

  // Curved chrome top & bottom windshield frame moldings hugging the -Z arc!
  const wsTopArc = new THREE.Mesh(new THREE.TorusGeometry(wsRadius, 0.036, 8, 22, wsArc), chromeMat);
  wsTopArc.rotation.x = Math.PI / 2;
  wsTopArc.rotation.z = -Math.PI * 0.5 - wsArc * 0.5;
  wsTopArc.position.set(0, 0.28, wsRadius - 0.16);

  const wsBotArc = wsTopArc.clone();
  wsBotArc.position.y = -0.28;

  // Sleek angled chrome A-pillars at left & right edges of wrap-around arc
  const pillarX = Math.sin(wsArc * 0.5) * wsRadius;
  const pillarZ = wsRadius - 0.16 - Math.cos(wsArc * 0.5) * wsRadius;
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.60, 8), chromeMat);
    pillar.position.set(side * pillarX, 0, pillarZ);
    windshieldGroup.add(pillar);
  }
  const rearViewMirror = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.18, 4, 8), darkMetalMat);
  rearViewMirror.rotation.z = Math.PI / 2;
  rearViewMirror.position.set(0, 0.16, 0.06);
  windshieldGroup.add(wsGlass, wsTopArc, wsBotArc, rearViewMirror);
  bodyGroup.add(windshieldGroup);

  // Aerodynamic rounded illuminated TAXI roof beacon mounted cleanly on top header!
  const roofSignGroup = new THREE.Group();
  roofSignGroup.position.set(0, 1.78, -0.60);
  const signCap = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.58, 6, 10), darkMetalMat);
  signCap.rotation.z = Math.PI / 2;
  const signTexMat = new THREE.MeshBasicMaterial({ map: createTaxiRoofTexture() });
  const signFront = new THREE.Mesh(new THREE.PlaneGeometry(0.70, 0.22), signTexMat);
  signFront.position.z = 0.132;
  const signBack = signFront.clone();
  signBack.rotation.y = Math.PI;
  signBack.position.z = -0.132;
  roofSignGroup.add(signCap, signFront, signBack);
  bodyGroup.add(roofSignGroup);

  // Twin Flexible Rear-Fender Whip Antennas!
  const antennaPivots = [];
  for (const side of [-1, 1]) {
    const ap = new THREE.Group();
    ap.position.set(side * 1.02, 1.30, 1.88);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.022, 1.15, 6), chromeMat);
    rod.position.y = 0.57;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.034, 6, 6), chromeMat);
    tip.position.y = 1.16;
    ap.add(rod, tip);
    bodyGroup.add(ap);
    antennaPivots.push(ap);
  }

  // 8. Stylized Rounded Arcade Driver (no Minecraft blocks — capsule torso, shoulders & angled arms!)
  const driverGroup = new THREE.Group();
  driverGroup.position.set(-0.48, 1.12, -0.04);
  const driverTorsoMat = new THREE.MeshStandardMaterial({ color: driver.shirtColor, roughness: 0.72 });
  const driverSkinMat = new THREE.MeshStandardMaterial({ color: driver.skinColor, roughness: 0.62 });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.28, 6, 10), driverTorsoMat);
  torso.scale.set(1.18, 1.0, 0.78);
  torso.position.set(0, 0.26, 0);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.10, 0.14, 8), driverSkinMat);
  neck.position.set(0, 0.54, 0);

  const armGeo = new THREE.CapsuleGeometry(0.068, 0.34, 5, 8);
  const lArm = new THREE.Mesh(armGeo, driverSkinMat);
  lArm.position.set(-0.27, 0.31, -0.22);
  lArm.rotation.set(1.28, 0, -0.18);
  const rArm = new THREE.Mesh(armGeo, driverSkinMat);
  rArm.position.set(0.25, 0.31, -0.22);
  rArm.rotation.set(1.28, 0, 0.18);

  const driverHeadGroup = new THREE.Group();
  driverHeadGroup.position.set(0, 0.68, -0.02);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), driverSkinMat);
  const shades = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.085, 0.09), darkMetalMat);
  shades.position.set(0, 0.02, -0.19);
  driverHeadGroup.add(head, shades);

  let driverHairMesh = createDriverHairMesh(driver);
  driverHeadGroup.add(driverHairMesh);

  driverGroup.add(torso, neck, lArm, rArm, driverHeadGroup);
  bodyGroup.add(driverGroup);

  // 9. Rounded Back-Seat Passenger Figure (bounces & leans while carrying a fare!)
  const passengerSeatGroup = new THREE.Group();
  passengerSeatGroup.position.set(0.22, 1.12, 0.62);
  const pTorsoMat = new THREE.MeshStandardMaterial({ color: 0xe67e22, roughness: 0.72 });
  const pTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.26, 6, 10), pTorsoMat);
  pTorso.scale.set(1.12, 1.0, 0.78);
  pTorso.position.set(0, 0.25, 0);
  const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.205, 10, 10), new THREE.MeshStandardMaterial({ color: 0xd9a06c, roughness: 0.62 }));
  pHead.position.set(0, 0.64, 0);
  const pHair = new THREE.Mesh(new THREE.SphereGeometry(0.215, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), new THREE.MeshStandardMaterial({ color: 0x2b3a55, roughness: 0.75 }));
  pHair.position.set(0, 0.66, 0.02);
  const pArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.34, 5, 8), pTorsoMat);
  pArm.position.set(0.30, 0.50, -0.02);
  pArm.rotation.z = -0.42;
  passengerSeatGroup.add(pTorso, pHead, pHair, pArm);
  passengerSeatGroup.visible = false;
  bodyGroup.add(passengerSeatGroup);

  // 10. Crazy Dash Twin Turbo Exhaust Flames!
  const flameGroup = new THREE.Group();
  const flameMatOuter = new THREE.MeshBasicMaterial({ color: 0xff7b00, transparent: true, opacity: 0.88 });
  const flameMatInner = new THREE.MeshBasicMaterial({ color: 0x72efdd, transparent: true, opacity: 0.96 });
  for (const sx of [-0.60, 0.60]) {
    const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.95, 8), flameMatOuter);
    f1.rotation.x = Math.PI / 2;
    f1.position.set(sx, 0.33, 3.82);
    const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.20, 8), flameMatInner);
    f2.rotation.x = Math.PI / 2;
    f2.position.set(sx, 0.33, 3.48);
    flameGroup.add(f1, f2);
  }
  flameGroup.visible = false;
  bodyGroup.add(flameGroup);

  // 11. Rounded LatheGeometry Whitewall Tires & Deep-Dish 5-Spoke Chrome Hubcaps!
  const tireGeo = createCurvedTireGeo();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x15181e, roughness: 0.88, metalness: 0.05 });
  const whitewallGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.41, 18);
  whitewallGeo.rotateZ(Math.PI / 2);
  const whitewallMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.55 });
  const rimDishGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.425, 16);
  rimDishGeo.rotateZ(Math.PI / 2);
  const capDomeGeo = new THREE.SphereGeometry(0.13, 10, 8);
  const spinnerGeo = new THREE.BoxGeometry(0.45, 0.045, 0.22);

  const wheels = [];
  const frontPivots = [];
  const wheelPos = [
    [-1.16, 0.45, -1.60, true],
    [ 1.16, 0.45, -1.60, true],
    [-1.16, 0.45,  1.56, false],
    [ 1.16, 0.45,  1.56, false]
  ];
  for (const [wx, wy, wz, isFront] of wheelPos) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, wy, wz);
    const wMesh = new THREE.Group();
    const cap = new THREE.Mesh(capDomeGeo, chromeMat);
    cap.scale.set(0.45, 1, 1);
    cap.position.x = wx < 0 ? -0.20 : 0.20;
    wMesh.add(
      new THREE.Mesh(tireGeo, tireMat),
      new THREE.Mesh(whitewallGeo, whitewallMat),
      new THREE.Mesh(rimDishGeo, chromeMat),
      new THREE.Mesh(spinnerGeo, chromeMat),
      cap
    );
    pivot.add(wMesh);
    root.add(pivot);
    wheels.push(wMesh);
    if (isFront) frontPivots.push(pivot);
  }

  // 12. Soft Contact Drop Shadow Plane underneath the cab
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

const trafficGeoCache = {};
function getTrafficGeos() {
  if (trafficGeoCache.ready) return trafficGeoCache;

  // Sleek 1999 sculpted sedan side silhouette (sloped hood, raked windshield, curved roof, carved wheel arches!)
  const sedanShape = new THREE.Shape();
  sedanShape.moveTo(2.22, 0.42);
  sedanShape.lineTo(1.84, 0.38);
  sedanShape.absarc(1.38, 0.40, 0.46, 0, Math.PI, false);
  sedanShape.lineTo(-0.92, 0.36);
  sedanShape.absarc(-1.38, 0.40, 0.46, 0, Math.PI, false);
  sedanShape.lineTo(-2.22, 0.42);
  sedanShape.quadraticCurveTo(-2.30, 0.68, -2.18, 0.94);
  sedanShape.quadraticCurveTo(-1.55, 1.06, -0.88, 1.08);
  sedanShape.quadraticCurveTo(-0.52, 1.56, -0.24, 1.66);
  sedanShape.quadraticCurveTo(0.28, 1.72, 0.84, 1.64);
  sedanShape.quadraticCurveTo(1.18, 1.44, 1.44, 1.15);
  sedanShape.quadraticCurveTo(1.94, 1.13, 2.22, 1.03);
  sedanShape.quadraticCurveTo(2.28, 0.72, 2.22, 0.42);
  sedanShape.closePath();

  const sedanBody = new THREE.ExtrudeGeometry(sedanShape, {
    depth: 1.84,
    bevelEnabled: true,
    bevelThickness: 0.11,
    bevelSize: 0.08,
    bevelSegments: 2,
    curveSegments: 10
  });
  sedanBody.rotateY(-Math.PI / 2);
  sedanBody.translate(0.92, 0, 0);
  sedanBody.computeVertexNormals();

  const sedanGlassShape = new THREE.Shape();
  sedanGlassShape.moveTo(-0.84, 1.14);
  sedanGlassShape.quadraticCurveTo(-0.50, 1.54, -0.24, 1.60);
  sedanGlassShape.quadraticCurveTo(0.28, 1.65, 0.80, 1.58);
  sedanGlassShape.quadraticCurveTo(1.10, 1.42, 1.38, 1.14);
  sedanGlassShape.closePath();

  const sedanGlass = new THREE.ExtrudeGeometry(sedanGlassShape, {
    depth: 1.94,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.03,
    bevelSegments: 1,
    curveSegments: 8
  });
  sedanGlass.rotateY(-Math.PI / 2);
  sedanGlass.translate(0.97, 0, 0);
  sedanGlass.computeVertexNormals();

  // Sleek beveled SUV / wagon silhouette
  const suvShape = new THREE.Shape();
  suvShape.moveTo(2.38, 0.46);
  suvShape.lineTo(1.98, 0.40);
  suvShape.absarc(1.50, 0.42, 0.48, 0, Math.PI, false);
  suvShape.lineTo(-1.02, 0.38);
  suvShape.absarc(-1.50, 0.42, 0.48, 0, Math.PI, false);
  suvShape.lineTo(-2.36, 0.44);
  suvShape.quadraticCurveTo(-2.44, 0.74, -2.32, 1.06);
  suvShape.quadraticCurveTo(-1.66, 1.18, -0.96, 1.20);
  suvShape.quadraticCurveTo(-0.62, 1.76, -0.34, 1.90);
  suvShape.quadraticCurveTo(0.84, 1.96, 2.02, 1.88);
  suvShape.quadraticCurveTo(2.32, 1.74, 2.38, 1.18);
  suvShape.closePath();

  const suvBody = new THREE.ExtrudeGeometry(suvShape, {
    depth: 1.92,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.08,
    bevelSegments: 2,
    curveSegments: 10
  });
  suvBody.rotateY(-Math.PI / 2);
  suvBody.translate(0.96, 0, 0);
  suvBody.computeVertexNormals();

  const suvGlassShape = new THREE.Shape();
  suvGlassShape.moveTo(-0.92, 1.26);
  suvGlassShape.quadraticCurveTo(-0.60, 1.74, -0.34, 1.84);
  suvGlassShape.lineTo(1.94, 1.82);
  suvGlassShape.quadraticCurveTo(2.18, 1.72, 2.26, 1.26);
  suvGlassShape.closePath();

  const suvGlass = new THREE.ExtrudeGeometry(suvGlassShape, {
    depth: 2.02,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.03,
    bevelSegments: 1,
    curveSegments: 8
  });
  suvGlass.rotateY(-Math.PI / 2);
  suvGlass.translate(1.01, 0, 0);
  suvGlass.computeVertexNormals();

  // Rounded traffic tire via LatheGeometry
  const tPts = [
    new THREE.Vector2(0.24, -0.15),
    new THREE.Vector2(0.38, -0.15),
    new THREE.Vector2(0.42, -0.10),
    new THREE.Vector2(0.425, 0.0),
    new THREE.Vector2(0.42, 0.10),
    new THREE.Vector2(0.38, 0.15),
    new THREE.Vector2(0.24, 0.15)
  ];
  const tireGeo = new THREE.LatheGeometry(tPts, 14);
  tireGeo.rotateZ(Math.PI / 2);

  const hubGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.31, 10);
  hubGeo.rotateZ(Math.PI / 2);

  Object.assign(trafficGeoCache, {
    ready: true,
    sedanBody,
    sedanGlass,
    suvBody,
    suvGlass,
    tireGeo,
    hubGeo
  });
  return trafficGeoCache;
}

function createCarEnvMap(renderer) {
  // Lightweight procedural sunny California sky + cloud band + asphalt reflection map for glossy paint & chrome!
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  // Zenith cobalt sky -> bright sunlit coastal horizon -> warm golden asphalt reflection
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, '#1e6df5');
  grad.addColorStop(0.34, '#6cc4ff');
  grad.addColorStop(0.47, '#eef8ff');
  grad.addColorStop(0.51, '#fff9e6');
  grad.addColorStop(0.55, '#a89f91');
  grad.addColorStop(0.75, '#4b5059');
  grad.addColorStop(1.0, '#272a30');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  // Bright California sun highlight + fluffy horizon cloud streaks for crisp chrome glints!
  const sunGrad = ctx.createRadialGradient(184, 34, 3, 184, 34, 36);
  sunGrad.addColorStop(0, 'rgba(255, 255, 245, 1.0)');
  sunGrad.addColorStop(0.35, 'rgba(255, 244, 196, 0.72)');
  sunGrad.addColorStop(1, 'rgba(255, 244, 196, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(140, 0, 96, 72);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  for (const [cx, cy, rx, ry] of [[42, 46, 26, 7], [108, 42, 32, 8], [224, 48, 22, 6]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const equirectTex = new THREE.CanvasTexture(canvas);
  equirectTex.mapping = THREE.EquirectangularReflectionMapping;
  equirectTex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(equirectTex);
  equirectTex.dispose();
  pmrem.dispose();
  return envRT.texture;
}

function createTrafficCarMesh(colorHex, vehicleKind) {
  const g = new THREE.Group();
  const isBus = vehicleKind === 'bus';
  const isCableCar = vehicleKind === 'cablecar';
  const isSuv = vehicleKind === 'suv';
  const geos = getTrafficGeos();

  const w = isBus ? 2.65 : (isCableCar ? 2.55 : (isSuv ? 2.16 : 2.06));
  const h = isBus ? 2.55 : (isCableCar ? 2.65 : (isSuv ? 1.15 : 0.88));
  const l = isBus ? 8.6 : (isCableCar ? 7.8 : (isSuv ? 4.76 : 4.46));

  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    metalness: 0.24,
    roughness: 0.24,
    envMapIntensity: 1.15
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x385774,
    metalness: 0.45,
    roughness: 0.10,
    envMapIntensity: 1.45
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xedf2f7,
    metalness: 0.90,
    roughness: 0.14,
    envMapIntensity: 1.4
  });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xe62020 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff8d6 });

  if (isCableCar) {
    // Iconic San Francisco Maroon & Cream Cable Car with curved wood clerestory roof!
    const lower = new THREE.Mesh(new THREE.BoxGeometry(w, 1.15, l), new THREE.MeshStandardMaterial({ color: 0x8b1e24, roughness: 0.45 }));
    lower.position.y = 1.0;
    const upper = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 1.15, l - 0.6), new THREE.MeshStandardMaterial({ color: 0xf4e8c1, roughness: 0.52 }));
    upper.position.y = 2.15;
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, 0.72, l - 1.0), glassMat);
    winBand.position.y = 2.15;
    const roofGeo = new THREE.CylinderGeometry(w * 0.56, w * 0.56, l + 0.2, 14, 1, false, 0, Math.PI);
    roofGeo.rotateZ(Math.PI / 2);
    roofGeo.rotateY(Math.PI / 2);
    roofGeo.scale(1, 0.28, 1);
    const roof = new THREE.Mesh(roofGeo, new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.55 }));
    roof.position.y = 2.72;
    const clerestory = new THREE.Mesh(new THREE.BoxGeometry(w * 0.55, 0.28, l * 0.68), new THREE.MeshStandardMaterial({ color: 0x8b1e24, roughness: 0.45 }));
    clerestory.position.y = 3.16;
    const goldStripe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.14, l + 0.04), new THREE.MeshStandardMaterial({ color: 0xf4b41a, metalness: 0.5, roughness: 0.3 }));
    goldStripe.position.y = 1.54;
    g.add(lower, upper, winBand, roof, clerestory, goldStripe);
  } else if (isBus) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), bodyMat);
    body.position.y = h * 0.5 + 0.42;
    const roofCapGeo = new THREE.CylinderGeometry(w * 0.50, w * 0.50, l - 0.1, 12, 1, false, 0, Math.PI);
    roofCapGeo.rotateZ(Math.PI / 2);
    roofCapGeo.rotateY(Math.PI / 2);
    roofCapGeo.scale(1, 0.22, 1);
    const roofCap = new THREE.Mesh(roofCapGeo, bodyMat);
    roofCap.position.y = h + 0.40;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.34, l + 0.02), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }));
    stripe.position.y = 1.38;
    const winStrip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.85, l * 0.86), glassMat);
    winStrip.position.y = 2.15;
    g.add(body, roofCap, stripe, winStrip);
  } else {
    // Sleek Beveled Sculpted Sedan or SUV silhouette!
    const bodyMesh = new THREE.Mesh(isSuv ? geos.suvBody : geos.sedanBody, bodyMat);
    const glassMesh = new THREE.Mesh(isSuv ? geos.suvGlass : geos.sedanGlass, glassMat);
    g.add(bodyMesh, glassMesh);
  }

  // Rounded Chrome Bumpers + Headlights + Red Taillights
  const bumpGeo = new THREE.CapsuleGeometry(0.10, w - 0.06, 4, 8);
  bumpGeo.rotateZ(Math.PI / 2);
  const fBump = new THREE.Mesh(bumpGeo, chromeMat);
  fBump.position.set(0, 0.48, -l * 0.5 - 0.04);
  const rBump = new THREE.Mesh(bumpGeo, chromeMat);
  rBump.position.set(0, 0.48, l * 0.5 + 0.04);
  g.add(fBump, rBump);

  for (const sx of [-w * 0.34, w * 0.34]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.08), headMat);
    hl.position.set(sx, 0.82, -l * 0.5 - 0.02);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.08), tailMat);
    tl.position.set(sx, 0.84, l * 0.5 + 0.02);
    g.add(hl, tl);
  }

  // Rounded LatheGeometry Tires & Chrome Hubcaps
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.88 });
  const zOff = isBus || isCableCar ? l * 0.33 : (isSuv ? 1.50 : 1.38);
  const wxOff = isBus || isCableCar ? w * 0.49 : w * 0.48;
  for (const [wx, wz] of [[-wxOff, -zOff], [wxOff, -zOff], [-wxOff, zOff], [wxOff, zOff]]) {
    const wm = new THREE.Mesh(geos.tireGeo, wheelMat);
    wm.position.set(wx, 0.42, wz);
    const hm = new THREE.Mesh(geos.hubGeo, chromeMat);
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
    scene.environment = createCarEnvMap(renderer);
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
