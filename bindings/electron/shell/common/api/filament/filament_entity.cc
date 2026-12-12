// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#include "shell/common/api/filament/filament_entity.h"

#include <utils/Entity.h>
#include <utils/EntityManager.h>

#include "shell/common/gin_helper/object_template_builder.h"

namespace electron::api {

// static
void FilamentEntity::BuildPrototype(
    v8::Isolate* isolate,
    v8::Local<v8::FunctionTemplate> prototype) {
  prototype->SetClassName(gin::StringToV8(isolate, "FilamentEntity"));
  gin_helper::ObjectTemplateBuilder(isolate, prototype->PrototypeTemplate())
      .SetMethod("setUserData", &FilamentEntity::SetUserData)
      .SetProperty("id", &FilamentEntity::GetId);
}

FilamentEntity::FilamentEntity(std::shared_ptr<FilamentEngineState> state)
    : state_(std::move(state)),
      entity_(utils::EntityManager::get().create()) {}

FilamentEntity::~FilamentEntity() = default;

gin_helper::Handle<FilamentEntity> FilamentEntity::Create(
    v8::Isolate* isolate,
    std::shared_ptr<FilamentEngineState> state) {
  v8::Local<v8::Object> wrapper;
  if (!GetConstructor(isolate)
           ->InstanceTemplate()
           ->NewInstance(isolate->GetCurrentContext())
           .ToLocal(&wrapper)) {
    return gin_helper::Handle<FilamentEntity>();
  }
  auto* obj = new FilamentEntity(std::move(state));
  obj->InitWith(isolate, wrapper);
  TagFilamentWrapper(isolate, wrapper, kTag);
  return gin_helper::Handle<FilamentEntity>(wrapper, obj);
}

const char* FilamentEntity::GetTypeName() {
  return "FilamentEntity";
}

void FilamentEntity::SetUserData(const std::string& user_data) {
  if (!entity_.isNull()) {
    user_data_ = user_data;
  }
}

}  // namespace electron::api
