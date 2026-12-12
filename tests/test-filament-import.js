// Minimal test to check if filament module loads correctly

const { app } = require('electron');

app.whenReady().then(() => {
  console.log('=== Testing Filament Import ===');

  try {
    const { filament } = require('electron');
    console.log('✓ filament imported');
    console.log('  Type:', typeof filament);
    console.log('  Keys:', Object.keys(filament));
    console.log('  createEngine:', typeof filament.createEngine);

    if (typeof filament.createEngine === 'function') {
      console.log('✓ filament.createEngine is a function');

      try {
        const engine = filament.createEngine({ backend: 'opengl' });
        console.log('✓ Engine created successfully');
        console.log('  Engine type:', typeof engine);
        console.log('  Engine keys:', Object.keys(engine));
        engine.destroy();
        console.log('✓ Engine destroyed');
      } catch (err) {
        console.error('✗ Failed to create engine:', err.message);
      }
    } else {
      console.error('✗ filament.createEngine is not a function');
      console.error('  Actual value:', filament.createEngine);
    }
  } catch (err) {
    console.error('✗ Failed to import filament:', err.message);
    console.error('  Stack:', err.stack);
  }

  console.log('=== Test Complete ===');
  app.quit();
});
