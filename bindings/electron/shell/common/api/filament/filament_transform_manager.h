// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#ifndef ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_TRANSFORM_MANAGER_H_
#define ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_TRANSFORM_MANAGER_H_

#include <memory>
#include <unordered_map>

#include "shell/common/gin_helper/handle.h"
#include "shell/common/api/filament/filament_wrapper_utils.h"
#include "shell/common/gin_helper/wrappable.h"

namespace filament {
class TransformManager;
}  // namespace filament

namespace electron::api {

class FilamentTransformManager
    : public gin_helper::Wrappable<FilamentTransformManager> {
 public:
  static constexpr FilamentWrapperTag kTag =
      FilamentWrapperTag::kTransformManager;

  static gin_helper::Handle<FilamentTransformManager> Create(
      v8::Isolate* isolate,
      std::shared_ptr<FilamentEngineState> state,
      filament::TransformManager* transform_manager);
  static void BuildPrototype(v8::Isolate* isolate,
                             v8::Local<v8::FunctionTemplate> prototype);
  const char* GetTypeName();

  void CreateComponent(uint32_t entity);
  void SetPosition(uint32_t entity, float x, float y, float z);
  void SetRotation(uint32_t entity, float x, float y, float z);
  void SetScale(uint32_t entity, float x, float y, float z);
  void SetTransform(v8::Isolate* isolate,
                    uint32_t entity,
                    v8::Local<v8::Value> matrix);
  void OpenLocalTransformTransaction();
  void CommitLocalTransformTransaction();

  filament::TransformManager* GetTransformManager() const;

 protected:
  FilamentTransformManager(std::shared_ptr<FilamentEngineState> state,
                           filament::TransformManager* transform_manager);
  ~FilamentTransformManager() override;

 private:
  struct TRSState {
    float pos[3] = {0.0f, 0.0f, 0.0f};
    float rot[3] = {0.0f, 0.0f, 0.0f};
    float scale[3] = {1.0f, 1.0f, 1.0f};
  };

  void ApplyTRS(uint32_t entity, const TRSState& trs);

  std::shared_ptr<FilamentEngineState> state_;
  filament::TransformManager* transform_manager_;
  std::unordered_map<uint32_t, TRSState> trs_cache_;
};

}  // namespace electron::api

namespace gin {
template <>
struct Converter<electron::api::FilamentTransformManager*> {
  static v8::Local<v8::Value> ToV8(
      v8::Isolate* isolate,
      electron::api::FilamentTransformManager* val) {
    return val ? val->GetWrapper() : v8::Null(isolate).As<v8::Value>();
  }
  static bool FromV8(v8::Isolate* isolate,
                     v8::Local<v8::Value> val,
                     electron::api::FilamentTransformManager** out) {
    *out = electron::api::UnwrapFilamentObject<
        electron::api::FilamentTransformManager>(
        isolate, val, electron::api::FilamentTransformManager::kTag);
    return *out != nullptr;
  }
};
}  // namespace gin

#endif  // ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_TRANSFORM_MANAGER_H_
