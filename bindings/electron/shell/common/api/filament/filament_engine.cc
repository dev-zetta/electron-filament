// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#include "shell/common/api/filament/filament_engine.h"

#include <cstdlib>
#include <cstring>
#include <optional>

#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wshadow"
#include <filament/Box.h>
#include <filament/Engine.h>
#include <filament/IndexBuffer.h>
#include <filament/IndirectLight.h>
#include <filament/LightManager.h>
#include <filament/Material.h>
#include <filament/MaterialChunkType.h>
#include <filament/MaterialEnums.h>
#include <filament/MaterialInstance.h>
#include <filament/RenderTarget.h>
#include <filament/RenderableManager.h>
#include <filament/Renderer.h>
#include <filament/Scene.h>
#include <filament/Skybox.h>
#include <filament/SwapChain.h>
#include <filament/Texture.h>
#include <filament/TransformManager.h>
#include <filament/VertexBuffer.h>
#include <filament/View.h>
#include <utils/EntityManager.h>
#pragma clang diagnostic pop

#if BUILDFLAG(IS_LINUX)
#include "shell/common/api/filament/filament_platform_linux.h"
#endif

#include "base/compiler_specific.h"
#include "base/logging.h"
#include "base/numerics/checked_math.h"
#include "content/public/browser/browser_thread.h"
#include "gin/object_template_builder.h"
#include "gin/per_isolate_data.h"
#include "shell/browser/api/electron_api_base_window.h"
#include "shell/browser/native_window.h"
#include "shell/common/api/filament/filament_camera.h"
#include "shell/common/api/filament/filament_index_buffer.h"
#include "shell/common/api/filament/filament_material.h"
#include "shell/common/api/filament/filament_material_instance.h"
#include "shell/common/api/filament/filament_render_surface.h"
#include "shell/common/api/filament/filament_renderer.h"
#include "shell/common/api/filament/filament_scene.h"
#include "shell/common/api/filament/filament_swapchain.h"
#include "shell/common/api/filament/filament_texture.h"
#include "shell/common/api/filament/filament_transform_manager.h"
#include "shell/common/api/filament/filament_vertex_buffer.h"
#include "shell/common/api/filament/filament_view.h"
#include "shell/common/gin_helper/dictionary.h"
#include "shell/common/gin_helper/handle.h"
#include "shell/common/gin_helper/object_template_builder.h"
#include "shell/common/node_includes.h"

namespace electron::api {

namespace {

bool CopyJsBufferToOwnedMemory(v8::Isolate* isolate,
                               v8::Local<v8::Value> val,
                               void** out_copy,
                               size_t* out_size) {
  *out_copy = nullptr;
  *out_size = 0;

  if (val.IsEmpty() || (!val->IsArrayBufferView() && !val->IsArrayBuffer())) {
    gin_helper::ErrorThrower(isolate).ThrowTypeError(
        "Buffer data must be an ArrayBuffer, TypedArray, or DataView");
    return false;
  }

  v8::Local<v8::ArrayBufferBase> ab;
  size_t byte_offset = 0;
  size_t byte_length = 0;
  if (val->IsArrayBufferView()) {
    auto view = val.As<v8::ArrayBufferView>();
    ab = view->GetBuffer();
    byte_offset = view->ByteOffset();
    byte_length = view->ByteLength();
  } else {
    ab = val.As<v8::ArrayBuffer>();
    byte_length = ab->ByteLength();
  }

  if (ab->WasDetached() || byte_length == 0) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Buffer data cannot be empty or detached");
    return false;
  }

  auto bs = ab->GetBackingStore();
  if (!bs || !bs->Data()) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Invalid ArrayBuffer backing store");
    return false;
  }

  void* copy = malloc(byte_length);
  if (!copy) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Out of memory allocating GPU staging buffer");
    return false;
  }

  UNSAFE_BUFFERS({
    const void* src = static_cast<const uint8_t*>(bs->Data()) + byte_offset;
    memcpy(copy, src, byte_length);
  });

  *out_copy = copy;
  *out_size = byte_length;
  return true;
}

std::optional<filament::VertexAttribute> ParseVertexAttribute(
    const std::string& raw_name) {
  std::string name = raw_name;
  if (name.size() >= 2 && name[0] == 'a' && name[1] == '_') {
    name = name.substr(2);
  }

  if (name == "position" || name == "pos") {
    return filament::VertexAttribute::POSITION;
  }
  if (name == "tangent" || name == "tangents") {
    return filament::VertexAttribute::TANGENTS;
  }
  // Normal: map to CUSTOM0 so custom float3 normal shaders work without
  // colliding with quaternion TANGENTS or POSITION.
  if (name == "normal" || name == "norm") {
    return filament::VertexAttribute::CUSTOM0;
  }
  if (name == "color" || name == "colour") {
    return filament::VertexAttribute::COLOR;
  }
  if (name == "uv" || name == "uv0" || name == "texcoord" ||
      name == "texCoord") {
    return filament::VertexAttribute::UV0;
  }
  if (name == "uv1") {
    return filament::VertexAttribute::UV1;
  }
  if (name == "bone_indices" || name == "boneIndices") {
    return filament::VertexAttribute::BONE_INDICES;
  }
  if (name == "bone_weights" || name == "boneWeights") {
    return filament::VertexAttribute::BONE_WEIGHTS;
  }
  if (name == "custom0") return filament::VertexAttribute::CUSTOM0;
  if (name == "custom1") return filament::VertexAttribute::CUSTOM1;
  if (name == "custom2") return filament::VertexAttribute::CUSTOM2;
  if (name == "custom3") return filament::VertexAttribute::CUSTOM3;
  if (name == "custom4") return filament::VertexAttribute::CUSTOM4;
  if (name == "custom5") return filament::VertexAttribute::CUSTOM5;
  if (name == "custom6") return filament::VertexAttribute::CUSTOM6;
  if (name == "custom7") return filament::VertexAttribute::CUSTOM7;
  return std::nullopt;
}

std::optional<filament::backend::ElementType> ParseElementType(
    const std::string& t) {
  using ET = filament::backend::ElementType;
  if (t == "float") return ET::FLOAT;
  if (t == "float2") return ET::FLOAT2;
  if (t == "float3") return ET::FLOAT3;
  if (t == "float4") return ET::FLOAT4;
  if (t == "byte") return ET::BYTE;
  if (t == "byte2") return ET::BYTE2;
  if (t == "byte3") return ET::BYTE3;
  if (t == "byte4") return ET::BYTE4;
  if (t == "ubyte") return ET::UBYTE;
  if (t == "ubyte2") return ET::UBYTE2;
  if (t == "ubyte3") return ET::UBYTE3;
  if (t == "ubyte4") return ET::UBYTE4;
  if (t == "short") return ET::SHORT;
  if (t == "short2") return ET::SHORT2;
  if (t == "short3") return ET::SHORT3;
  if (t == "short4") return ET::SHORT4;
  if (t == "ushort") return ET::USHORT;
  if (t == "ushort2") return ET::USHORT2;
  if (t == "ushort3") return ET::USHORT3;
  if (t == "ushort4") return ET::USHORT4;
  if (t == "int") return ET::INT;
  if (t == "uint") return ET::UINT;
  if (t == "half") return ET::HALF;
  if (t == "half2") return ET::HALF2;
  if (t == "half3") return ET::HALF3;
  if (t == "half4") return ET::HALF4;
  return std::nullopt;
}

uint32_t GetElementTypeSize(filament::backend::ElementType t) {
  using ET = filament::backend::ElementType;
  switch (t) {
    case ET::BYTE:
    case ET::UBYTE:
      return 1;
    case ET::BYTE2:
    case ET::UBYTE2:
    case ET::SHORT:
    case ET::USHORT:
    case ET::HALF:
      return 2;
    case ET::BYTE3:
    case ET::UBYTE3:
      return 3;
    case ET::BYTE4:
    case ET::UBYTE4:
    case ET::SHORT2:
    case ET::USHORT2:
    case ET::HALF2:
    case ET::INT:
    case ET::UINT:
    case ET::FLOAT:
      return 4;
    case ET::SHORT3:
    case ET::USHORT3:
    case ET::HALF3:
      return 6;
    case ET::SHORT4:
    case ET::USHORT4:
    case ET::HALF4:
    case ET::FLOAT2:
      return 8;
    case ET::FLOAT3:
      return 12;
    case ET::FLOAT4:
      return 16;
  }
  return 4;
}

// Type-safe lookup of BaseWindow via TrackableObject's weak map.
BaseWindow* LookupBaseWindowSafely(v8::Isolate* isolate,
                                   v8::Local<v8::Value> window_handle) {
  if (window_handle.IsEmpty() || !window_handle->IsObject()) {
    return nullptr;
  }
  return BaseWindow::FromValue(isolate, window_handle);
}

}  // namespace

FilamentEngineState::FilamentEngineState() = default;
FilamentEngineState::~FilamentEngineState() = default;

// static
void FilamentEngine::BuildPrototype(
    v8::Isolate* isolate,
    v8::Local<v8::FunctionTemplate> prototype) {
  prototype->SetClassName(gin::StringToV8(isolate, "FilamentEngine"));
  gin_helper::ObjectTemplateBuilder(isolate, prototype->PrototypeTemplate())
      .SetMethod("createRenderer", &FilamentEngine::CreateRenderer)
      .SetMethod("createScene", &FilamentEngine::CreateScene)
      .SetMethod("createView", &FilamentEngine::CreateView)
      .SetMethod("createCamera", &FilamentEngine::CreateCamera)
      .SetMethod("createSwapChain", &FilamentEngine::CreateSwapChain)
      .SetMethod("createChildWindowSwapChain",
                 &FilamentEngine::CreateChildWindowSwapChain)
      .SetMethod("createMaterial", &FilamentEngine::CreateMaterial)
      .SetMethod("createVertexBuffer", &FilamentEngine::CreateVertexBuffer)
      .SetMethod("createIndexBuffer", &FilamentEngine::CreateIndexBuffer)
      .SetMethod("getDefaultMaterial", &FilamentEngine::GetDefaultMaterial)
      .SetMethod("getTransformManager", &FilamentEngine::GetTransformManager)
      .SetMethod("createEntity", &FilamentEngine::CreateEntity)
      .SetMethod("destroyEntity", &FilamentEngine::DestroyEntity)
      .SetMethod("buildRenderable", &FilamentEngine::BuildRenderable)
      .SetMethod("createHeadlessSwapChain",
                 &FilamentEngine::CreateHeadlessSwapChain)
      .SetMethod("createRenderSurface", &FilamentEngine::CreateRenderSurface)
      .SetMethod("createLight", &FilamentEngine::CreateLight)
      .SetMethod("createTexture", &FilamentEngine::CreateTexture)
      .SetMethod("setIndirectLight", &FilamentEngine::SetIndirectLight)
      .SetMethod("setSkybox", &FilamentEngine::SetSkybox)
      .SetMethod("flush", &FilamentEngine::Flush)
      .SetMethod("flushAndWait", &FilamentEngine::FlushAndWait)
      .SetMethod("pumpMessageQueues", &FilamentEngine::PumpMessageQueues)
      .SetMethod("destroy", &FilamentEngine::Destroy)
      .SetProperty("isDestroyed", &FilamentEngine::IsDestroyed);
}

FilamentEngine::FilamentEngine()
    : state_(std::make_shared<FilamentEngineState>()) {}

FilamentEngine::~FilamentEngine() {
  Destroy();
}

void FilamentEngine::WillBeDestroyed() {
  Destroy();
}

// static
gin_helper::WrappableBase* FilamentEngine::New(gin::Arguments* args) {
  gin_helper::ErrorThrower thrower(args->isolate());
  if (!content::BrowserThread::CurrentlyOn(content::BrowserThread::UI)) {
    thrower.ThrowError(
        "FilamentEngine can only be created on the main browser UI thread");
    return nullptr;
  }

  FilamentEngineOptions options;
  if (args->Length() > 0 && !args->PeekNext()->IsUndefined() &&
      !args->PeekNext()->IsNull()) {
    gin_helper::Dictionary opts_dict;
    if (!args->GetNext(&opts_dict)) {
      thrower.ThrowTypeError("FilamentEngine options must be an object");
      return nullptr;
    }
    opts_dict.Get("backend", &options.backend);
    opts_dict.Get("featureLevel", &options.feature_level);
    opts_dict.Get("enableValidation", &options.enable_validation);
  }

  filament::backend::Backend dummy_backend;
  if (!ParseBackend(options.backend, &dummy_backend)) {
    thrower.ThrowError("Invalid backend: " + options.backend);
    return nullptr;
  }
  if (options.feature_level < 0 || options.feature_level > 3) {
    thrower.ThrowRangeError("Feature level must be between 0 and 3");
    return nullptr;
  }

  auto* raw_engine = new FilamentEngine();
  if (!raw_engine->Initialize(options)) {
    delete raw_engine;
    thrower.ThrowError("Failed to initialize Filament engine with backend: " +
                       options.backend);
    return nullptr;
  }

  raw_engine->InitWithArgs(args);
  TagFilamentWrapper(args->isolate(), raw_engine->GetWrapper(), kTag);
  return raw_engine;
}

bool FilamentEngine::Initialize(const FilamentEngineOptions& options) {
  if (initialized_) {
    return true;
  }

  filament::backend::Backend backend = filament::backend::Backend::DEFAULT;
  if (!ParseBackend(options.backend, &backend)) {
    return false;
  }

  if (backend == filament::backend::Backend::VULKAN) {
    LOG(WARNING)
        << "Vulkan backend selected; run Electron with --disable-gpu to avoid "
           "GPU driver contention.";
  }

  filament::Engine::Builder builder;
  builder.backend(backend);
  builder.featureLevel(
      static_cast<filament::Engine::FeatureLevel>(options.feature_level));

  filament::Engine* engine = builder.build();
  if (!engine) {
    LOG(ERROR) << "Failed to create Filament engine with backend: "
               << options.backend;
    return false;
  }

  state_->engine = engine;
  initialized_ = true;
  return true;
}

// static
bool FilamentEngine::ParseBackend(const std::string& backend_name,
                                  filament::backend::Backend* out) {
  if (backend_name.empty() || backend_name == "default") {
    *out = filament::backend::Backend::DEFAULT;
    return true;
  }
  if (backend_name == "opengl") {
    *out = filament::backend::Backend::OPENGL;
    return true;
  }
  if (backend_name == "vulkan") {
    *out = filament::backend::Backend::VULKAN;
    return true;
  }
  if (backend_name == "metal") {
    *out = filament::backend::Backend::METAL;
    return true;
  }
  if (backend_name == "noop") {
    *out = filament::backend::Backend::NOOP;
    return true;
  }
  return false;
}

v8::Local<v8::Value> FilamentEngine::CreateRenderer(v8::Isolate* isolate) {
  filament::Engine* engine = GetEngine();
  if (!engine) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Engine is destroyed or not initialized");
    return v8::Null(isolate);
  }
  auto* renderer = engine->createRenderer();
  if (!renderer) {
    gin_helper::ErrorThrower(isolate).ThrowError("Failed to create renderer");
    return v8::Null(isolate);
  }
  auto handle = FilamentRenderer::Create(isolate, state_, renderer);
  return handle.IsEmpty() ? v8::Null(isolate).As<v8::Value>() : handle.ToV8();
}

v8::Local<v8::Value> FilamentEngine::CreateScene(v8::Isolate* isolate) {
  filament::Engine* engine = GetEngine();
  if (!engine) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Engine is destroyed or not initialized");
    return v8::Null(isolate);
  }
  auto* scene = engine->createScene();
  if (!scene) {
    gin_helper::ErrorThrower(isolate).ThrowError("Failed to create scene");
    return v8::Null(isolate);
  }
  auto handle = FilamentScene::Create(isolate, state_, scene);
  return handle.IsEmpty() ? v8::Null(isolate).As<v8::Value>() : handle.ToV8();
}

v8::Local<v8::Value> FilamentEngine::CreateView(v8::Isolate* isolate) {
  filament::Engine* engine = GetEngine();
  if (!engine) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Engine is destroyed or not initialized");
    return v8::Null(isolate);
  }
  auto* view = engine->createView();
  if (!view) {
    gin_helper::ErrorThrower(isolate).ThrowError("Failed to create view");
    return v8::Null(isolate);
  }
  auto handle = FilamentView::Create(isolate, state_, view);
  return handle.IsEmpty() ? v8::Null(isolate).As<v8::Value>() : handle.ToV8();
}

v8::Local<v8::Value> FilamentEngine::CreateCamera(v8::Isolate* isolate) {
  filament::Engine* engine = GetEngine();
  if (!engine) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Engine is destroyed or not initialized");
    return v8::Null(isolate);
  }
  auto& entity_manager = utils::EntityManager::get();
  auto entity = entity_manager.create();
  auto* camera = engine->createCamera(entity);
  if (!camera) {
    entity_manager.destroy(entity);
    gin_helper::ErrorThrower(isolate).ThrowError("Failed to create camera");
    return v8::Null(isolate);
  }
  state_->owned_entities.insert(entity.getId());
  auto handle = FilamentCamera::Create(isolate, state_, camera, entity);
  return handle.IsEmpty() ? v8::Null(isolate).As<v8::Value>() : handle.ToV8();
}

v8::Local<v8::Value> FilamentEngine::CreateSwapChain(
    v8::Isolate* isolate,
    v8::Local<v8::Value> window_handle) {
  filament::Engine* engine = GetEngine();
  if (!engine) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Engine is destroyed or not initialized");
    return v8::Null(isolate);
  }

#if BUILDFLAG(IS_LINUX)
  if (!IsRunningOnX11()) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Filament window SwapChain on Linux requires X11 Ozone platform "
        "(--ozone-platform=x11); use createHeadlessSwapChain or "
        "createRenderSurface on Wayland.");
    return v8::Null(isolate);
  }
#endif

  BaseWindow* base_window = LookupBaseWindowSafely(isolate, window_handle);
  if (!base_window) {
    gin_helper::ErrorThrower(isolate).ThrowTypeError(
        "Invalid window handle - must be a live BrowserWindow or BaseWindow");
    return v8::Null(isolate);
  }

  NativeWindow* native_window = base_window->window();
  if (!native_window) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Window has no native window");
    return v8::Null(isolate);
  }

  void* native_handle =
      reinterpret_cast<void*>(native_window->GetAcceleratedWidget());
  if (!native_handle) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Failed to get native window handle");
    return v8::Null(isolate);
  }

  auto* swap_chain = engine->createSwapChain(native_handle);
  if (!swap_chain) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Failed to create swap chain");
    return v8::Null(isolate);
  }

  auto handle = FilamentSwapChain::Create(isolate, state_, swap_chain);
  return handle.IsEmpty() ? v8::Null(isolate).As<v8::Value>() : handle.ToV8();
}

v8::Local<v8::Value> FilamentEngine::CreateChildWindowSwapChain(
    v8::Isolate* isolate,
    v8::Local<v8::Value> window_handle,
    gin_helper::Dictionary bounds) {
  filament::Engine* engine = GetEngine();
  if (!engine) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Engine is destroyed or not initialized");
    return v8::Null(isolate);
  }

#if BUILDFLAG(IS_LINUX)
  if (!IsRunningOnX11()) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Filament child-window SwapChain on Linux requires X11 Ozone platform "
        "(--ozone-platform=x11)");
    return v8::Null(isolate);
  }

  BaseWindow* base_window = LookupBaseWindowSafely(isolate, window_handle);
  if (!base_window || !base_window->window()) {
    gin_helper::ErrorThrower(isolate).ThrowTypeError(
        "Invalid window handle - must be a live BrowserWindow or BaseWindow");
    return v8::Null(isolate);
  }

  uint32_t parent_xid =
      static_cast<uint32_t>(base_window->window()->GetAcceleratedWidget());
  if (!parent_xid) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Failed to get native parent X11 window handle");
    return v8::Null(isolate);
  }

  int x = 0;
  int y = 0;
  uint32_t width = 0;
  uint32_t height = 0;
  bounds.Get("x", &x);
  bounds.Get("y", &y);
  bounds.Get("width", &width);
  bounds.Get("height", &height);
  if (width == 0 || height == 0) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Child window SwapChain width and height must be > 0");
    return v8::Null(isolate);
  }

  uint32_t child_xid =
      CreateFilamentChildWindow(parent_xid, x, y, width, height);
  if (!child_xid) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Failed to create child X11 window for Filament SwapChain");
    return v8::Null(isolate);
  }

  void* native_handle =
      reinterpret_cast<void*>(static_cast<uintptr_t>(child_xid));
  auto* swap_chain = engine->createSwapChain(native_handle);
  if (!swap_chain) {
    DestroyFilamentChildWindow(child_xid);
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Failed to create Filament SwapChain on child X11 window");
    return v8::Null(isolate);
  }

  auto handle = FilamentSwapChain::Create(isolate, state_, swap_chain,
                                          /*owned_by_surface=*/false,
                                          child_xid);
  return handle.IsEmpty() ? v8::Null(isolate).As<v8::Value>() : handle.ToV8();
#else
  gin_helper::ErrorThrower(isolate).ThrowError(
      "createChildWindowSwapChain is currently supported on Linux X11");
  return v8::Null(isolate);
#endif
}

v8::Local<v8::Value> FilamentEngine::CreateMaterial(
    v8::Isolate* isolate,
    v8::Local<v8::Value> package_data) {
  filament::Engine* engine = GetEngine();
  if (!engine) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Engine is destroyed or not initialized");
    return v8::Null(isolate);
  }

  if (package_data.IsEmpty() || (!package_data->IsArrayBuffer() &&
                                 !package_data->IsArrayBufferView())) {
    gin_helper::ErrorThrower(isolate).ThrowTypeError(
        "Material package must be an ArrayBuffer, TypedArray, or Buffer");
    return v8::Null(isolate);
  }

  v8::Local<v8::ArrayBufferBase> buffer;
  size_t byte_offset = 0;
  size_t byte_length = 0;

  if (package_data->IsArrayBufferView()) {
    auto view = package_data.As<v8::ArrayBufferView>();
    buffer = view->GetBuffer();
    byte_offset = view->ByteOffset();
    byte_length = view->ByteLength();
  } else {
    buffer = package_data.As<v8::ArrayBuffer>();
    byte_length = buffer->ByteLength();
  }

  if (buffer->WasDetached() || byte_length == 0) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Material package cannot be empty or detached");
    return v8::Null(isolate);
  }

  std::shared_ptr<v8::BackingStore> backing_store = buffer->GetBackingStore();
  if (!backing_store || !backing_store->Data()) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Invalid ArrayBuffer backing store");
    return v8::Null(isolate);
  }

  // Pre-validate .filamat filaflat chunk table and MATERIAL_VERSION before
  // calling Material::Builder::build(), because Filament panics (SIGABRT) under
  // -fno-exceptions on corrupt packages, version mismatches, or missing shaders.
  bool has_version = false;
  uint32_t mat_version = 0;
  bool has_glsl = false;
  bool has_spirv = false;
  bool has_metal = false;

  UNSAFE_BUFFERS({
    const uint8_t* pkg =
        static_cast<const uint8_t*>(backing_store->Data()) + byte_offset;
    size_t offset = 0;
    while (offset < byte_length) {
      if (byte_length - offset < sizeof(uint64_t) + sizeof(uint32_t)) {
        gin_helper::ErrorThrower(isolate).ThrowError(
            "Invalid or truncated .filamat material package");
        return v8::Null(isolate);
      }
      uint64_t chunk_type_raw = 0;
      uint32_t chunk_size = 0;
      memcpy(&chunk_type_raw, pkg + offset, sizeof(uint64_t));
      memcpy(&chunk_size, pkg + offset + sizeof(uint64_t), sizeof(uint32_t));
      offset += sizeof(uint64_t) + sizeof(uint32_t);
      if (chunk_size > byte_length - offset) {
        gin_helper::ErrorThrower(isolate).ThrowError(
            "Corrupt .filamat material package: chunk exceeds buffer bounds");
        return v8::Null(isolate);
      }
      const auto chunk_type = static_cast<filamat::ChunkType>(chunk_type_raw);
      if (chunk_type == filamat::ChunkType::MaterialVersion) {
        if (chunk_size != sizeof(uint32_t)) {
          gin_helper::ErrorThrower(isolate).ThrowError(
              "Corrupt .filamat material package: invalid MAT_VERS chunk size");
          return v8::Null(isolate);
        }
        memcpy(&mat_version, pkg + offset, sizeof(uint32_t));
        has_version = true;
      } else if (chunk_type == filamat::ChunkType::MaterialGlsl ||
                 chunk_type == filamat::ChunkType::MaterialEssl1) {
        has_glsl = true;
      } else if (chunk_type == filamat::ChunkType::MaterialSpirv) {
        has_spirv = true;
      } else if (chunk_type == filamat::ChunkType::MaterialMetal ||
                 chunk_type == filamat::ChunkType::MaterialMetalLibrary) {
        has_metal = true;
      }
      offset += chunk_size;
    }
  });

  if (!has_version) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Invalid .filamat material package: missing MAT_VERS chunk");
    return v8::Null(isolate);
  }
  if (mat_version != filament::MATERIAL_VERSION) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Material version mismatch: expected " +
        std::to_string(filament::MATERIAL_VERSION) + ", got " +
        std::to_string(mat_version) +
        " (recompile material with matching matc)");
    return v8::Null(isolate);
  }
  const auto active_backend = engine->getBackend();
  if (active_backend == filament::backend::Backend::OPENGL && !has_glsl) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Material package does not contain OpenGL (GLSL) shaders");
    return v8::Null(isolate);
  }
  if (active_backend == filament::backend::Backend::VULKAN && !has_spirv) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Material package does not contain Vulkan (SPIR-V) shaders");
    return v8::Null(isolate);
  }
  if (active_backend == filament::backend::Backend::METAL && !has_metal) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Material package does not contain Metal shaders");
    return v8::Null(isolate);
  }

  // Material::Builder::build parses and copies the package synchronously.
  filament::Material* material = nullptr;
  UNSAFE_BUFFERS({
    const uint8_t* base_ptr =
        static_cast<const uint8_t*>(backing_store->Data());
    material = filament::Material::Builder()
                   .package(base_ptr + byte_offset, byte_length)
                   .build(*engine);
  });

  if (!material) {
    gin_helper::ErrorThrower(isolate).ThrowError("Failed to create material");
    return v8::Null(isolate);
  }

  auto handle = FilamentMaterial::Create(isolate, state_, material);
  return handle.IsEmpty() ? v8::Null(isolate).As<v8::Value>() : handle.ToV8();
}

v8::Local<v8::Value> FilamentEngine::CreateVertexBuffer(
    v8::Isolate* isolate,
    gin_helper::Dictionary options) {
  filament::Engine* engine = GetEngine();
  if (!engine) {
    gin_helper::ErrorThrower(isolate).ThrowError("Engine is destroyed");
    return v8::Null(isolate);
  }

  uint32_t vertex_count = 0;
  options.Get("vertexCount", &vertex_count);
  if (vertex_count == 0) {
    gin_helper::ErrorThrower(isolate).ThrowError("vertexCount must be > 0");
    return v8::Null(isolate);
  }

  uint32_t buffer_count = 1;
  options.Get("bufferCount", &buffer_count);
  if (buffer_count == 0 || buffer_count > 8) {
    gin_helper::ErrorThrower(isolate).ThrowRangeError(
        "bufferCount must be between 1 and 8");
    return v8::Null(isolate);
  }

  v8::Local<v8::Value> attrs_val;
  if (!options.Get("attributes", &attrs_val) || !attrs_val->IsArray()) {
    gin_helper::ErrorThrower(isolate).ThrowError("attributes must be an array");
    return v8::Null(isolate);
  }
  auto attrs = attrs_val.As<v8::Array>();
  if (attrs->Length() == 0) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "attributes array cannot be empty");
    return v8::Null(isolate);
  }

  struct ParsedAttr {
    filament::VertexAttribute attr;
    filament::backend::ElementType type;
    uint32_t buffer_index = 0;
    uint32_t offset = 0;
    uint32_t stride = 0;
    bool has_offset = false;
    bool has_stride = false;
    bool normalized = false;
  };

  std::vector<ParsedAttr> parsed_attrs;
  parsed_attrs.reserve(attrs->Length());
  auto ctx = isolate->GetCurrentContext();
  bool any_explicit_layout = false;

  for (uint32_t i = 0; i < attrs->Length(); ++i) {
    v8::Local<v8::Value> item;
    if (!attrs->Get(ctx, i).ToLocal(&item) || !item->IsObject()) {
      gin_helper::ErrorThrower(isolate).ThrowTypeError(
          "Each vertex attribute descriptor must be an object");
      return v8::Null(isolate);
    }
    gin_helper::Dictionary attr_dict(isolate, item.As<v8::Object>());

    std::string attr_name;
    if (!attr_dict.Get("name", &attr_name)) {
      attr_dict.Get("attribute", &attr_name);
    }
    auto va = ParseVertexAttribute(attr_name);
    if (!va) {
      gin_helper::ErrorThrower(isolate).ThrowError(
          "Unknown vertex attribute: '" + attr_name + "'");
      return v8::Null(isolate);
    }

    std::string type_name;
    attr_dict.Get("type", &type_name);
    auto et = ParseElementType(type_name);
    if (!et) {
      gin_helper::ErrorThrower(isolate).ThrowError(
          "Unknown vertex attribute type: '" + type_name + "'");
      return v8::Null(isolate);
    }

    ParsedAttr pa{*va, *et};
    attr_dict.Get("bufferIndex", &pa.buffer_index);
    if (pa.buffer_index >= buffer_count) {
      gin_helper::ErrorThrower(isolate).ThrowRangeError(
          "attribute bufferIndex out of range");
      return v8::Null(isolate);
    }
    pa.has_offset = attr_dict.Get("offset", &pa.offset);
    pa.has_stride = attr_dict.Get("stride", &pa.stride);
    if (pa.has_offset || pa.has_stride) {
      any_explicit_layout = true;
    }
    attr_dict.Get("normalized", &pa.normalized);
    parsed_attrs.push_back(pa);
  }

  // Auto-compute interleaved offsets and stride for buffer 0 when multiple
  // attributes share buffer 0 without explicit offsets/strides (like
  // filament-geometry.ts's createCube / createSphere / createPlane).
  if (!any_explicit_layout && parsed_attrs.size() > 1 && buffer_count == 1) {
    uint32_t computed_stride = 0;
    for (auto& pa : parsed_attrs) {
      pa.offset = computed_stride;
      computed_stride += GetElementTypeSize(pa.type);
    }
    for (auto& pa : parsed_attrs) {
      pa.stride = computed_stride;
    }
  }

  filament::VertexBuffer::Builder builder;
  builder.vertexCount(vertex_count);
  builder.bufferCount(static_cast<uint8_t>(buffer_count));

  for (const auto& pa : parsed_attrs) {
    if (pa.stride > 255) {
      gin_helper::ErrorThrower(isolate).ThrowRangeError(
          "Vertex attribute stride must be <= 255 bytes");
      return v8::Null(isolate);
    }
    builder.attribute(pa.attr, static_cast<uint8_t>(pa.buffer_index), pa.type,
                      pa.offset, static_cast<uint8_t>(pa.stride));
    if (pa.normalized) {
      builder.normalized(pa.attr);
    }
  }

  auto* vb = builder.build(*engine);
  if (!vb) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Failed to create VertexBuffer");
    return v8::Null(isolate);
  }

  // Safely copy initial data into heap memory with a release callback so
  // Filament's async backend thread never reads a GC'd/detached V8 BackingStore.
  v8::Local<v8::Value> data_val;
  if (options.Get("data", &data_val) && !data_val->IsNullOrUndefined()) {
    void* copy = nullptr;
    size_t copy_size = 0;
    if (!CopyJsBufferToOwnedMemory(isolate, data_val, &copy, &copy_size)) {
      engine->destroy(vb);
      return v8::Null(isolate);
    }
    auto release_cb = [](void* buf, size_t, void*) { free(buf); };
    filament::backend::BufferDescriptor desc(copy, copy_size, release_cb,
                                             nullptr);
    vb->setBufferAt(*engine, 0, std::move(desc));
  }

  auto handle = FilamentVertexBuffer::Create(
      isolate, state_, vb, static_cast<uint8_t>(buffer_count));
  return handle.IsEmpty() ? v8::Null(isolate).As<v8::Value>() : handle.ToV8();
}

v8::Local<v8::Value> FilamentEngine::CreateIndexBuffer(
    v8::Isolate* isolate,
    gin_helper::Dictionary options) {
  filament::Engine* engine = GetEngine();
  if (!engine) {
    gin_helper::ErrorThrower(isolate).ThrowError("Engine is destroyed");
    return v8::Null(isolate);
  }

  uint32_t index_count = 0;
  options.Get("indexCount", &index_count);
  if (index_count == 0) {
    gin_helper::ErrorThrower(isolate).ThrowError("indexCount must be > 0");
    return v8::Null(isolate);
  }

  // Accept both `indexType` and legacy `type` (fixing sample-* mismatch), plus
  // auto-detect Uint32Array when neither is specified.
  std::string index_type_str;
  if (!options.Get("indexType", &index_type_str)) {
    options.Get("type", &index_type_str);
  }

  v8::Local<v8::Value> data_val;
  bool has_data =
      options.Get("data", &data_val) && !data_val->IsNullOrUndefined();
  if (index_type_str.empty()) {
    index_type_str =
        (has_data && data_val->IsUint32Array()) ? "uint32" : "uint16";
  }

  filament::IndexBuffer::IndexType index_type;
  if (index_type_str == "uint32" || index_type_str == "uint") {
    index_type = filament::IndexBuffer::IndexType::UINT;
  } else if (index_type_str == "uint16" || index_type_str == "ushort") {
    index_type = filament::IndexBuffer::IndexType::USHORT;
  } else {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Invalid indexType: must be 'uint16' or 'uint32'");
    return v8::Null(isolate);
  }

  auto* ib = filament::IndexBuffer::Builder()
                 .indexCount(index_count)
                 .bufferType(index_type)
                 .build(*engine);
  if (!ib) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Failed to create IndexBuffer");
    return v8::Null(isolate);
  }

  if (has_data) {
    void* copy = nullptr;
    size_t copy_size = 0;
    if (!CopyJsBufferToOwnedMemory(isolate, data_val, &copy, &copy_size)) {
      engine->destroy(ib);
      return v8::Null(isolate);
    }
    auto release_cb = [](void* buf, size_t, void*) { free(buf); };
    filament::backend::BufferDescriptor desc(copy, copy_size, release_cb,
                                             nullptr);
    ib->setBuffer(*engine, std::move(desc));
  }

  auto handle = FilamentIndexBuffer::Create(isolate, state_, ib);
  return handle.IsEmpty() ? v8::Null(isolate).As<v8::Value>() : handle.ToV8();
}

v8::Local<v8::Value> FilamentEngine::CreateHeadlessSwapChain(
    v8::Isolate* isolate,
    uint32_t width,
    uint32_t height) {
  filament::Engine* engine = GetEngine();
  if (!engine) {
    gin_helper::ErrorThrower(isolate).ThrowError("Engine is destroyed");
    return v8::Null(isolate);
  }
  if (width == 0 || height == 0) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Headless swap chain dimensions must be > 0");
    return v8::Null(isolate);
  }
  auto* swap_chain = engine->createSwapChain(width, height);
  if (!swap_chain) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Failed to create headless swap chain");
    return v8::Null(isolate);
  }
  auto handle = FilamentSwapChain::Create(isolate, state_, swap_chain);
  return handle.IsEmpty() ? v8::Null(isolate).As<v8::Value>() : handle.ToV8();
}

v8::Local<v8::Value> FilamentEngine::CreateRenderSurface(v8::Isolate* isolate,
                                                         uint32_t width,
                                                         uint32_t height) {
  if (!GetEngine()) {
    gin_helper::ErrorThrower(isolate).ThrowError("Engine is destroyed");
    return v8::Null(isolate);
  }
  if (width == 0 || height == 0) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Render surface dimensions must be > 0");
    return v8::Null(isolate);
  }
  auto handle = FilamentRenderSurface::Create(isolate, state_, width, height);
  return handle.IsEmpty() ? v8::Null(isolate).As<v8::Value>() : handle.ToV8();
}

uint32_t FilamentEngine::CreateEntity(v8::Isolate* isolate) {
  if (!GetEngine()) {
    gin_helper::ErrorThrower(isolate).ThrowError("Engine is destroyed");
    return 0;
  }
  auto entity = utils::EntityManager::get().create();
  state_->owned_entities.insert(entity.getId());
  return entity.getId();
}

void FilamentEngine::DestroyEntity(uint32_t entity_id) {
  filament::Engine* engine = GetEngine();
  if (!engine || entity_id == 0) {
    return;
  }
  state_->owned_entities.erase(entity_id);
  utils::Entity e = utils::Entity::import(entity_id);
  if (!e.isNull()) {
    engine->destroyCameraComponent(e);
    engine->destroy(e);
    utils::EntityManager::get().destroy(e);
  }
}

uint32_t FilamentEngine::CreateLight(v8::Isolate* isolate,
                                     gin_helper::Dictionary options) {
  filament::Engine* engine = GetEngine();
  if (!engine) {
    gin_helper::ErrorThrower(isolate).ThrowError("Engine is destroyed");
    return 0;
  }

  std::string type_str = "directional";
  options.Get("type", &type_str);

  filament::LightManager::Type type;
  if (type_str == "sun") {
    type = filament::LightManager::Type::SUN;
  } else if (type_str == "point") {
    type = filament::LightManager::Type::POINT;
  } else if (type_str == "spot") {
    type = filament::LightManager::Type::FOCUSED_SPOT;
  } else {
    type = filament::LightManager::Type::DIRECTIONAL;
  }

  filament::LightManager::Builder builder(type);

  std::vector<float> color;
  if (options.Get("color", &color) && color.size() >= 3) {
    builder.color({color[0], color[1], color[2]});
  }

  float intensity = 110000.0f;
  options.Get("intensity", &intensity);
  builder.intensity(intensity);

  std::vector<float> direction;
  if (options.Get("direction", &direction) && direction.size() >= 3) {
    builder.direction({direction[0], direction[1], direction[2]});
  }

  std::vector<float> position;
  if (options.Get("position", &position) && position.size() >= 3) {
    builder.position({position[0], position[1], position[2]});
  }

  bool cast_shadows = false;
  options.Get("castShadows", &cast_shadows);
  builder.castShadows(cast_shadows);

  float sun_radius = 1.9f;
  if (options.Get("sunAngularRadius", &sun_radius)) {
    builder.sunAngularRadius(sun_radius);
  }

  float falloff = 10.0f;
  if (options.Get("falloff", &falloff)) {
    builder.falloff(falloff);
  }

  auto& em = utils::EntityManager::get();
  auto entity = em.create();
  engine->getTransformManager().create(entity);
  builder.build(*engine, entity);
  state_->owned_entities.insert(entity.getId());

  return entity.getId();
}

v8::Local<v8::Value> FilamentEngine::CreateTexture(
    v8::Isolate* isolate,
    gin_helper::Dictionary options) {
  filament::Engine* engine = GetEngine();
  if (!engine) {
    gin_helper::ErrorThrower(isolate).ThrowError("Engine is destroyed");
    return v8::Null(isolate);
  }

  uint32_t width = 0, height = 0, levels = 1;
  std::string format_str = "RGBA8";
  std::string sampler_str = "2d";

  options.Get("width", &width);
  options.Get("height", &height);
  options.Get("levels", &levels);
  options.Get("format", &format_str);
  options.Get("sampler", &sampler_str);

  for (char& ch : format_str) {
    if (ch >= 'a' && ch <= 'z') {
      ch = static_cast<char>(ch - 'a' + 'A');
    }
  }

  if (width == 0 || height == 0) {
    gin_helper::ErrorThrower(isolate).ThrowError("width and height required");
    return v8::Null(isolate);
  }
  if (levels == 0 || levels > 255) {
    gin_helper::ErrorThrower(isolate).ThrowRangeError(
        "levels must be between 1 and 255");
    return v8::Null(isolate);
  }

  auto sampler = filament::Texture::Sampler::SAMPLER_2D;
  if (sampler_str == "cubemap") {
    sampler = filament::Texture::Sampler::SAMPLER_CUBEMAP;
  } else if (sampler_str != "2d") {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Unsupported texture sampler: " + sampler_str);
    return v8::Null(isolate);
  }

  auto internal_fmt = filament::Texture::InternalFormat::RGBA8;
  auto pixel_fmt = filament::Texture::Format::RGBA;
  auto pixel_type = filament::Texture::Type::UBYTE;
  size_t bytes_per_pixel = 4;

  if (format_str == "RGBA8") {
    internal_fmt = filament::Texture::InternalFormat::RGBA8;
    pixel_fmt = filament::Texture::Format::RGBA;
    pixel_type = filament::Texture::Type::UBYTE;
    bytes_per_pixel = 4;
  } else if (format_str == "SRGB8_A8") {
    internal_fmt = filament::Texture::InternalFormat::SRGB8_A8;
    pixel_fmt = filament::Texture::Format::RGBA;
    pixel_type = filament::Texture::Type::UBYTE;
    bytes_per_pixel = 4;
  } else if (format_str == "RGB8") {
    internal_fmt = filament::Texture::InternalFormat::RGB8;
    pixel_fmt = filament::Texture::Format::RGB;
    pixel_type = filament::Texture::Type::UBYTE;
    bytes_per_pixel = 3;
  } else if (format_str == "R11F_G11F_B10F") {
    internal_fmt = filament::Texture::InternalFormat::R11F_G11F_B10F;
    pixel_fmt = filament::Texture::Format::RGB;
    pixel_type = filament::Texture::Type::UINT_10F_11F_11F_REV;
    bytes_per_pixel = 4;
  } else if (format_str == "RGBA16F") {
    internal_fmt = filament::Texture::InternalFormat::RGBA16F;
    pixel_fmt = filament::Texture::Format::RGBA;
    pixel_type = filament::Texture::Type::HALF;
    bytes_per_pixel = 8;
  } else if (format_str == "RGBA32F") {
    internal_fmt = filament::Texture::InternalFormat::RGBA32F;
    pixel_fmt = filament::Texture::Format::RGBA;
    pixel_type = filament::Texture::Type::FLOAT;
    bytes_per_pixel = 16;
  } else {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Unsupported texture format: " + format_str);
    return v8::Null(isolate);
  }

  auto* texture = filament::Texture::Builder()
                      .width(width)
                      .height(height)
                      .levels(static_cast<uint8_t>(levels))
                      .sampler(sampler)
                      .usage(filament::Texture::Usage::DEFAULT |
                             filament::Texture::Usage::UPLOADABLE)
                      .format(internal_fmt)
                      .build(*engine);
  if (!texture) {
    gin_helper::ErrorThrower(isolate).ThrowError("Failed to create texture");
    return v8::Null(isolate);
  }

  v8::Local<v8::Value> data_val;
  if (options.Get("data", &data_val) && !data_val->IsNullOrUndefined()) {
    if (sampler == filament::Texture::Sampler::SAMPLER_CUBEMAP) {
      engine->destroy(texture);
      gin_helper::ErrorThrower(isolate).ThrowError(
          "Inline data upload is only supported for 2D textures");
      return v8::Null(isolate);
    }

    base::CheckedNumeric<size_t> min_bytes = width;
    min_bytes *= height;
    min_bytes *= bytes_per_pixel;
    size_t required_bytes = 0;
    if (!min_bytes.AssignIfValid(&required_bytes)) {
      engine->destroy(texture);
      gin_helper::ErrorThrower(isolate).ThrowRangeError(
          "Texture dimensions overflow byte size");
      return v8::Null(isolate);
    }

    void* copy = nullptr;
    size_t byte_length = 0;
    if (!CopyJsBufferToOwnedMemory(isolate, data_val, &copy, &byte_length)) {
      engine->destroy(texture);
      return v8::Null(isolate);
    }
    if (byte_length < required_bytes) {
      free(copy);
      engine->destroy(texture);
      gin_helper::ErrorThrower(isolate).ThrowRangeError(
          "Texture pixel buffer is smaller than width * height * bpp");
      return v8::Null(isolate);
    }

    auto callback = [](void* buf, size_t, void*) { free(buf); };
    filament::Texture::PixelBufferDescriptor desc(
        copy, byte_length, pixel_fmt, pixel_type, callback, nullptr);
    texture->setImage(*engine, 0, std::move(desc));
  }

  auto handle = FilamentTexture::Create(
      isolate, state_, texture, pixel_fmt, pixel_type, bytes_per_pixel,
      static_cast<uint8_t>(levels));
  return handle.IsEmpty() ? v8::Null(isolate).As<v8::Value>() : handle.ToV8();
}

void FilamentEngine::SetIndirectLight(v8::Isolate* isolate,
                                      v8::Local<v8::Value> sh_val,
                                      float intensity) {
  filament::Engine* engine = GetEngine();
  if (!engine || sh_val.IsEmpty()) {
    return;
  }

  std::array<float, 27> sh_raw{};
  if (sh_val->IsFloat32Array()) {
    auto arr = sh_val.As<v8::Float32Array>();
    if (arr->GetBuffer()->WasDetached() || arr->Length() < 27) {
      return;
    }
    UNSAFE_BUFFERS(
        memcpy(sh_raw.data(),
               static_cast<const uint8_t*>(arr->GetBuffer()->GetBackingStore()->Data()) +
                   arr->ByteOffset(),
               sizeof(sh_raw)));
  } else if (sh_val->IsArray()) {
    auto arr = sh_val.As<v8::Array>();
    if (arr->Length() < 27) {
      return;
    }
    auto ctx = isolate->GetCurrentContext();
    for (size_t i = 0; i < 27; ++i) {
      v8::Local<v8::Value> elem;
      double d = 0.0;
      if (!arr->Get(ctx, static_cast<uint32_t>(i)).ToLocal(&elem) ||
          !elem->NumberValue(ctx).To(&d)) {
        return;
      }
      sh_raw[i] = static_cast<float>(d);
    }
  } else {
    return;
  }

  std::array<filament::math::float3, 9> sh{};
  for (size_t i = 0; i < 9; ++i) {
    sh[i] = {sh_raw[i * 3], sh_raw[i * 3 + 1], sh_raw[i * 3 + 2]};
  }

  auto* new_ibl = filament::IndirectLight::Builder()
                      .irradiance(3, sh.data())
                      .intensity(intensity)
                      .build(*engine);
  if (!new_ibl) {
    LOG(ERROR) << "Failed to create IndirectLight";
    return;
  }
  filament::IndirectLight* prev_ibl = state_->indirect_light;
  state_->indirect_lights.insert(new_ibl);
  state_->indirect_light = new_ibl;
  if (prev_ibl && prev_ibl != new_ibl) {
    for (auto* s : state_->scenes) {
      if (s && s->getIndirectLight() == prev_ibl) {
        s->setIndirectLight(new_ibl);
      }
    }
    if (state_->indirect_lights.erase(prev_ibl) > 0) {
      engine->destroy(prev_ibl);
    }
  }
}

void FilamentEngine::SetSkybox(float r, float g, float b, float a) {
  filament::Engine* engine = GetEngine();
  if (!engine) {
    return;
  }
  auto* new_skybox =
      filament::Skybox::Builder().color({r, g, b, a}).build(*engine);
  if (!new_skybox) {
    LOG(ERROR) << "Failed to create Skybox";
    return;
  }
  filament::Skybox* prev_skybox = state_->skybox;
  state_->skyboxes.insert(new_skybox);
  state_->skybox = new_skybox;
  if (prev_skybox && prev_skybox != new_skybox) {
    for (auto* s : state_->scenes) {
      if (s && s->getSkybox() == prev_skybox) {
        s->setSkybox(new_skybox);
      }
    }
    if (state_->skyboxes.erase(prev_skybox) > 0) {
      engine->destroy(prev_skybox);
    }
  }
}

void FilamentEngine::Flush() {
  if (filament::Engine* engine = GetEngine()) {
    engine->flush();
  }
}

void FilamentEngine::FlushAndWait() {
  if (filament::Engine* engine = GetEngine()) {
    engine->flushAndWait();
  }
}

void FilamentEngine::PumpMessageQueues() {
  if (filament::Engine* engine = GetEngine()) {
    engine->pumpMessageQueues();
  }
}

v8::Local<v8::Value> FilamentEngine::GetDefaultMaterial(v8::Isolate* isolate) {
  filament::Engine* engine = GetEngine();
  if (!engine) {
    gin_helper::ErrorThrower(isolate).ThrowError("Engine is destroyed");
    return v8::Null(isolate);
  }
  auto* material =
      const_cast<filament::Material*>(engine->getDefaultMaterial());
  auto handle = FilamentMaterial::Create(isolate, state_, material,
                                         /*is_default_singleton=*/true);
  return handle.IsEmpty() ? v8::Null(isolate).As<v8::Value>() : handle.ToV8();
}

uint32_t FilamentEngine::BuildRenderable(v8::Isolate* isolate,
                                         gin_helper::Dictionary options) {
  filament::Engine* engine = GetEngine();
  if (!engine) {
    gin_helper::ErrorThrower(isolate).ThrowError("Engine is destroyed");
    return 0;
  }

  FilamentVertexBuffer* vb_wrapper = nullptr;
  FilamentIndexBuffer* ib_wrapper = nullptr;
  uint32_t index_count = 0;

  options.Get("vertexBuffer", &vb_wrapper);
  options.Get("indexBuffer", &ib_wrapper);
  options.Get("indexCount", &index_count);

  if (!vb_wrapper || !vb_wrapper->GetBuffer() || !ib_wrapper ||
      !ib_wrapper->GetBuffer() || index_count == 0) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "buildRenderable requires valid vertexBuffer, indexBuffer, and "
        "indexCount > 0");
    return 0;
  }

  // Accept either a FilamentMaterialInstance or a FilamentMaterial (falling
  // back to its default instance) so samples passing getDefaultMaterial() work.
  const filament::MaterialInstance* mat_instance = nullptr;
  v8::Local<v8::Value> mi_val;
  if (options.Get("materialInstance", &mi_val) &&
      !mi_val->IsNullOrUndefined()) {
    if (auto* mi_wrapper = UnwrapFilamentObject<FilamentMaterialInstance>(
            isolate, mi_val, FilamentMaterialInstance::kTag)) {
      mat_instance = mi_wrapper->GetInstance();
    } else if (auto* mat_wrapper = UnwrapFilamentObject<FilamentMaterial>(
                   isolate, mi_val, FilamentMaterial::kTag)) {
      if (mat_wrapper->GetMaterial()) {
        mat_instance = mat_wrapper->GetMaterial()->getDefaultInstance();
      }
    } else {
      gin_helper::ErrorThrower(isolate).ThrowTypeError(
          "materialInstance must be a FilamentMaterialInstance or "
          "FilamentMaterial");
      return 0;
    }
  } else {
    mat_instance = engine->getDefaultMaterial()->getDefaultInstance();
  }

  bool culling = false;
  bool cast_shadows = false;
  bool receive_shadows = false;
  options.Get("culling", &culling);
  options.Get("castShadows", &cast_shadows);
  options.Get("receiveShadows", &receive_shadows);

  filament::RenderableManager::Builder builder(1);
  builder.geometry(0, filament::RenderableManager::PrimitiveType::TRIANGLES,
                   vb_wrapper->GetBuffer(), ib_wrapper->GetBuffer(), 0,
                   index_count);

  std::vector<float> bbox;
  if (options.Get("boundingBox", &bbox) && bbox.size() >= 6) {
    builder.boundingBox(
        {{bbox[0], bbox[1], bbox[2]}, {bbox[3], bbox[4], bbox[5]}});
  } else {
    builder.boundingBox({{0.0f, 0.0f, 0.0f}, {10.0f, 10.0f, 10.0f}});
  }

  builder.culling(culling);
  builder.castShadows(cast_shadows);
  builder.receiveShadows(receive_shadows);

  if (mat_instance) {
    builder.material(0, mat_instance);
  }

  uint32_t existing_entity_id = 0;
  utils::Entity entity;
  if (options.Get("entity", &existing_entity_id) && existing_entity_id != 0) {
    entity = utils::Entity::import(existing_entity_id);
  } else {
    entity = utils::EntityManager::get().create();
    state_->owned_entities.insert(entity.getId());
  }

  // Ensure every renderable has a TransformManager component so
  // getTransformManager().setPosition/setRotation/setTransform works!
  auto& tm = engine->getTransformManager();
  if (!tm.hasComponent(entity)) {
    tm.create(entity);
  }

  builder.build(*engine, entity);
  return entity.getId();
}

void FilamentEngine::Destroy() {
  if (!state_ || !state_->engine) {
    return;
  }

  filament::Engine* engine = state_->engine;

  // Move out all tracked resource sets and clear shared state pointers FIRST
  // so surviving child JS wrappers immediately observe engine == nullptr.
  auto owned_entities = std::move(state_->owned_entities);
  auto views = std::move(state_->views);
  auto scenes = std::move(state_->scenes);
  auto renderers = std::move(state_->renderers);
  auto render_targets = std::move(state_->render_targets);
  auto swap_chains = std::move(state_->swap_chains);
  auto material_instances = std::move(state_->material_instances);
  auto materials = std::move(state_->materials);
  auto vertex_buffers = std::move(state_->vertex_buffers);
  auto index_buffers = std::move(state_->index_buffers);
  auto indirect_lights = std::move(state_->indirect_lights);
  auto skyboxes = std::move(state_->skyboxes);
  auto textures = std::move(state_->textures);
  auto child_windows = std::move(state_->child_windows);

  state_->engine = nullptr;
  state_->indirect_light = nullptr;
  state_->skybox = nullptr;
  initialized_ = false;

  // Destroy all remaining resources in strict reverse-dependency order before
  // Engine::destroy(), preventing FMaterial::terminate() panics when instances
  // outlive materials or RenderTargets outlive attached Textures.
  for (auto* v : views) {
    if (v) {
      v->setRenderTarget(nullptr);
      v->setScene(nullptr);
      v->setCamera(nullptr);
    }
  }
  for (auto* s : scenes) {
    if (s) {
      s->setSkybox(nullptr);
      s->setIndirectLight(nullptr);
    }
  }

  auto& em = utils::EntityManager::get();
  for (uint32_t entity_id : owned_entities) {
    utils::Entity entity = utils::Entity::import(entity_id);
    if (!entity.isNull()) {
      engine->destroyCameraComponent(entity);
      engine->destroy(entity);
      em.destroy(entity);
    }
  }

  for (auto* v : views) {
    if (v) engine->destroy(v);
  }
  for (auto* s : scenes) {
    if (s) engine->destroy(s);
  }
  for (auto* r : renderers) {
    if (r) engine->destroy(r);
  }
  for (auto* rt : render_targets) {
    if (rt) engine->destroy(rt);
  }
  for (auto* mi : material_instances) {
    if (mi) engine->destroy(mi);
  }
  for (auto* m : materials) {
    if (m) engine->destroy(m);
  }
  for (auto* vb : vertex_buffers) {
    if (vb) engine->destroy(vb);
  }
  for (auto* ib : index_buffers) {
    if (ib) engine->destroy(ib);
  }
  for (auto* ibl : indirect_lights) {
    if (ibl) engine->destroy(ibl);
  }
  for (auto* sb : skyboxes) {
    if (sb) engine->destroy(sb);
  }
  for (auto* tex : textures) {
    if (tex) engine->destroy(tex);
  }
  for (auto* sc : swap_chains) {
    if (sc) engine->destroy(sc);
  }

  LOG(INFO) << "Destroying Filament engine";
  filament::Engine::destroy(&engine);

#if BUILDFLAG(IS_LINUX)
  for (uint32_t child_xid : child_windows) {
    DestroyFilamentChildWindow(child_xid);
  }
#endif
}

const char* FilamentEngine::GetTypeName() {
  return "FilamentEngine";
}

v8::Local<v8::Value> FilamentEngine::GetTransformManager(v8::Isolate* isolate) {
  filament::Engine* engine = GetEngine();
  if (!engine) {
    gin_helper::ErrorThrower(isolate).ThrowError("Engine is destroyed");
    return v8::Null(isolate);
  }
  filament::TransformManager* tm = &engine->getTransformManager();
  auto handle = FilamentTransformManager::Create(isolate, state_, tm);
  return handle.IsEmpty() ? v8::Null(isolate).As<v8::Value>() : handle.ToV8();
}

}  // namespace electron::api

namespace {

void Initialize(v8::Local<v8::Object> exports,
                v8::Local<v8::Value> unused,
                v8::Local<v8::Context> context,
                void* priv) {
  v8::Isolate* isolate = v8::Isolate::GetCurrent();
  if (!gin::PerIsolateData::From(isolate)) {
    return;
  }

  electron::api::FilamentEngine::SetConstructor(
      isolate, base::BindRepeating(&electron::api::FilamentEngine::New));

  v8::Local<v8::FunctionTemplate> templ =
      electron::api::FilamentEngine::GetConstructor(isolate);
  v8::Local<v8::Function> func;
  if (!templ->GetFunction(context).ToLocal(&func)) {
    return;
  }

  gin_helper::Dictionary dict(isolate, exports);
  dict.Set("FilamentEngine", func);
}

}  // namespace

NODE_LINKED_BINDING_CONTEXT_AWARE(electron_browser_filament, Initialize)
