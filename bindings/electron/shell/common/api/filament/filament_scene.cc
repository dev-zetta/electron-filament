// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#include "shell/common/api/filament/filament_scene.h"

#include <filament/Engine.h>
#include <filament/IndirectLight.h>
#include <filament/Scene.h>
#include <filament/Skybox.h>
#include <utils/Entity.h>

#include "shell/common/gin_helper/object_template_builder.h"

namespace electron::api {

// static
void FilamentScene::BuildPrototype(
    v8::Isolate* isolate,
    v8::Local<v8::FunctionTemplate> prototype) {
  prototype->SetClassName(gin::StringToV8(isolate, "FilamentScene"));
  gin_helper::ObjectTemplateBuilder(isolate, prototype->PrototypeTemplate())
      .SetMethod("addEntity", &FilamentScene::AddEntity)
      .SetMethod("removeEntity", &FilamentScene::RemoveEntity)
      .SetMethod("setSkybox", &FilamentScene::SetSkybox)
      .SetMethod("setIndirectLight", &FilamentScene::SetIndirectLight)
      .SetMethod("destroy", &FilamentScene::Destroy);
}

FilamentScene::FilamentScene(std::shared_ptr<FilamentEngineState> state,
                             filament::Scene* scene)
    : state_(std::move(state)), scene_(scene) {
  if (state_ && scene_) {
    state_->scenes.insert(scene_);
  }
}

FilamentScene::~FilamentScene() {
  scene_ = nullptr;
}

gin_helper::Handle<FilamentScene> FilamentScene::Create(
    v8::Isolate* isolate,
    std::shared_ptr<FilamentEngineState> state,
    filament::Scene* scene) {
  v8::Local<v8::Object> wrapper;
  if (!GetConstructor(isolate)
           ->InstanceTemplate()
           ->NewInstance(isolate->GetCurrentContext())
           .ToLocal(&wrapper)) {
    return gin_helper::Handle<FilamentScene>();
  }
  auto* obj = new FilamentScene(std::move(state), scene);
  obj->InitWith(isolate, wrapper);
  TagFilamentWrapper(isolate, wrapper, kTag);
  return gin_helper::Handle<FilamentScene>(wrapper, obj);
}

void FilamentScene::AddEntity(uint32_t entity) {
  filament::Scene* scene = GetScene();
  if (!scene || entity == 0) {
    return;
  }
  utils::Entity e = utils::Entity::import(entity);
  if (!e.isNull()) {
    scene->addEntity(e);
  }
}

void FilamentScene::RemoveEntity(uint32_t entity) {
  filament::Scene* scene = GetScene();
  if (!scene || entity == 0) {
    return;
  }
  utils::Entity e = utils::Entity::import(entity);
  if (!e.isNull()) {
    scene->remove(e);
  }
}

void FilamentScene::SetSkybox() {
  filament::Scene* scene = GetScene();
  if (!scene) {
    return;
  }
  scene->setSkybox(state_->skybox);
}

void FilamentScene::SetIndirectLight() {
  filament::Scene* scene = GetScene();
  if (!scene) {
    return;
  }
  scene->setIndirectLight(state_->indirect_light);
}

void FilamentScene::Destroy() {
  if (scene_ && state_ && state_->engine) {
    if (state_->scenes.erase(scene_) > 0) {
      state_->engine->destroy(scene_);
    }
  }
  scene_ = nullptr;
}

const char* FilamentScene::GetTypeName() {
  return "FilamentScene";
}

}  // namespace electron::api
