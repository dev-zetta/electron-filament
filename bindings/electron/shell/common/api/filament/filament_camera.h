// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#ifndef ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_CAMERA_H_
#define ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_CAMERA_H_

#include <memory>

#include "shell/common/gin_helper/handle.h"
#include "shell/common/api/filament/filament_wrapper_utils.h"
#include "shell/common/gin_helper/wrappable.h"
#include "utils/Entity.h"

namespace filament {
class Camera;
}

namespace electron::api {

class FilamentCamera : public gin_helper::Wrappable<FilamentCamera> {
 public:
  static constexpr FilamentWrapperTag kTag = FilamentWrapperTag::kCamera;

  static gin_helper::Handle<FilamentCamera> Create(
      v8::Isolate* isolate,
      std::shared_ptr<FilamentEngineState> state,
      filament::Camera* camera,
      utils::Entity entity);
  static void BuildPrototype(v8::Isolate* isolate,
                             v8::Local<v8::FunctionTemplate> prototype);
  const char* GetTypeName();

  void SetProjection(double fov, double aspect, double near, double far);
  void SetProjectionOrtho(double left,
                          double right,
                          double bottom,
                          double top,
                          double near,
                          double far);
  void LookAt(v8::Isolate* isolate,
              v8::Local<v8::Value> eye,
              v8::Local<v8::Value> center,
              v8::Local<v8::Value> up);
  void SetExposure(double aperture, double shutterSpeed, double sensitivity);
  void Destroy();

  filament::Camera* GetCamera() const {
    return (state_ && state_->engine) ? camera_ : nullptr;
  }
  utils::Entity GetEntity() const { return entity_; }

 protected:
  FilamentCamera(std::shared_ptr<FilamentEngineState> state,
                 filament::Camera* camera,
                 utils::Entity entity);
  ~FilamentCamera() override;

 private:
  std::shared_ptr<FilamentEngineState> state_;
  filament::Camera* camera_;
  utils::Entity entity_;
};

}  // namespace electron::api

namespace gin {
template <>
struct Converter<electron::api::FilamentCamera*> {
  static v8::Local<v8::Value> ToV8(v8::Isolate* isolate,
                                   electron::api::FilamentCamera* val) {
    return val ? val->GetWrapper() : v8::Null(isolate).As<v8::Value>();
  }
  static bool FromV8(v8::Isolate* isolate,
                     v8::Local<v8::Value> val,
                     electron::api::FilamentCamera** out) {
    *out = electron::api::UnwrapFilamentObject<electron::api::FilamentCamera>(
        isolate, val, electron::api::FilamentCamera::kTag);
    return *out != nullptr;
  }
};
}  // namespace gin

#endif  // ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_CAMERA_H_
