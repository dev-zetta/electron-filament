// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#include "shell/common/api/filament/filament_texture.h"

#include <algorithm>
#include <cstdlib>
#include <cstring>

#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wshadow"
#include <filament/Engine.h>
#include <filament/Texture.h>
#pragma clang diagnostic pop

#include "base/compiler_specific.h"
#include "base/numerics/checked_math.h"
#include "shell/common/gin_helper/error_thrower.h"
#include "shell/common/gin_helper/object_template_builder.h"

namespace electron::api {

void FilamentTexture::BuildPrototype(
    v8::Isolate* isolate,
    v8::Local<v8::FunctionTemplate> prototype) {
  prototype->SetClassName(gin::StringToV8(isolate, "FilamentTexture"));
  gin_helper::ObjectTemplateBuilder(isolate, prototype->PrototypeTemplate())
      .SetMethod("setImage", &FilamentTexture::SetImage)
      .SetMethod("destroy", &FilamentTexture::Destroy);
}

FilamentTexture::FilamentTexture(std::shared_ptr<FilamentEngineState> state,
                                 filament::Texture* texture,
                                 filament::Texture::Format pixel_fmt,
                                 filament::Texture::Type pixel_type,
                                 size_t bytes_per_pixel,
                                 uint8_t levels)
    : state_(std::move(state)),
      texture_(texture),
      pixel_fmt_(pixel_fmt),
      pixel_type_(pixel_type),
      bytes_per_pixel_(bytes_per_pixel),
      levels_(levels) {
  if (state_ && texture_) {
    state_->textures.insert(texture_);
  }
}

FilamentTexture::~FilamentTexture() {
  texture_ = nullptr;
}

gin_helper::Handle<FilamentTexture> FilamentTexture::Create(
    v8::Isolate* isolate,
    std::shared_ptr<FilamentEngineState> state,
    filament::Texture* texture,
    filament::Texture::Format pixel_fmt,
    filament::Texture::Type pixel_type,
    size_t bytes_per_pixel,
    uint8_t levels) {
  v8::Local<v8::Object> wrapper;
  if (!GetConstructor(isolate)
           ->InstanceTemplate()
           ->NewInstance(isolate->GetCurrentContext())
           .ToLocal(&wrapper)) {
    return gin_helper::Handle<FilamentTexture>();
  }
  auto* obj = new FilamentTexture(std::move(state), texture, pixel_fmt,
                                  pixel_type, bytes_per_pixel, levels);
  obj->InitWith(isolate, wrapper);
  TagFilamentWrapper(isolate, wrapper, kTag);
  return gin_helper::Handle<FilamentTexture>(wrapper, obj);
}

void FilamentTexture::SetImage(v8::Isolate* isolate,
                               uint32_t level,
                               v8::Local<v8::Value> data) {
  filament::Texture* tex = GetTexture();
  if (!tex) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Texture or Engine has been destroyed");
    return;
  }
  if (level >= levels_) {
    gin_helper::ErrorThrower(isolate).ThrowRangeError(
        "Texture mip level out of range");
    return;
  }
  if (data.IsEmpty() ||
      (!data->IsArrayBufferView() && !data->IsArrayBuffer())) {
    gin_helper::ErrorThrower(isolate).ThrowTypeError(
        "Texture data must be a TypedArray, DataView, or ArrayBuffer");
    return;
  }

  v8::Local<v8::ArrayBufferBase> array_buffer;
  size_t byte_offset = 0;
  size_t byte_length = 0;
  if (data->IsArrayBufferView()) {
    auto view = data.As<v8::ArrayBufferView>();
    array_buffer = view->GetBuffer();
    byte_offset = view->ByteOffset();
    byte_length = view->ByteLength();
  } else {
    array_buffer = data.As<v8::ArrayBuffer>();
    byte_length = array_buffer->ByteLength();
  }

  if (array_buffer->WasDetached() || byte_length == 0) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Texture data cannot be empty or detached");
    return;
  }

  const size_t level_w = std::max<size_t>(1, tex->getWidth(level));
  const size_t level_h = std::max<size_t>(1, tex->getHeight(level));
  base::CheckedNumeric<size_t> min_bytes = level_w;
  min_bytes *= level_h;
  min_bytes *= bytes_per_pixel_;
  size_t required_bytes = 0;
  if (!min_bytes.AssignIfValid(&required_bytes) ||
      byte_length < required_bytes) {
    gin_helper::ErrorThrower(isolate).ThrowRangeError(
        "Texture pixel buffer is smaller than width * height * bpp");
    return;
  }

  std::shared_ptr<v8::BackingStore> backing_store =
      array_buffer->GetBackingStore();
  if (!backing_store || !backing_store->Data()) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Invalid ArrayBuffer backing store");
    return;
  }

  void* copy = malloc(byte_length);
  if (!copy) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Out of memory allocating texture staging buffer");
    return;
  }

  UNSAFE_BUFFERS({
    const void* src =
        static_cast<const uint8_t*>(backing_store->Data()) + byte_offset;
    memcpy(copy, src, byte_length);
  });

  auto callback = [](void* buf, size_t, void*) { free(buf); };
  filament::Texture::PixelBufferDescriptor desc(
      copy, byte_length, pixel_fmt_, pixel_type_, callback, nullptr);
  tex->setImage(*state_->engine, level, std::move(desc));
}

void FilamentTexture::Destroy() {
  if (texture_ && state_ && state_->engine) {
    if (state_->textures.erase(texture_) > 0) {
      state_->engine->destroy(texture_);
    }
  }
  texture_ = nullptr;
}

const char* FilamentTexture::GetTypeName() {
  return "FilamentTexture";
}

}  // namespace electron::api
