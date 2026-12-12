// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#include "shell/common/api/filament/filament_material_instance.h"

#include <array>
#include <cstring>

#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wshadow"
#include <filament/Color.h>
#include <filament/Engine.h>
#include <filament/MaterialInstance.h>
#include <filament/Texture.h>
#include <filament/TextureSampler.h>
#include <math/vec3.h>
#include <math/vec4.h>
#pragma clang diagnostic pop

#include "base/compiler_specific.h"
#include "base/containers/span.h"
#include "shell/common/api/filament/filament_texture.h"
#include "shell/common/gin_helper/object_template_builder.h"

namespace electron::api {

namespace {

size_t ExtractFloats(v8::Isolate* isolate,
                     v8::Local<v8::Value> val,
                     base::span<float> out) {
  if (val.IsEmpty()) {
    return 0;
  }
  if (val->IsFloat32Array()) {
    auto arr = val.As<v8::Float32Array>();
    if (arr->GetBuffer()->WasDetached()) {
      return 0;
    }
    size_t count = std::min(arr->Length(), out.size());
    UNSAFE_BUFFERS(
        memcpy(out.data(),
               static_cast<const uint8_t*>(arr->GetBuffer()->GetBackingStore()->Data()) +
                   arr->ByteOffset(),
               count * sizeof(float)));
    return count;
  }
  if (val->IsArray()) {
    auto arr = val.As<v8::Array>();
    size_t count = std::min(static_cast<size_t>(arr->Length()), out.size());
    v8::Local<v8::Context> ctx = isolate->GetCurrentContext();
    for (size_t i = 0; i < count; ++i) {
      v8::Local<v8::Value> elem;
      double d = 0.0;
      if (!arr->Get(ctx, static_cast<uint32_t>(i)).ToLocal(&elem) ||
          !elem->NumberValue(ctx).To(&d)) {
        return i;
      }
      out[i] = static_cast<float>(d);
    }
    return count;
  }
  return 0;
}

}  // namespace

void FilamentMaterialInstance::BuildPrototype(
    v8::Isolate* isolate,
    v8::Local<v8::FunctionTemplate> prototype) {
  prototype->SetClassName(
      gin::StringToV8(isolate, "FilamentMaterialInstance"));
  gin_helper::ObjectTemplateBuilder(isolate, prototype->PrototypeTemplate())
      .SetMethod("setFloatParameter",
                 &FilamentMaterialInstance::SetFloatParameter)
      .SetMethod("setFloat3Parameter",
                 &FilamentMaterialInstance::SetFloat3Parameter)
      .SetMethod("setFloat4Parameter",
                 &FilamentMaterialInstance::SetFloat4Parameter)
      .SetMethod("setIntParameter",
                 &FilamentMaterialInstance::SetIntParameter)
      .SetMethod("setColor", &FilamentMaterialInstance::SetColor)
      .SetMethod("setTextureParameter",
                 &FilamentMaterialInstance::SetTextureParameter)
      .SetMethod("destroy", &FilamentMaterialInstance::Destroy);
}

FilamentMaterialInstance::FilamentMaterialInstance(
    std::shared_ptr<FilamentEngineState> state,
    filament::MaterialInstance* instance,
    bool is_default_instance)
    : state_(std::move(state)),
      instance_(instance),
      parent_material_(instance ? instance->getMaterial() : nullptr),
      is_default_instance_(is_default_instance) {
  if (!is_default_instance_ && state_ && instance_) {
    state_->material_instances.insert(instance_);
  }
}

FilamentMaterialInstance::~FilamentMaterialInstance() {
  instance_ = nullptr;
  parent_material_ = nullptr;
}

filament::MaterialInstance* FilamentMaterialInstance::GetInstance() const {
  if (!instance_ || !state_ || !state_->engine) {
    return nullptr;
  }
  if (!is_default_instance_) {
    return state_->material_instances.contains(instance_) ? instance_ : nullptr;
  }
  if (parent_material_ &&
      parent_material_ != state_->engine->getDefaultMaterial() &&
      !state_->materials.contains(
          const_cast<filament::Material*>(parent_material_))) {
    return nullptr;
  }
  return instance_;
}

gin_helper::Handle<FilamentMaterialInstance> FilamentMaterialInstance::Create(
    v8::Isolate* isolate,
    std::shared_ptr<FilamentEngineState> state,
    filament::MaterialInstance* instance,
    bool is_default_instance) {
  v8::Local<v8::Object> wrapper;
  if (!GetConstructor(isolate)
           ->InstanceTemplate()
           ->NewInstance(isolate->GetCurrentContext())
           .ToLocal(&wrapper)) {
    return gin_helper::Handle<FilamentMaterialInstance>();
  }
  auto* obj = new FilamentMaterialInstance(std::move(state), instance,
                                           is_default_instance);
  obj->InitWith(isolate, wrapper);
  TagFilamentWrapper(isolate, wrapper, kTag);
  return gin_helper::Handle<FilamentMaterialInstance>(wrapper, obj);
}

void FilamentMaterialInstance::SetFloatParameter(const std::string& name,
                                                 float value) {
  filament::MaterialInstance* inst = GetInstance();
  if (!inst) {
    return;
  }
  inst->setParameter(name.c_str(), value);
}

void FilamentMaterialInstance::SetFloat3Parameter(
    v8::Isolate* isolate,
    const std::string& name,
    v8::Local<v8::Value> value) {
  filament::MaterialInstance* inst = GetInstance();
  if (!inst) {
    return;
  }
  std::array<float, 3> buf{};
  if (ExtractFloats(isolate, value, buf) < 3) {
    return;
  }
  inst->setParameter(name.c_str(),
                     filament::math::float3{buf[0], buf[1], buf[2]});
}

void FilamentMaterialInstance::SetFloat4Parameter(
    v8::Isolate* isolate,
    const std::string& name,
    v8::Local<v8::Value> value) {
  filament::MaterialInstance* inst = GetInstance();
  if (!inst) {
    return;
  }
  std::array<float, 4> buf{};
  if (ExtractFloats(isolate, value, buf) < 4) {
    return;
  }
  inst->setParameter(name.c_str(),
                     filament::math::float4{buf[0], buf[1], buf[2], buf[3]});
}

void FilamentMaterialInstance::SetIntParameter(const std::string& name,
                                               int32_t value) {
  filament::MaterialInstance* inst = GetInstance();
  if (!inst) {
    return;
  }
  inst->setParameter(name.c_str(), value);
}

void FilamentMaterialInstance::SetColor(v8::Isolate* isolate,
                                        const std::string& name,
                                        v8::Local<v8::Value> rgba) {
  filament::MaterialInstance* inst = GetInstance();
  if (!inst) {
    return;
  }
  std::array<float, 4> buf{};
  size_t count = ExtractFloats(isolate, rgba, buf);
  if (count >= 4) {
    filament::math::float4 color{buf[0], buf[1], buf[2], buf[3]};
    inst->setParameter(name.c_str(), filament::RgbaType::LINEAR, color);
  } else if (count >= 3) {
    filament::math::float3 color{buf[0], buf[1], buf[2]};
    inst->setParameter(name.c_str(), filament::RgbType::LINEAR, color);
  }
}

void FilamentMaterialInstance::SetTextureParameter(
    v8::Isolate* isolate,
    const std::string& name,
    v8::Local<v8::Value> texture_val) {
  filament::MaterialInstance* inst = GetInstance();
  if (!inst) {
    return;
  }
  auto* texture = UnwrapFilamentObject<FilamentTexture>(
      isolate, texture_val, FilamentTexture::kTag);
  if (!texture || !texture->GetTexture()) {
    return;
  }
  filament::TextureSampler sampler(
      filament::TextureSampler::MinFilter::LINEAR,
      filament::TextureSampler::MagFilter::LINEAR);
  inst->setParameter(name.c_str(), texture->GetTexture(), sampler);
}

void FilamentMaterialInstance::Destroy() {
  if (!is_default_instance_ && instance_ && state_ && state_->engine) {
    if (state_->material_instances.erase(instance_) > 0) {
      state_->engine->destroy(instance_);
    }
  }
  instance_ = nullptr;
  parent_material_ = nullptr;
}

const char* FilamentMaterialInstance::GetTypeName() {
  return "FilamentMaterialInstance";
}

}  // namespace electron::api
