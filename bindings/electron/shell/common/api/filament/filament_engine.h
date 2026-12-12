// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#ifndef ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_ENGINE_H_
#define ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_ENGINE_H_

#include <functional>
#include <memory>
#include <string>
#include <vector>

#include <backend/DriverEnums.h>
#include <utils/Entity.h>

#include "gin/arguments.h"
#include "shell/common/gin_helper/handle.h"
#include "shell/common/api/filament/filament_wrapper_utils.h"
#include "shell/common/gin_helper/cleaned_up_at_exit.h"
#include "shell/common/gin_helper/dictionary.h"
#include "shell/common/gin_helper/error_thrower.h"
#include "shell/common/gin_helper/handle.h"
#include "shell/common/gin_helper/wrappable.h"
#include "v8/include/v8.h"

namespace filament {
class Engine;
class IndirectLight;
class Skybox;
}  // namespace filament

namespace electron::api {

struct FilamentEngineOptions {
  std::string backend = "default";
  int feature_level = 1;
  bool enable_validation = false;
};

class FilamentEngine : public gin_helper::Wrappable<FilamentEngine>,
                       public gin_helper::CleanedUpAtExit {
 public:
  static constexpr FilamentWrapperTag kTag = FilamentWrapperTag::kEngine;

  static gin_helper::WrappableBase* New(gin::Arguments* args);

  FilamentEngine(const FilamentEngine&) = delete;
  FilamentEngine& operator=(const FilamentEngine&) = delete;
  static void BuildPrototype(v8::Isolate* isolate,
                             v8::Local<v8::FunctionTemplate> prototype);
  const char* GetTypeName();

  // gin_helper::CleanedUpAtExit
  void WillBeDestroyed() override;

  // JavaScript API methods
  v8::Local<v8::Value> CreateRenderer(v8::Isolate* isolate);
  v8::Local<v8::Value> CreateScene(v8::Isolate* isolate);
  v8::Local<v8::Value> CreateView(v8::Isolate* isolate);
  v8::Local<v8::Value> CreateCamera(v8::Isolate* isolate);
  v8::Local<v8::Value> CreateSwapChain(v8::Isolate* isolate,
                                       v8::Local<v8::Value> window_handle);
  v8::Local<v8::Value> CreateChildWindowSwapChain(
      v8::Isolate* isolate,
      v8::Local<v8::Value> window_handle,
      gin_helper::Dictionary bounds);
  v8::Local<v8::Value> CreateMaterial(v8::Isolate* isolate,
                                      v8::Local<v8::Value> package_data);
  v8::Local<v8::Value> CreateVertexBuffer(v8::Isolate* isolate,
                                          gin_helper::Dictionary options);
  v8::Local<v8::Value> CreateIndexBuffer(v8::Isolate* isolate,
                                         gin_helper::Dictionary options);
  v8::Local<v8::Value> GetDefaultMaterial(v8::Isolate* isolate);
  v8::Local<v8::Value> GetTransformManager(v8::Isolate* isolate);

  uint32_t CreateEntity(v8::Isolate* isolate);
  void DestroyEntity(uint32_t entity_id);

  uint32_t BuildRenderable(v8::Isolate* isolate,
                           gin_helper::Dictionary options);
  v8::Local<v8::Value> CreateHeadlessSwapChain(v8::Isolate* isolate,
                                               uint32_t width,
                                               uint32_t height);
  v8::Local<v8::Value> CreateRenderSurface(v8::Isolate* isolate,
                                           uint32_t width,
                                           uint32_t height);
  uint32_t CreateLight(v8::Isolate* isolate, gin_helper::Dictionary options);
  v8::Local<v8::Value> CreateTexture(v8::Isolate* isolate,
                                     gin_helper::Dictionary options);

  void SetIndirectLight(v8::Isolate* isolate,
                        v8::Local<v8::Value> sh_data,
                        float intensity);
  void SetSkybox(float r, float g, float b, float a);
  void Flush();
  void FlushAndWait();
  void PumpMessageQueues();

  void Destroy();
  bool IsDestroyed() const { return !state_ || state_->engine == nullptr; }

  filament::Engine* GetEngine() const {
    return state_ ? state_->engine : nullptr;
  }
  filament::IndirectLight* GetIndirectLight() const {
    return state_ ? state_->indirect_light : nullptr;
  }
  filament::Skybox* GetSkybox() const {
    return state_ ? state_->skybox : nullptr;
  }
  std::shared_ptr<FilamentEngineState> GetState() const { return state_; }

 protected:
  FilamentEngine();
  ~FilamentEngine() override;

 private:
  bool Initialize(const FilamentEngineOptions& options);
  static bool ParseBackend(const std::string& backend_name,
                           filament::backend::Backend* out);

  std::shared_ptr<FilamentEngineState> state_;
  bool initialized_ = false;
};

}  // namespace electron::api

#endif  // ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_ENGINE_H_
