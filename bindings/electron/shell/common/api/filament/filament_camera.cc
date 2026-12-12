// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#include "shell/common/api/filament/filament_camera.h"

#include <array>
#include <cstring>

#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wshadow"
#include <filament/Camera.h>
#include <filament/Engine.h>
#include <math/mat4.h>
#include <math/vec3.h>
#include <utils/Entity.h>
#include <utils/EntityManager.h>
#pragma clang diagnostic pop

#include "base/compiler_specific.h"
#include "shell/common/gin_helper/object_template_builder.h"

namespace electron::api {

namespace {

// Fast zero-heap-allocation extraction of 3 floats/doubles from TypedArray or JS Array.
bool ExtractVec3(v8::Isolate* isolate,
                 v8::Local<v8::Value> val,
                 filament::math::float3* out) {
  if (val.IsEmpty()) {
    return false;
  }
  if (val->IsFloat32Array()) {
    auto arr = val.As<v8::Float32Array>();
    if (arr->GetBuffer()->WasDetached() || arr->Length() < 3) {
      return false;
    }
    float tmp[3];
    UNSAFE_BUFFERS(
        memcpy(tmp,
               static_cast<const uint8_t*>(arr->GetBuffer()->GetBackingStore()->Data()) +
                   arr->ByteOffset(),
               sizeof(tmp)));
    *out = filament::math::float3(tmp[0], tmp[1], tmp[2]);
    return true;
  }
  if (val->IsFloat64Array()) {
    auto arr = val.As<v8::Float64Array>();
    if (arr->GetBuffer()->WasDetached() || arr->Length() < 3) {
      return false;
    }
    std::array<double, 3> tmp{};
    UNSAFE_BUFFERS(
        memcpy(tmp.data(),
               static_cast<const uint8_t*>(arr->GetBuffer()->GetBackingStore()->Data()) +
                   arr->ByteOffset(),
               sizeof(tmp)));
    *out = filament::math::float3(static_cast<float>(tmp[0]),
                                  static_cast<float>(tmp[1]),
                                  static_cast<float>(tmp[2]));
    return true;
  }
  if (val->IsArray()) {
    auto arr = val.As<v8::Array>();
    if (arr->Length() < 3) {
      return false;
    }
    v8::Local<v8::Context> ctx = isolate->GetCurrentContext();
    std::array<double, 3> coords{};
    for (size_t i = 0; i < 3; ++i) {
      v8::Local<v8::Value> elem;
      if (!arr->Get(ctx, static_cast<uint32_t>(i)).ToLocal(&elem) ||
          !elem->NumberValue(ctx).To(&coords[i])) {
        return false;
      }
    }
    *out = filament::math::float3(static_cast<float>(coords[0]),
                                  static_cast<float>(coords[1]),
                                  static_cast<float>(coords[2]));
    return true;
  }
  return false;
}

}  // namespace

// static
void FilamentCamera::BuildPrototype(
    v8::Isolate* isolate,
    v8::Local<v8::FunctionTemplate> prototype) {
  prototype->SetClassName(gin::StringToV8(isolate, "FilamentCamera"));
  gin_helper::ObjectTemplateBuilder(isolate, prototype->PrototypeTemplate())
      .SetMethod("setProjection", &FilamentCamera::SetProjection)
      .SetMethod("setProjectionOrtho", &FilamentCamera::SetProjectionOrtho)
      .SetMethod("lookAt", &FilamentCamera::LookAt)
      .SetMethod("setExposure", &FilamentCamera::SetExposure)
      .SetMethod("destroy", &FilamentCamera::Destroy);
}

FilamentCamera::FilamentCamera(std::shared_ptr<FilamentEngineState> state,
                               filament::Camera* camera,
                               utils::Entity entity)
    : state_(std::move(state)), camera_(camera), entity_(entity) {}

FilamentCamera::~FilamentCamera() {
  camera_ = nullptr;
}

gin_helper::Handle<FilamentCamera> FilamentCamera::Create(
    v8::Isolate* isolate,
    std::shared_ptr<FilamentEngineState> state,
    filament::Camera* camera,
    utils::Entity entity) {
  v8::Local<v8::Object> wrapper;
  if (!GetConstructor(isolate)
           ->InstanceTemplate()
           ->NewInstance(isolate->GetCurrentContext())
           .ToLocal(&wrapper)) {
    return gin_helper::Handle<FilamentCamera>();
  }
  auto* obj = new FilamentCamera(std::move(state), camera, entity);
  obj->InitWith(isolate, wrapper);
  TagFilamentWrapper(isolate, wrapper, kTag);
  return gin_helper::Handle<FilamentCamera>(wrapper, obj);
}

void FilamentCamera::SetProjection(double fov,
                                   double aspect,
                                   double near,
                                   double far) {
  filament::Camera* cam = GetCamera();
  if (!cam || aspect <= 0.0 || near <= 0.0 || far <= near) {
    return;
  }
  cam->setProjection(fov, aspect, near, far);
}

void FilamentCamera::SetProjectionOrtho(double left,
                                        double right,
                                        double bottom,
                                        double top,
                                        double near,
                                        double far) {
  filament::Camera* cam = GetCamera();
  if (!cam) {
    return;
  }
  cam->setProjection(filament::Camera::Projection::ORTHO, left, right, bottom,
                     top, near, far);
}

void FilamentCamera::LookAt(v8::Isolate* isolate,
                            v8::Local<v8::Value> eye,
                            v8::Local<v8::Value> center,
                            v8::Local<v8::Value> up) {
  filament::Camera* cam = GetCamera();
  if (!cam) {
    return;
  }
  filament::math::float3 eye_vec, center_vec, up_vec;
  if (!ExtractVec3(isolate, eye, &eye_vec) ||
      !ExtractVec3(isolate, center, &center_vec) ||
      !ExtractVec3(isolate, up, &up_vec)) {
    return;
  }
  cam->lookAt(eye_vec, center_vec, up_vec);
}

void FilamentCamera::SetExposure(double aperture,
                                 double shutterSpeed,
                                 double sensitivity) {
  filament::Camera* cam = GetCamera();
  if (!cam) {
    return;
  }
  cam->setExposure(static_cast<float>(aperture),
                   static_cast<float>(shutterSpeed),
                   static_cast<float>(sensitivity));
}

void FilamentCamera::Destroy() {
  if (camera_ && state_ && state_->engine && !entity_.isNull()) {
    if (state_->owned_entities.erase(entity_.getId()) > 0) {
      state_->engine->destroyCameraComponent(entity_);
      utils::EntityManager::get().destroy(entity_);
    }
  }
  camera_ = nullptr;
  entity_ = utils::Entity();
}

const char* FilamentCamera::GetTypeName() {
  return "FilamentCamera";
}

}  // namespace electron::api
