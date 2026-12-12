const { app, BrowserWindow, filament } = require("electron");

app.commandLine.appendSwitch("disable-gpu");

app.whenReady().then(() => {
  const win = new BrowserWindow({ width: 800, height: 600 });
  win.loadURL("about:blank");

  try {
    console.log("Creating Vulkan engine...");
    const engine = filament.createEngine({ backend: "vulkan" });
    console.log("Vulkan engine created successfully");

    if (!engine || engine.isDestroyed) {
      throw new Error("Engine is null or destroyed");
    }

    console.log("Creating swap chain...");
    const sc = engine.createSwapChain(win);
    console.log("SwapChain created:", !!sc);

    const renderer = engine.createRenderer();
    const view = engine.createView();
    const scene = engine.createScene();
    const camera = engine.createCamera();

    view.setScene(scene);
    view.setCamera(camera);
    view.setViewport(0, 0, 800, 600);

    const began = renderer.beginFrame(sc);
    console.log("beginFrame:", began);
    if (began) {
      renderer.render(view);
      renderer.endFrame();
      console.log("Frame rendered successfully!");
    }

    engine.destroy();
    console.log("Vulkan test PASSED!");
    app.quit();
  } catch (e) {
    console.error("Vulkan test FAILED:", e.message);
    console.error(e.stack);
    process.exitCode = 1;
    app.quit();
  }
});
