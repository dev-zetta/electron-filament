// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#include "shell/common/api/filament/filament_material.h"

#include <filament/Engine.h>
#include <filament/Material.h>
#include <filament/MaterialInstance.h>

#include "shell/common/api/filament/filament_material_instance.h"
#include "shell/common/gin_helper/object_template_builder.h"

namespace electron::api {

void FilamentMaterial::BuildPrototype(
    v8::Isolate* isolate,
    v8::Local<v8::FunctionTemplate> prototype) {
  prototype->SetClassName(gin::StringToV8(isolate, "FilamentMaterial"));
  gin_helper::ObjectTemplateBuilder(isolate, prototype->PrototypeTemplate())
      .SetMethod("createInstance", &FilamentMaterial::CreateInstance)
      .SetMethod("getDefaultInstance", &FilamentMaterial::GetDefaultInstance)
      .SetMethod("getName", &FilamentMaterial::GetName)
      .SetMethod("destroy", &FilamentMaterial::Destroy);
}

FilamentMaterial::FilamentMaterial(std::shared_ptr<FilamentEngineState> state,
                                   filament::Material* material,
                                   bool is_default_singleton)
    : state_(std::move(state)),
      material_(material),
      is_default_singleton_(is_default_singleton) {
  if (!is_default_singleton_ && state_ && material_) {
    state_->materials.insert(material_);
  }
}

FilamentMaterial::~FilamentMaterial() {
  material_ = nullptr;
}

gin_helper::Handle<FilamentMaterial> FilamentMaterial::Create(
    v8::Isolate* isolate,
    std::shared_ptr<FilamentEngineState> state,
    filament::Material* material,
    bool is_default_singleton) {
  v8::Local<v8::Object> wrapper;
  if (!GetConstructor(isolate)
           ->InstanceTemplate()
           ->NewInstance(isolate->GetCurrentContext())
           .ToLocal(&wrapper)) {
    return gin_helper::Handle<FilamentMaterial>();
  }
  auto* obj =
      new FilamentMaterial(std::move(state), material, is_default_singleton);
  obj->InitWith(isolate, wrapper);
  TagFilamentWrapper(isolate, wrapper, kTag);
  return gin_helper::Handle<FilamentMaterial>(wrapper, obj);
}

v8::Local<v8::Value> FilamentMaterial::CreateInstance(v8::Isolate* isolate) {
  filament::Material* mat = GetMaterial();
  if (!mat) {
    return v8::Null(isolate);
  }
  auto* instance = mat->createInstance();
  if (!instance) {
    return v8::Null(isolate);
  }
  return FilamentMaterialInstance::Create(isolate, state_, instance,
                                          /*is_default_instance=*/false)
      .ToV8();
}

v8::Local<v8::Value> FilamentMaterial::GetDefaultInstance(
    v8::Isolate* isolate) {
  filament::Material* mat = GetMaterial();
  if (!mat) {
    return v8::Null(isolate);
  }
  auto* instance = mat->getDefaultInstance();
  if (!instance) {
    return v8::Null(isolate);
  }
  return FilamentMaterialInstance::Create(isolate, state_, instance,
                                          /*is_default_instance=*/true)
      .ToV8();
}

std::string FilamentMaterial::GetName() const {
  filament::Material* mat = GetMaterial();
  if (!mat || !mat->getName()) {
    return "";
  }
  return mat->getName();
}

void FilamentMaterial::Destroy() {
  if (!is_default_singleton_ && material_ && state_ && state_->engine) {
    // Filament panics in FMaterial::terminate() if child MaterialInstances
    // are still alive when the parent Material is destroyed. Destroy any
    // surviving instances belonging to this Material first.
    for (auto it = state_->material_instances.begin();
         it != state_->material_instances.end();) {
      filament::MaterialInstance* inst = *it;
      if (inst && inst->getMaterial() == material_) {
        it = state_->material_instances.erase(it);
        state_->engine->destroy(inst);
      } else {
        ++it;
      }
    }
    state_->materials.erase(material_);
    state_->engine->destroy(material_);
  }
  material_ = nullptr;
}

const char* FilamentMaterial::GetTypeName() {
  return "FilamentMaterial";
}

}  // namespace electron::api
