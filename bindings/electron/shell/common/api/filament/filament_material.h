// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#ifndef ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_MATERIAL_H_
#define ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_MATERIAL_H_

#include <memory>

#include "shell/common/gin_helper/handle.h"
#include "shell/common/api/filament/filament_wrapper_utils.h"
#include "shell/common/gin_helper/wrappable.h"

namespace filament {
class Material;
class MaterialInstance;
}  // namespace filament

namespace electron::api {

class FilamentMaterial : public gin_helper::Wrappable<FilamentMaterial> {
 public:
  static constexpr FilamentWrapperTag kTag = FilamentWrapperTag::kMaterial;

  static gin_helper::Handle<FilamentMaterial> Create(
      v8::Isolate* isolate,
      std::shared_ptr<FilamentEngineState> state,
      filament::Material* material,
      bool is_default_singleton = false);
  static void BuildPrototype(v8::Isolate* isolate,
                             v8::Local<v8::FunctionTemplate> prototype);
  const char* GetTypeName();

  v8::Local<v8::Value> CreateInstance(v8::Isolate* isolate);
  v8::Local<v8::Value> GetDefaultInstance(v8::Isolate* isolate);
  std::string GetName() const;
  void Destroy();

  filament::Material* GetMaterial() const {
    return (state_ && state_->engine) ? material_ : nullptr;
  }

 protected:
  FilamentMaterial(std::shared_ptr<FilamentEngineState> state,
                   filament::Material* material,
                   bool is_default_singleton);
  ~FilamentMaterial() override;

 private:
  std::shared_ptr<FilamentEngineState> state_;
  filament::Material* material_;
  bool is_default_singleton_ = false;
};

}  // namespace electron::api

namespace gin {
template <>
struct Converter<electron::api::FilamentMaterial*> {
  static v8::Local<v8::Value> ToV8(v8::Isolate* isolate,
                                   electron::api::FilamentMaterial* val) {
    return val ? val->GetWrapper() : v8::Null(isolate).As<v8::Value>();
  }
  static bool FromV8(v8::Isolate* isolate,
                     v8::Local<v8::Value> val,
                     electron::api::FilamentMaterial** out) {
    *out =
        electron::api::UnwrapFilamentObject<electron::api::FilamentMaterial>(
            isolate, val, electron::api::FilamentMaterial::kTag);
    return *out != nullptr;
  }
};
}  // namespace gin

#endif  // ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_MATERIAL_H_
