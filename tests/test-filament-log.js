// Test that writes to a log file
const fs = require('fs');
const { app } = require('electron');

const log = (msg) => {
  const timestamp = new Date().toISOString();
  fs.appendFileSync('filament-test.log', `[${timestamp}] ${msg}\n`);
};

log('=== Starting Filament Test ===');

app.whenReady().then(() => {
  log('App ready');

  try {
    log('Attempting to import filament...');
    const { filament } = require('electron');
    log(`✓ filament imported: ${typeof filament}`);
    log(`  Keys: ${Object.keys(filament).join(', ')}`);
    log(`  createEngine: ${typeof filament.createEngine}`);

    if (typeof filament.createEngine === 'function') {
      log('✓ filament.createEngine is a function');

      try {
        log('Creating engine...');
        const engine = filament.createEngine({ backend: 'opengl' });
        log(`✓ Engine created: ${typeof engine}`);
        log(`  Engine keys: ${Object.keys(engine).join(', ')}`);

        log('Destroying engine...');
        engine.destroy();
        log('✓ Engine destroyed');
      } catch (err) {
        log(`✗ Failed to create engine: ${err.message}`);
        log(`  Stack: ${err.stack}`);
      }
    } else {
      log(`✗ filament.createEngine is not a function: ${filament.createEngine}`);
    }
  } catch (err) {
    log(`✗ Failed to import filament: ${err.message}`);
    log(`  Stack: ${err.stack}`);
  }

  log('=== Test Complete ===');
  app.quit();
});

app.on('will-quit', () => {
  log('App quitting');
});
