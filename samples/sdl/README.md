# Filament SDL Sample Ports

- [Back to Samples Index](../README.md) · [Root README](../../README.md) · [Documentation Index](../../docs/README.md)

These are JavaScript ports of Filament's C++ SDL samples, running in Electron:
- [hellotriangle.js](hellotriangle.js)
- [hellopbr.js](hellopbr.js)
- [texturedquad.js](texturedquad.js)

## Running

```bash
./scripts/run-example.sh samples/sdl/hellotriangle.js
./scripts/run-example.sh samples/sdl/hellopbr.js
```

## Port Status

| Sample | C++ Original | JS Port | Notes |
|--------|-------------|---------|-------|
| hellotriangle | `filament/samples/hellotriangle.cpp` | ✅ Complete | Spinning colored triangle, bakedColor material |
| hellopbr | `filament/samples/hellopbr.cpp` | ✅ Partial | Sphere instead of Suzanne (no filameshio yet), same PBR material + sun + IBL |
| texturedquad | `filament/samples/texturedquad.cpp` | ❌ Needs Texture loading from file |
| suzanne | `filament/samples/suzanne.cpp` | ❌ Needs filameshio + IBL cubemap loading |
| gltf_viewer | `filament/samples/gltf_viewer.cpp` | ❌ Needs gltfio integration |

## Missing Infrastructure for Full Ports

- **filameshio**: Load `.filamesh` binary mesh files (Suzanne, etc.)
- **KTX loading**: Load `.ktx` cubemap files for IBL reflections
- **gltfio**: Load `.gltf`/`.glb` 3D models
- **Texture from file**: Load PNG/JPG/KTX textures from disk
