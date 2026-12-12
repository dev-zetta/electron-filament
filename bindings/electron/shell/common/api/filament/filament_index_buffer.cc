// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#include "shell/common/api/filament/filament_index_buffer.h"

#include <cstdlib>
#include <cstring>

#include <filament/Engine.h>
#include <filament/IndexBuffer.h>

#include "base/compiler_specific.h"
#include "shell/common/gin_helper/error_thrower.h"
#include "shell/common/gin_helper/object_template_builder.h"

namespace electron::api {

// static
void FilamentIndexBuffer::BuildPrototype(
    v8::Isolate* isolate,
    v8::Local<v8::FunctionTemplate> prototype) {
  prototype->SetClassName(gin::StringToV8(isolate, "FilamentIndexBuffer"));
  gin_helper::ObjectTemplateBuilder(isolate, prototype->PrototypeTemplate())
      .SetMethod("setBuffer", &FilamentIndexBuffer::SetBuffer)
      .SetMethod("destroy", &FilamentIndexBuffer::Destroy);
}

FilamentIndexBuffer::FilamentIndexBuffer(
    std::shared_ptr<FilamentEngineState> state,
    filament::IndexBuffer* buffer)
    : state_(std::move(state)), buffer_(buffer) {
  if (state_ && buffer_) {
    state_->index_buffers.insert(buffer_);
  }
}

FilamentIndexBuffer::~FilamentIndexBuffer() {
  buffer_ = nullptr;
}

gin_helper::Handle<FilamentIndexBuffer> FilamentIndexBuffer::Create(
    v8::Isolate* isolate,
    std::shared_ptr<FilamentEngineState> state,
    filament::IndexBuffer* buffer) {
  v8::Local<v8::Object> wrapper;
  if (!GetConstructor(isolate)
           ->InstanceTemplate()
           ->NewInstance(isolate->GetCurrentContext())
           .ToLocal(&wrapper)) {
    return gin_helper::Handle<FilamentIndexBuffer>();
  }
  auto* obj = new FilamentIndexBuffer(std::move(state), buffer);
  obj->InitWith(isolate, wrapper);
  TagFilamentWrapper(isolate, wrapper, kTag);
  return gin_helper::Handle<FilamentIndexBuffer>(wrapper, obj);
}

void FilamentIndexBuffer::SetBuffer(v8::Isolate* isolate,
                                    v8::Local<v8::Value> data) {
  filament::IndexBuffer* ib = GetBuffer();
  if (!ib) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "IndexBuffer or Engine has been destroyed");
    return;
  }
  if (data.IsEmpty() ||
      (!data->IsArrayBufferView() && !data->IsArrayBuffer())) {
    gin_helper::ErrorThrower(isolate).ThrowTypeError(
        "Index buffer data must be a TypedArray, DataView, or ArrayBuffer");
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
        "Index buffer data cannot be empty or detached");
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
        "Out of memory allocating index staging buffer");
    return;
  }

  UNSAFE_BUFFERS({
    const void* src =
        static_cast<const uint8_t*>(backing_store->Data()) + byte_offset;
    memcpy(copy, src, byte_length);
  });

  auto callback = [](void* buffer, size_t, void*) { free(buffer); };
  filament::IndexBuffer::BufferDescriptor descriptor(copy, byte_length,
                                                     callback, nullptr);
  ib->setBuffer(*state_->engine, std::move(descriptor));
}

void FilamentIndexBuffer::Destroy() {
  if (buffer_ && state_ && state_->engine) {
    if (state_->index_buffers.erase(buffer_) > 0) {
      state_->engine->destroy(buffer_);
    }
  }
  buffer_ = nullptr;
}

const char* FilamentIndexBuffer::GetTypeName() {
  return "FilamentIndexBuffer";
}

}  // namespace electron::api
