// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#ifndef ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_INDEX_BUFFER_H_
#define ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_INDEX_BUFFER_H_

#include <memory>

#include "shell/common/gin_helper/handle.h"
#include "shell/common/api/filament/filament_wrapper_utils.h"
#include "shell/common/gin_helper/wrappable.h"

namespace filament {
class IndexBuffer;
}

namespace electron::api {

class FilamentIndexBuffer : public gin_helper::Wrappable<FilamentIndexBuffer> {
 public:
  static constexpr FilamentWrapperTag kTag = FilamentWrapperTag::kIndexBuffer;

  static gin_helper::Handle<FilamentIndexBuffer> Create(
      v8::Isolate* isolate,
      std::shared_ptr<FilamentEngineState> state,
      filament::IndexBuffer* buffer);
  static void BuildPrototype(v8::Isolate* isolate,
                             v8::Local<v8::FunctionTemplate> prototype);
  const char* GetTypeName();

  void SetBuffer(v8::Isolate* isolate, v8::Local<v8::Value> data);
  void Destroy();

  filament::IndexBuffer* GetBuffer() const {
    return (state_ && state_->engine) ? buffer_ : nullptr;
  }

 protected:
  FilamentIndexBuffer(std::shared_ptr<FilamentEngineState> state,
                      filament::IndexBuffer* buffer);
  ~FilamentIndexBuffer() override;

 private:
  std::shared_ptr<FilamentEngineState> state_;
  filament::IndexBuffer* buffer_;
};

}  // namespace electron::api

namespace gin {
template <>
struct Converter<electron::api::FilamentIndexBuffer*> {
  static v8::Local<v8::Value> ToV8(v8::Isolate* isolate,
                                   electron::api::FilamentIndexBuffer* val) {
    return val ? val->GetWrapper() : v8::Null(isolate).As<v8::Value>();
  }
  static bool FromV8(v8::Isolate* isolate,
                     v8::Local<v8::Value> val,
                     electron::api::FilamentIndexBuffer** out) {
    *out = electron::api::UnwrapFilamentObject<
        electron::api::FilamentIndexBuffer>(
        isolate, val, electron::api::FilamentIndexBuffer::kTag);
    return *out != nullptr;
  }
};
}  // namespace gin

#endif  // ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_INDEX_BUFFER_H_
