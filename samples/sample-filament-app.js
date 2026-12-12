#!/usr/bin/env node
/**
 * Sample Filament Application
 * Demonstrates basic rendering with Filament in Electron
 */

const { app, BrowserWindow, filament } = require('electron');

let mainWindow = null;
let engine = null;
let renderer = null;
let scene = null;
let view = null;
let camera = null;
let swapChain = null;

function createWindow() {
  // Create the browser window
  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  // Load a simple HTML page
  mainWindow.loadURL('data:text/html,<html><body style="margin:0;background:#000"><h1 style="color:#fff;text-align:center;margin-top:20px">Filament Rendering</h1></body></html>');

  mainWindow.webContents.once('did-finish-load', () => {
    initFilament();
    startRenderLoop();
  });

  mainWindow.on('resize', () => {
    if (view && camera && mainWindow && !mainWindow.isDestroyed()) {
      const bounds = mainWindow.getContentBounds();
      const width = Math.max(1, bounds.width);
      const height = Math.max(1, bounds.height);
      view.setViewport(0, 0, width, height);
      camera.setProjection(45, width / height, 0.1, 100);
    }
  });

  mainWindow.on('closed', () => {
    stopRenderLoop();
    cleanupFilament();
    mainWindow = null;
  });
}

function initFilament() {
  try {
    console.log('Initializing Filament...');

    // Create engine
    engine = filament.createEngine({
      backend: 'opengl',
      featureLevel: 1
    });
    console.log('✓ Engine created');

    // Create renderer
    renderer = engine.createRenderer();
    console.log('✓ Renderer created');

    // Create scene
    scene = engine.createScene();
    console.log('✓ Scene created');

    // Create view
    view = engine.createView();
    console.log('✓ View created');

    // Create camera
    camera = engine.createCamera();
    console.log('✓ Camera created');

    // Create swap chain
    swapChain = engine.createSwapChain(mainWindow);
    console.log('✓ Swap chain created');

    // Configure view
    view.setScene(scene);
    view.setCamera(camera);
    view.setViewport(0, 0, 800, 600);
    view.setPostProcessingEnabled(false);
    console.log('✓ View configured');

    // Configure camera
    camera.setProjection(45, 800/600, 0.1, 100);
    camera.lookAt(
      [0, 2, 5],    // eye position
      [0, 0, 0],    // look at target
      [0, 1, 0]     // up vector
    );
    camera.setExposure(16.0, 1/125, 100);
    console.log('✓ Camera configured');

    console.log('Filament initialization complete!');
  } catch (error) {
    console.error('Failed to initialize Filament:', error);
    app.quit();
  }
}

let renderLoopId = null;

function startRenderLoop() {
  console.log('Starting render loop...');

  function render() {
    try {
      if (renderer && swapChain && view && !engine.isDestroyed) {
        // Begin frame
        if (renderer.beginFrame(swapChain)) {
          // Render the view
          renderer.render(view);

          // End frame
          renderer.endFrame();
        }
      }
    } catch (error) {
      console.error('Render error:', error);
    }

    // Continue loop
    if (mainWindow && !mainWindow.isDestroyed()) {
      renderLoopId = setTimeout(render, 16); // ~60 FPS
    }
  }

  render();
}

function stopRenderLoop() {
  if (renderLoopId) {
    clearTimeout(renderLoopId);
    renderLoopId = null;
  }
}

function cleanupFilament() {
  console.log('Cleaning up Filament...');

  if (engine && !engine.isDestroyed) {
    engine.destroy();
    console.log('✓ Engine destroyed');
  }

  engine = null;
  renderer = null;
  scene = null;
  view = null;
  camera = null;
  swapChain = null;
}

// App lifecycle
app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  stopRenderLoop();
  cleanupFilament();
});

console.log('Filament Sample Application');
console.log('===========================');
console.log('This sample demonstrates basic Filament integration.');
console.log('A window will open with Filament rendering initialized.');
console.log('');
