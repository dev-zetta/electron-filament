// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#ifndef ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_VERTEX_BUFFER_H_
#define ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_VERTEX_BUFFER_H_

#include <memory>

#include "shell/common/gin_helper/handle.h"
#include "shell/common/api/filament/filament_wrapper_utils.h"
#include "shell/common/gin_helper/wrappable.h"

namespace filament {
class VertexBuffer;
}

namespace electron::api {

class FilamentVertexBuffer
    : public gin_helper::Wrappable<FilamentVertexBuffer> {
 public:
  static constexpr FilamentWrapperTag kTag = FilamentWrapperTag::kVertexBuffer;

  static gin_helper::Handle<FilamentVertexBuffer> Create(
      v8::Isolate* isolate,
      std::shared_ptr<FilamentEngineState> state,
      filament::VertexBuffer* buffer,
      uint8_t buffer_count = 1);
  static void BuildPrototype(v8::Isolate* isolate,
                             v8::Local<v8::FunctionTemplate> prototype);
  const char* GetTypeName();

  void SetBufferAt(v8::Isolate* isolate,
                   uint32_t buffer_index,
                   v8::Local<v8::Value> data);
  void Destroy();

  filament::VertexBuffer* GetBuffer() const {
    return (state_ && state_->engine) ? buffer_ : nullptr;
  }

 protected:
  FilamentVertexBuffer(std::shared_ptr<FilamentEngineState> state,
                       filament::VertexBuffer* buffer,
                       uint8_t buffer_count);
  ~FilamentVertexBuffer() override;

 private:
  std::shared_ptr<FilamentEngineState> state_;
  filament::VertexBuffer* buffer_;
  uint8_t buffer_count_ = 1;
};

}  // namespace electron::api

namespace gin {
template <>
struct Converter<electron::api::FilamentVertexBuffer*> {
  static v8::Local<v8::Value> ToV8(v8::Isolate* isolate,
                                   electron::api::FilamentVertexBuffer* val) {
    return val ? val->GetWrapper() : v8::Null(isolate).As<v8::Value>();
  }
  static bool FromV8(v8::Isolate* isolate,
                     v8::Local<v8::Value> val,
                     electron::api::FilamentVertexBuffer** out) {
    *out = electron::api::UnwrapFilamentObject<
        electron::api::FilamentVertexBuffer>(
        isolate, val, electron::api::FilamentVertexBuffer::kTag);
    return *out != nullptr;
  }
};
}  // namespace gin

#endif  // ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_VERTEX_BUFFER_H_
