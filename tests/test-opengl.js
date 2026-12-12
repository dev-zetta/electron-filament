#!/usr/bin/env node
/**
 * Simple OpenGL Backend Test
 * Tests if the segfault is Vulkan-specific
 */

const { filament } = require('electron');

console.log('=== OpenGL Backend Test ===\n');

try {
  console.log('Creating engine with OpenGL backend...');
  const engine = filament.createEngine({ backend: 'opengl' });

  if (!engine) {
    console.error('❌ Engine is null');
    process.exit(1);
  }

  console.log('✓ Engine created successfully');
  console.log('  - isDestroyed:', engine.isDestroyed);

  // Try to create a renderer
  console.log('\nCreating renderer...');
  const renderer = engine.createRenderer();
  console.log('✓ Renderer created');

  // Cleanup
  console.log('\nCleaning up...');
  engine.destroy();
  console.log('✓ Engine destroyed');

  console.log('\n✅ OpenGL test PASSED');
  process.exit(0);

} catch (error) {
  console.error('❌ Test FAILED:', error.message);
  console.error(error.stack);
  process.exit(1);
}
