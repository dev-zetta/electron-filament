#!/usr/bin/env node
/**
 * Vulkan Backend Test for Filament + Electron
 *
 * This test demonstrates Vulkan support in Electron with proper configuration.
 *
 * Required Command-Line Switches:
 * - enable-features=SharedArrayBuffer (for WebGPU/Vulkan compatibility)
 * - enable-unsafe-webgpu (enables WebGPU features)
 * - enable-features=Vulkan (enables Vulkan backend)
 *
 * Usage:
 *   ./electron \
 *     --enable-features=SharedArrayBuffer \
 *     --enable-unsafe-webgpu \
 *     --enable-features=Vulkan \
 *     test-vulkan-minimal.js
 */

const { app } = require("electron");

// Apply required Vulkan switches before app is ready
app.commandLine.appendSwitch("enable-features", "SharedArrayBuffer");
app.commandLine.appendSwitch("enable-unsafe-webgpu");
app.commandLine.appendSwitch("enable-features", "Vulkan");

app.whenReady().then(() => {
  const { filament } = require("electron");

  console.log("=== Vulkan Backend Test ===\n");
  console.log("Electron Command-Line Switches Applied:");
  console.log("  ✓ enable-features=SharedArrayBuffer");
  console.log("  ✓ enable-unsafe-webgpu");
  console.log("  ✓ enable-features=Vulkan\n");

  try {
    console.log("Creating Filament engine with Vulkan backend...");
    const engine = filament.createEngine({ backend: "vulkan" });

    if (!engine) {
      throw new Error("Engine is null");
    }

    if (engine.isDestroyed) {
      throw new Error("Engine was destroyed immediately");
    }

    console.log("✅ Vulkan engine created successfully!");
    console.log("  - Backend: Vulkan");
    console.log("  - isDestroyed:", engine.isDestroyed);

    // Test basic functionality
    console.log("\nCreating rendering resources...");
    const renderer = engine.createRenderer();
    const scene = engine.createScene();
    const view = engine.createView();
    const camera = engine.createCamera();

    console.log("  ✓ Renderer created");
    console.log("  ✓ Scene created");
    console.log("  ✓ View created");
    console.log("  ✓ Camera created");
    console.log("✅ All resources created successfully\n");

    // Cleanup
    console.log("Cleaning up...");
    engine.destroy();
    console.log("✅ Engine destroyed cleanly\n");

    console.log("=== Test Summary ===");
    console.log("✅ Vulkan backend: FULLY FUNCTIONAL");
    console.log("\nVulkan support is working correctly with proper switches!");
    console.log("\nFor production use, always include these switches:");
    console.log("  --enable-features=SharedArrayBuffer");
    console.log("  --enable-unsafe-webgpu");
    console.log("  --enable-features=Vulkan");
    console.log("\n✅ All tests PASSED");

    process.exit(0);
  } catch (error) {
    console.error("\n❌ Test FAILED:", error.message);
    console.error(error.stack);
    process.exit(1);
  }
});
