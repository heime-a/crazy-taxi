/**
 * Automated verification suite for CRAZY TAXI (Three.js Arcade).
 */
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import assert from 'assert';
import { fileURLToPath } from 'url';

import {
  ROAD_COORDS,
  LANDMARKS,
  JUMP_RAMPS,
  getGroundHeight,
  getGroundNormal,
  isOnRoad,
  generateCityData,
  resolveBuildingCollision
} from './city.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function testPwaManifestAndVendor() {
  console.log('Testing: Fullscreen PWA manifest, vendored Three.js, icons, and SW isolation...');
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  assert(html.includes('<link rel="manifest" href="manifest.webmanifest">'), 'Missing manifest link');
  assert(html.includes('type="module" src="game.js'), 'Missing ES module game script');
  assert(html.includes('id="hud-taximeter"'), 'Missing 1999 mechanical taximeter HUD');
  assert(html.includes('id="hud-dest-card"'), 'Missing destination postcard snapshot HUD');
  assert(html.includes('id="hud-shifter"'), 'Missing vertical (D)/(R) arcade shifter HUD');
  assert(html.includes('id="hud-fare-timer"'), 'Missing floating customer fare timer HUD');
  assert(html.includes('id="btn-voice"'), 'Missing VOX toggle button');
  assert(html.includes('id="voice-banner"'), 'Missing arcade voice caption banner');
  assert(html.includes('id="dash-speedlines"'), 'Missing arcade boost speed lines overlay');
  assert(html.includes('id="combo-badge"'), 'Missing crazy combo badge HUD');

  const threePath = path.join(__dirname, 'vendor/three.module.min.js');
  assert(fs.existsSync(threePath) && fs.statSync(threePath).size > 200000, 'Vendored Three.js module must exist locally');

  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'manifest.webmanifest'), 'utf8'));
  assert.strictEqual(manifest.display, 'fullscreen', 'Manifest must use fullscreen display mode');
  assert.strictEqual(manifest.scope, './');
  for (const icon of manifest.icons) {
    const p = path.join(__dirname, icon.src);
    assert(fs.existsSync(p) && fs.statSync(p).size > 100, `Missing icon: ${icon.src}`);
  }

  // Test SW cache isolation
  const swCode = fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf8');
  const deleted = [];
  let activateHandler = null;
  vm.runInNewContext(swCode, {
    self: {
      addEventListener: (t, fn) => { if (t === 'activate') activateHandler = fn; },
      skipWaiting: () => {},
      clients: { claim: () => {} }
    },
    caches: {
      keys: () => Promise.resolve(['crazy-taxi-3js-v1', 'crazy-taxi-3js-v2', 'crazy-taxi-3js-v3', 'crazy-taxi-3js-v4', 'crazy-taxi-3js-v5', 'crazy-taxi-3js-v6', 'crazy-taxi-3js-v7', 'crazy-taxi-3js-v8', 'lunar-lander-1979-v1']),
      delete: (k) => { deleted.push(k); return Promise.resolve(true); }
    },
    Promise
  });
  let waitP = null;
  activateHandler({ waitUntil: (p) => { waitP = p; } });
  await waitP;
  assert.deepStrictEqual(deleted, ['crazy-taxi-3js-v1', 'crazy-taxi-3js-v2', 'crazy-taxi-3js-v3', 'crazy-taxi-3js-v4', 'crazy-taxi-3js-v5', 'crazy-taxi-3js-v6', 'crazy-taxi-3js-v7'], 'SW must only clean old crazy-taxi-3js-* caches');
  console.log('PASS: Fullscreen PWA manifest, vendored Three.js, icons, and SW verified.');
}

function testCityHillsAndLandmarks() {
  console.log('Testing: San Francisco hills heightfield, jump ramps, landmarks, and building collisions...');
  const data = generateCityData();
  assert(data.buildings.length > 60, 'City should have rich building density');
  assert(data.props.length > 20, 'City should have knockable street props');
  assert(data.passengerSpots.length >= 40, 'City should have plenty of passenger spawn spots');
  assert.strictEqual(LANDMARKS.length, 10, 'City should have 10 iconic landmarks');

  // Verify north hills are noticeably elevated compared to coastal flat strip
  const southFlatH = getGroundHeight(0, 180);
  const northHillH = getGroundHeight(-80, -200);
  assert(northHillH > southFlatH + 8, `North hills (${northHillH}) must rise significantly above waterfront (${southFlatH})`);

  // Verify Seaside Pier stays level above ocean
  assert(getGroundHeight(0, 290) >= 1.9, 'Seaside Pier deck must sit safely above water');

  // Verify jump ramps add height cleanly above base terrain
  const r = JUMP_RAMPS[0];
  const hLow = getGroundHeight(r.x, r.z + r.length * 0.45);
  const hHigh = getGroundHeight(r.x, r.z - r.length * 0.45);
  assert(hHigh > hLow + 2.0, 'Jump ramp must slope upward toward launch lip');

  // Verify ground normal is unit length and upward-facing
  const n = getGroundNormal(-80, -120);
  const nLen = Math.hypot(n.x, n.y, n.z);
  assert(Math.abs(nLen - 1.0) < 0.01 && n.y > 0.5, 'Ground normal must be normalized and upward');

  // Verify roads are clear of building AABBs!
  for (const rc of ROAD_COORDS) {
    assert.strictEqual(isOnRoad(rc, 0), true);
    const col = resolveBuildingCollision(rc, 0, 2.2, data.buildings);
    assert.strictEqual(col.hit, false, `Main avenue x=${rc} z=0 must be clear of buildings`);
  }

  // Verify all landmark drop-off zones are clear of buildings
  for (const lm of LANDMARKS) {
    const col = resolveBuildingCollision(lm.dropX, lm.dropZ, 2.2, data.buildings);
    assert.strictEqual(col.hit, false, `Drop-off zone for ${lm.name} must not overlap any building`);
  }

  // Verify building collision actually pushes cab out of a building center
  const b0 = data.buildings[0];
  const insideCol = resolveBuildingCollision(b0.x + b0.w * 0.48, b0.z, 2.2, data.buildings);
  assert.strictEqual(insideCol.hit, true, 'Penetrating building footprint must trigger collision resolution');
  assert(insideCol.x >= b0.x + b0.w * 0.5 + 2.0, 'Collision resolution must push cab outside building edge');

  console.log('PASS: City hills, jump ramps, landmarks, road clearances, and building colliders verified.');
}

async function testGameSyntaxAndExports() {
  console.log('Testing: Game module syntax & fare/rank logic...');
  const gameMod = await import('./game.js');
  assert.strictEqual(gameMod.DRIVERS.length, 4, 'Must provide 4 Crazy Taxi drivers');
  assert.strictEqual(gameMod.DRIVERS[0].plate, '1NOM155', 'Axel must have authentic arcade plate 1NOM155');
  assert.strictEqual(gameMod.DRIVERS[1].plate, '2HOP260', 'B.D. Joe must have authentic arcade plate 2HOP260');
  assert.strictEqual(gameMod.DRIVERS[2].plate, '5EXY515', 'Gena must have authentic arcade plate 5EXY515');

  const speedy = gameMod.computeFareRating(15, 20);
  assert.strictEqual(speedy.label, 'SPEEDY!');
  assert.strictEqual(speedy.timeBonus, 5);

  const slow = gameMod.computeFareRating(2, 20);
  assert.strictEqual(slow.label, 'SLOW');

  assert.strictEqual(gameMod.computeLicenseRank(3500).rank, 'CLASS S');
  assert.strictEqual(gameMod.computeLicenseRank(1500).rank, 'CLASS B');
  assert.strictEqual(gameMod.computeLicenseRank(100).rank, 'CLASS E');
  console.log('PASS: Game module exports, fare ratings, and license ranks verified.');
}

async function testArcadeVoiceEngine() {
  console.log('Testing: Pre-rendered arcade voice clips, captions & priority...');
  const audioMod = await import('./audio.js');
  const clipIds = Object.keys(audioMod.VOICE_CLIPS);
  assert(clipIds.length >= 55, `Expected at least 55 voice clips, got ${clipIds.length}`);

  // Verify every declared arcade MP3 clip exists on disk and is non-empty
  for (const id of clipIds) {
    const clip = audioMod.VOICE_CLIPS[id];
    const clipPath = path.join(__dirname, clip.file);
    assert(fs.existsSync(clipPath) && fs.statSync(clipPath).size > 1000, `Missing or empty voice clip: ${clip.file}`);
  }
  for (const lm of LANDMARKS) {
    assert(audioMod.VOICE_CLIPS[`cust_dest_${lm.id}`], `Missing customer destination voice clip for ${lm.id}`);
  }

  const audio = new audioMod.CrazyAudio();
  const captions = [];
  audio.onVoiceCaption = (speaker, text, role) => captions.push({ speaker, text, role });

  audio.speakStartGo({ id: 'axel' });
  assert(captions.length === 1, 'speakStartGo should emit announcer caption');
  assert.strictEqual(captions[0].speaker, 'ANNOUNCER');
  assert.strictEqual(captions[0].role, 'announcer');

  // Lower-priority chatter must not interrupt active critical line
  const lowRes = audio.playClip('drv_axel_stunt', { priority: 1 });
  assert.strictEqual(lowRes, false, 'Lower-priority clip should not override critical line');

  // Higher/equal-priority line should be allowed after cancel
  audio.cancelSpeech();
  audio.speakPickup({ id: 'gena' }, 'PIZZA PARLOR');
  assert(captions.some((c) => c.role === 'customer' && c.text.toUpperCase().includes('PIZZA PARLOR')), 'Pickup voice should name destination');
  audio.cancelSpeech();
  console.log('PASS: All 55 pre-rendered arcade voice clips and engine logic verified.');
}

async function main() {
  await testPwaManifestAndVendor();
  testCityHillsAndLandmarks();
  await testGameSyntaxAndExports();
  await testArcadeVoiceEngine();
  console.log('\nALL CRAZY TAXI (THREE.JS) TESTS PASSED!');
}

main().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
