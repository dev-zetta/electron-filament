#!/usr/bin/env node
/**
 * Quick Material Load Test
 * Tests loading pre-compiled .filamat materials
 */

const fs = require('fs');
const path = require('path');
const { app, filament } = require('electron');

if (process.platform === 'linux' && !process.env.DISPLAY) {
  try {
    const socks = fs
      .readdirSync('/tmp/.X11-unix')
      .filter((f) => /^X\d+$/.test(f));
    if (socks.length > 0) {
      process.env.DISPLAY = `:${socks[0].slice(1)}`;
    }
  } catch {}
}

console.log('=== Material Load Test ===\n');

const ROOT_DIR = path.resolve(__dirname, '..');
const installedMat = path.join(
  ROOT_DIR,
  'filament',
  'install',
  'share',
  'filament',
  'defaultMaterial.filamat',
);
const materialPath = fs.existsSync(installedMat)
  ? installedMat
  : path.join(ROOT_DIR, 'materials', 'lit_opaque.filamat');

app.whenReady().then(() => {
  let engine = null;
  try {
    console.log(`Loading material from: ${materialPath}`);
    const materialBuffer = fs.readFileSync(materialPath);
    console.log(`Material size: ${materialBuffer.length} bytes\n`);

    engine = filament.createEngine({ backend: 'opengl' });
    console.log('✓ Engine created\n');

    const material = engine.createMaterial(materialBuffer);
    if (!material) {
      throw new Error('Could not create material');
    }

    console.log('✅ SUCCESS! Material loaded!');
    console.log(`   Material name: ${material.getName() || 'unnamed'}`);

    const instance = material.createInstance();
    if (!instance) {
      throw new Error('Failed to create material instance');
    }
    console.log('✅ Material instance created!');
    instance.destroy();
    material.destroy();
    engine.destroy();
    engine = null;
    console.log('\n✓ Engine destroyed');
    app.exit(0);
  } catch (error) {
    console.error('❌ ERROR:', error.message);
    console.error(error.stack);
    if (engine && !engine.isDestroyed) {
      engine.destroy();
    }
    app.exit(1);
  }
});
