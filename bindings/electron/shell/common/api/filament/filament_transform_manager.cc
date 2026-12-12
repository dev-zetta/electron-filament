// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#include "shell/common/api/filament/filament_transform_manager.h"

#include <array>
#include <cstring>

#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wshadow"
#include <filament/Engine.h>
#include <filament/TransformManager.h>
#include <math/mat4.h>
#include <math/quat.h>
#include <math/vec3.h>
#include <utils/Entity.h>
#pragma clang diagnostic pop

#include "base/compiler_specific.h"
#include "shell/common/gin_helper/object_template_builder.h"

namespace electron::api {

// static
void FilamentTransformManager::BuildPrototype(
    v8::Isolate* isolate,
    v8::Local<v8::FunctionTemplate> prototype) {
  prototype->SetClassName(
      gin::StringToV8(isolate, "FilamentTransformManager"));
  gin_helper::ObjectTemplateBuilder(isolate, prototype->PrototypeTemplate())
      .SetMethod("create", &FilamentTransformManager::CreateComponent)
      .SetMethod("setPosition", &FilamentTransformManager::SetPosition)
      .SetMethod("setRotation", &FilamentTransformManager::SetRotation)
      .SetMethod("setScale", &FilamentTransformManager::SetScale)
      .SetMethod("setTransform", &FilamentTransformManager::SetTransform)
      .SetMethod("openLocalTransformTransaction",
                 &FilamentTransformManager::OpenLocalTransformTransaction)
      .SetMethod("commitLocalTransformTransaction",
                 &FilamentTransformManager::CommitLocalTransformTransaction);
}

FilamentTransformManager::FilamentTransformManager(
    std::shared_ptr<FilamentEngineState> state,
    filament::TransformManager* transform_manager)
    : state_(std::move(state)), transform_manager_(transform_manager) {}

FilamentTransformManager::~FilamentTransformManager() {
  transform_manager_ = nullptr;
}

gin_helper::Handle<FilamentTransformManager> FilamentTransformManager::Create(
    v8::Isolate* isolate,
    std::shared_ptr<FilamentEngineState> state,
    filament::TransformManager* transform_manager) {
  v8::Local<v8::Object> wrapper;
  if (!GetConstructor(isolate)
           ->InstanceTemplate()
           ->NewInstance(isolate->GetCurrentContext())
           .ToLocal(&wrapper)) {
    return gin_helper::Handle<FilamentTransformManager>();
  }
  auto* obj =
      new FilamentTransformManager(std::move(state), transform_manager);
  obj->InitWith(isolate, wrapper);
  TagFilamentWrapper(isolate, wrapper, kTag);
  return gin_helper::Handle<FilamentTransformManager>(wrapper, obj);
}

filament::TransformManager* FilamentTransformManager::GetTransformManager()
    const {
  return (state_ && state_->engine) ? transform_manager_ : nullptr;
}

const char* FilamentTransformManager::GetTypeName() {
  return "FilamentTransformManager";
}

void FilamentTransformManager::CreateComponent(uint32_t entity) {
  filament::TransformManager* tm = GetTransformManager();
  if (!tm || entity == 0) {
    return;
  }
  utils::Entity e = utils::Entity::import(entity);
  if (!tm->hasComponent(e)) {
    tm->create(e);
  }
}

void FilamentTransformManager::ApplyTRS(uint32_t entity, const TRSState& trs) {
  filament::TransformManager* tm = GetTransformManager();
  if (!tm || entity == 0) {
    return;
  }
  utils::Entity e = utils::Entity::import(entity);
  if (!tm->hasComponent(e)) {
    tm->create(e);
  }
  auto instance = tm->getInstance(e);
  if (!instance.isValid()) {
    return;
  }

  using quatf = filament::math::quatf;
  using float3 = filament::math::float3;
  using mat4f = filament::math::mat4f;

  quatf qx = quatf::fromAxisAngle(float3{1.0f, 0.0f, 0.0f}, trs.rot[0]);
  quatf qy = quatf::fromAxisAngle(float3{0.0f, 1.0f, 0.0f}, trs.rot[1]);
  quatf qz = quatf::fromAxisAngle(float3{0.0f, 0.0f, 1.0f}, trs.rot[2]);
  mat4f transform =
      mat4f::translation(float3{trs.pos[0], trs.pos[1], trs.pos[2]}) *
      mat4f(qz * qy * qx) *
      mat4f::scaling(float3{trs.scale[0], trs.scale[1], trs.scale[2]});
  tm->setTransform(instance, transform);
}

void FilamentTransformManager::SetPosition(uint32_t entity,
                                           float x,
                                           float y,
                                           float z) {
  if (!GetTransformManager() || entity == 0) {
    return;
  }
  auto& trs = trs_cache_[entity];
  trs.pos[0] = x;
  trs.pos[1] = y;
  trs.pos[2] = z;
  ApplyTRS(entity, trs);
}

void FilamentTransformManager::SetRotation(uint32_t entity,
                                           float x,
                                           float y,
                                           float z) {
  if (!GetTransformManager() || entity == 0) {
    return;
  }
  auto& trs = trs_cache_[entity];
  trs.rot[0] = x;
  trs.rot[1] = y;
  trs.rot[2] = z;
  ApplyTRS(entity, trs);
}

void FilamentTransformManager::SetScale(uint32_t entity,
                                        float x,
                                        float y,
                                        float z) {
  if (!GetTransformManager() || entity == 0) {
    return;
  }
  auto& trs = trs_cache_[entity];
  trs.scale[0] = x;
  trs.scale[1] = y;
  trs.scale[2] = z;
  ApplyTRS(entity, trs);
}

void FilamentTransformManager::SetTransform(v8::Isolate* isolate,
                                            uint32_t entity,
                                            v8::Local<v8::Value> matrix) {
  filament::TransformManager* tm = GetTransformManager();
  if (!tm || entity == 0 || matrix.IsEmpty()) {
    return;
  }

  std::array<float, 16> m{};
  if (matrix->IsFloat32Array()) {
    auto arr = matrix.As<v8::Float32Array>();
    if (arr->GetBuffer()->WasDetached() || arr->Length() < 16) {
      return;
    }
    UNSAFE_BUFFERS(
        memcpy(m.data(),
               static_cast<const uint8_t*>(arr->GetBuffer()->GetBackingStore()->Data()) +
                   arr->ByteOffset(),
               sizeof(m)));
  } else if (matrix->IsFloat64Array()) {
    auto arr = matrix.As<v8::Float64Array>();
    if (arr->GetBuffer()->WasDetached() || arr->Length() < 16) {
      return;
    }
    std::array<double, 16> dm{};
    UNSAFE_BUFFERS(
        memcpy(dm.data(),
               static_cast<const uint8_t*>(arr->GetBuffer()->GetBackingStore()->Data()) +
                   arr->ByteOffset(),
               sizeof(dm)));
    for (size_t i = 0; i < 16; ++i) {
      m[i] = static_cast<float>(dm[i]);
    }
  } else if (matrix->IsArray()) {
    auto arr = matrix.As<v8::Array>();
    if (arr->Length() < 16) {
      return;
    }
    v8::Local<v8::Context> ctx = isolate->GetCurrentContext();
    for (size_t i = 0; i < 16; ++i) {
      v8::Local<v8::Value> elem;
      double val = 0.0;
      if (!arr->Get(ctx, static_cast<uint32_t>(i)).ToLocal(&elem) ||
          !elem->NumberValue(ctx).To(&val)) {
        return;
      }
      m[i] = static_cast<float>(val);
    }
  } else {
    return;
  }

  utils::Entity e = utils::Entity::import(entity);
  if (!tm->hasComponent(e)) {
    tm->create(e);
  }
  auto instance = tm->getInstance(e);
  if (!instance.isValid()) {
    return;
  }

  trs_cache_.erase(entity);
  filament::math::mat4f transform(
      m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8], m[9], m[10], m[11],
      m[12], m[13], m[14], m[15]);
  tm->setTransform(instance, transform);
}

void FilamentTransformManager::OpenLocalTransformTransaction() {
  filament::TransformManager* tm = GetTransformManager();
  if (tm) {
    tm->openLocalTransformTransaction();
  }
}

void FilamentTransformManager::CommitLocalTransformTransaction() {
  filament::TransformManager* tm = GetTransformManager();
  if (tm) {
    tm->commitLocalTransformTransaction();
  }
}

}  // namespace electron::api
