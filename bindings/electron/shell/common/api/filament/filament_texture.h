// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#ifndef ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_TEXTURE_H_
#define ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_TEXTURE_H_

#include <functional>
#include <memory>

#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wshadow"
#include <filament/Texture.h>
#pragma clang diagnostic pop

#include "shell/common/gin_helper/handle.h"
#include "shell/common/api/filament/filament_wrapper_utils.h"
#include "shell/common/gin_helper/wrappable.h"

namespace electron::api {

class FilamentTexture : public gin_helper::Wrappable<FilamentTexture> {
 public:
  static constexpr FilamentWrapperTag kTag = FilamentWrapperTag::kTexture;

  static gin_helper::Handle<FilamentTexture> Create(
      v8::Isolate* isolate,
      std::shared_ptr<FilamentEngineState> state,
      filament::Texture* texture,
      filament::Texture::Format pixel_fmt = filament::Texture::Format::RGBA,
      filament::Texture::Type pixel_type = filament::Texture::Type::UBYTE,
      size_t bytes_per_pixel = 4,
      uint8_t levels = 1);
  static void BuildPrototype(v8::Isolate* isolate,
                             v8::Local<v8::FunctionTemplate> prototype);
  const char* GetTypeName();

  void SetImage(v8::Isolate* isolate,
                uint32_t level,
                v8::Local<v8::Value> data);
  void Destroy();

  filament::Texture* GetTexture() const {
    return (state_ && state_->engine) ? texture_ : nullptr;
  }

 protected:
  FilamentTexture(std::shared_ptr<FilamentEngineState> state,
                  filament::Texture* texture,
                  filament::Texture::Format pixel_fmt,
                  filament::Texture::Type pixel_type,
                  size_t bytes_per_pixel,
                  uint8_t levels);
  ~FilamentTexture() override;

 private:
  std::shared_ptr<FilamentEngineState> state_;
  filament::Texture* texture_;
  filament::Texture::Format pixel_fmt_ = filament::Texture::Format::RGBA;
  filament::Texture::Type pixel_type_ = filament::Texture::Type::UBYTE;
  size_t bytes_per_pixel_ = 4;
  uint8_t levels_ = 1;
};

}  // namespace electron::api

namespace gin {
template <>
struct Converter<electron::api::FilamentTexture*> {
  static v8::Local<v8::Value> ToV8(v8::Isolate* isolate,
                                   electron::api::FilamentTexture* val) {
    return val ? val->GetWrapper() : v8::Null(isolate).As<v8::Value>();
  }
  static bool FromV8(v8::Isolate* isolate,
                     v8::Local<v8::Value> val,
                     electron::api::FilamentTexture** out) {
    *out = electron::api::UnwrapFilamentObject<electron::api::FilamentTexture>(
        isolate, val, electron::api::FilamentTexture::kTag);
    return *out != nullptr;
  }
};
}  // namespace gin

#endif  // ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_TEXTURE_H_
