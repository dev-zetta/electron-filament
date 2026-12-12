// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#ifndef ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_SCENE_H_
#define ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_SCENE_H_

#include <memory>

#include "shell/common/gin_helper/handle.h"
#include "shell/common/api/filament/filament_wrapper_utils.h"
#include "shell/common/gin_helper/wrappable.h"

namespace filament {
class Scene;
}

namespace electron::api {

class FilamentScene : public gin_helper::Wrappable<FilamentScene> {
 public:
  static constexpr FilamentWrapperTag kTag = FilamentWrapperTag::kScene;

  static gin_helper::Handle<FilamentScene> Create(
      v8::Isolate* isolate,
      std::shared_ptr<FilamentEngineState> state,
      filament::Scene* scene);
  static void BuildPrototype(v8::Isolate* isolate,
                             v8::Local<v8::FunctionTemplate> prototype);
  const char* GetTypeName();

  void AddEntity(uint32_t entity);
  void RemoveEntity(uint32_t entity);
  void SetSkybox();
  void SetIndirectLight();
  void Destroy();

  filament::Scene* GetScene() const {
    return (state_ && state_->engine) ? scene_ : nullptr;
  }

 protected:
  FilamentScene(std::shared_ptr<FilamentEngineState> state,
                filament::Scene* scene);
  ~FilamentScene() override;

 private:
  std::shared_ptr<FilamentEngineState> state_;
  filament::Scene* scene_;
};

}  // namespace electron::api

namespace gin {
template <>
struct Converter<electron::api::FilamentScene*> {
  static v8::Local<v8::Value> ToV8(v8::Isolate* isolate,
                                   electron::api::FilamentScene* val) {
    return val ? val->GetWrapper() : v8::Null(isolate).As<v8::Value>();
  }
  static bool FromV8(v8::Isolate* isolate,
                     v8::Local<v8::Value> val,
                     electron::api::FilamentScene** out) {
    *out = electron::api::UnwrapFilamentObject<electron::api::FilamentScene>(
        isolate, val, electron::api::FilamentScene::kTag);
    return *out != nullptr;
  }
};
}  // namespace gin

#endif  // ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_SCENE_H_
