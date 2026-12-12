// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#ifndef ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_WRAPPER_UTILS_H_
#define ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_WRAPPER_UTILS_H_

#include <memory>
#include <unordered_set>

#include "shell/common/gin_helper/wrappable_base.h"
#include "v8/include/v8.h"

namespace filament {
class Engine;
class IndexBuffer;
class IndirectLight;
class Material;
class MaterialInstance;
class Renderer;
class RenderTarget;
class Scene;
class Skybox;
class SwapChain;
class Texture;
class VertexBuffer;
class View;
}  // namespace filament

namespace electron::api {

// Shared lifetime state between FilamentEngine and all child wrappers so
// V8 GC destruction order or explicit engine.destroy() never causes UAF or
// Filament FEngine::shutdown() dependency-order aborts.
struct FilamentEngineState {
  FilamentEngineState();
  ~FilamentEngineState();
  FilamentEngineState(const FilamentEngineState&) = delete;
  FilamentEngineState& operator=(const FilamentEngineState&) = delete;

  filament::Engine* engine = nullptr;
  filament::IndirectLight* indirect_light = nullptr;
  filament::Skybox* skybox = nullptr;

  std::unordered_set<uint32_t> owned_entities;
  std::unordered_set<filament::View*> views;
  std::unordered_set<filament::Scene*> scenes;
  std::unordered_set<filament::Renderer*> renderers;
  std::unordered_set<filament::RenderTarget*> render_targets;
  std::unordered_set<filament::SwapChain*> swap_chains;
  std::unordered_set<filament::MaterialInstance*> material_instances;
  std::unordered_set<filament::Material*> materials;
  std::unordered_set<filament::VertexBuffer*> vertex_buffers;
  std::unordered_set<filament::IndexBuffer*> index_buffers;
  std::unordered_set<filament::IndirectLight*> indirect_lights;
  std::unordered_set<filament::Skybox*> skyboxes;
  std::unordered_set<filament::Texture*> textures;
  std::unordered_set<uint32_t> child_windows;
};

// Base class providing runtime type-tag validation on top of
// gin_helper::WrappableBase (whose default FromV8Impl lacks type checks).
enum class FilamentWrapperTag : uint32_t {
  kEngine = 0xF11A0001,
  kRenderer = 0xF11A0002,
  kScene = 0xF11A0003,
  kView = 0xF11A0004,
  kCamera = 0xF11A0005,
  kSwapChain = 0xF11A0006,
  kMaterial = 0xF11A0007,
  kMaterialInstance = 0xF11A0008,
  kVertexBuffer = 0xF11A0009,
  kIndexBuffer = 0xF11A000A,
  kTexture = 0xF11A000B,
  kTransformManager = 0xF11A000C,
  kRenderSurface = 0xF11A000D,
  kEntity = 0xF11A000E,
};

inline v8::Local<v8::Private> GetFilamentTypeTagKey(v8::Isolate* isolate) {
  return v8::Private::ForApi(
      isolate,
      v8::String::NewFromUtf8Literal(isolate, "electron::FilamentWrapperTag"));
}

inline void TagFilamentWrapper(v8::Isolate* isolate,
                               v8::Local<v8::Object> wrapper,
                               FilamentWrapperTag tag) {
  if (wrapper.IsEmpty()) {
    return;
  }
  v8::Local<v8::Context> context = isolate->GetCurrentContext();
  if (context.IsEmpty()) {
    return;
  }
  std::ignore = wrapper->SetPrivate(
      context, GetFilamentTypeTagKey(isolate),
      v8::Integer::NewFromUnsigned(isolate, static_cast<uint32_t>(tag)));
}

template <typename T>
T* UnwrapFilamentObject(v8::Isolate* isolate,
                        v8::Local<v8::Value> val,
                        FilamentWrapperTag expected_tag) {
  if (val.IsEmpty() || !val->IsObject()) {
    return nullptr;
  }
  v8::Local<v8::Object> obj = val.As<v8::Object>();
  if (obj->InternalFieldCount() != 1) {
    return nullptr;
  }
  v8::Local<v8::Context> context = isolate->GetCurrentContext();
  if (context.IsEmpty()) {
    return nullptr;
  }
  v8::Local<v8::Private> key = GetFilamentTypeTagKey(isolate);
  v8::Maybe<bool> has_tag = obj->HasPrivate(context, key);
  if (!has_tag.IsJust() || !has_tag.FromJust()) {
    return nullptr;
  }
  v8::Local<v8::Value> tag_val;
  if (!obj->GetPrivate(context, key).ToLocal(&tag_val) ||
      !tag_val->IsUint32()) {
    return nullptr;
  }
  if (tag_val.As<v8::Uint32>()->Value() !=
      static_cast<uint32_t>(expected_tag)) {
    return nullptr;
  }
  void* ptr = obj->GetAlignedPointerFromInternalField(
      0, v8::kEmbedderDataTypeTagDefault);
  if (!ptr) {
    return nullptr;
  }
  return static_cast<T*>(static_cast<gin_helper::WrappableBase*>(ptr));
}

}  // namespace electron::api

#endif  // ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_WRAPPER_UTILS_H_
