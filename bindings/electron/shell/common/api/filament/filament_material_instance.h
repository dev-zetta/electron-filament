// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#ifndef ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_MATERIAL_INSTANCE_H_
#define ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_MATERIAL_INSTANCE_H_

#include <memory>
#include <string>

#include "shell/common/gin_helper/handle.h"
#include "shell/common/api/filament/filament_wrapper_utils.h"
#include "shell/common/gin_helper/wrappable.h"

namespace filament {
class MaterialInstance;
}

namespace electron::api {

class FilamentTexture;

class FilamentMaterialInstance
    : public gin_helper::Wrappable<FilamentMaterialInstance> {
 public:
  static constexpr FilamentWrapperTag kTag =
      FilamentWrapperTag::kMaterialInstance;

  static gin_helper::Handle<FilamentMaterialInstance> Create(
      v8::Isolate* isolate,
      std::shared_ptr<FilamentEngineState> state,
      filament::MaterialInstance* instance,
      bool is_default_instance = false);
  static void BuildPrototype(v8::Isolate* isolate,
                             v8::Local<v8::FunctionTemplate> prototype);
  const char* GetTypeName();

  void SetFloatParameter(const std::string& name, float value);
  void SetFloat3Parameter(v8::Isolate* isolate,
                          const std::string& name,
                          v8::Local<v8::Value> value);
  void SetFloat4Parameter(v8::Isolate* isolate,
                          const std::string& name,
                          v8::Local<v8::Value> value);
  void SetIntParameter(const std::string& name, int32_t value);
  void SetColor(v8::Isolate* isolate,
                const std::string& name,
                v8::Local<v8::Value> rgba);
  void SetTextureParameter(v8::Isolate* isolate,
                           const std::string& name,
                           v8::Local<v8::Value> texture_val);
  void Destroy();

  filament::MaterialInstance* GetInstance() const;

 protected:
  FilamentMaterialInstance(std::shared_ptr<FilamentEngineState> state,
                           filament::MaterialInstance* instance,
                           bool is_default_instance);
  ~FilamentMaterialInstance() override;

 private:
  std::shared_ptr<FilamentEngineState> state_;
  filament::MaterialInstance* instance_;
  const filament::Material* parent_material_ = nullptr;
  bool is_default_instance_ = false;
};

}  // namespace electron::api

namespace gin {
template <>
struct Converter<electron::api::FilamentMaterialInstance*> {
  static v8::Local<v8::Value> ToV8(
      v8::Isolate* isolate,
      electron::api::FilamentMaterialInstance* val) {
    return val ? val->GetWrapper() : v8::Null(isolate).As<v8::Value>();
  }
  static bool FromV8(v8::Isolate* isolate,
                     v8::Local<v8::Value> val,
                     electron::api::FilamentMaterialInstance** out) {
    *out = electron::api::UnwrapFilamentObject<
        electron::api::FilamentMaterialInstance>(
        isolate, val, electron::api::FilamentMaterialInstance::kTag);
    return *out != nullptr;
  }
};
}  // namespace gin

#endif  // ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_MATERIAL_INSTANCE_H_
