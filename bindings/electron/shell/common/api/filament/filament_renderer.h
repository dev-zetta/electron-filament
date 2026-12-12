// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#ifndef ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_RENDERER_H_
#define ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_RENDERER_H_

#include <memory>

#include "base/memory/weak_ptr.h"
#include "gin/arguments.h"
#include "shell/common/gin_helper/handle.h"
#include "shell/common/api/filament/filament_wrapper_utils.h"
#include "shell/common/gin_helper/wrappable.h"

namespace filament {
class Renderer;
class RenderTarget;
}  // namespace filament

namespace electron::api {

class FilamentSwapChain;
class FilamentView;
class FilamentRenderSurface;

class FilamentRenderer : public gin_helper::Wrappable<FilamentRenderer> {
 public:
  static constexpr FilamentWrapperTag kTag = FilamentWrapperTag::kRenderer;

  static gin_helper::Handle<FilamentRenderer> Create(
      v8::Isolate* isolate,
      std::shared_ptr<FilamentEngineState> state,
      filament::Renderer* renderer);
  static void BuildPrototype(v8::Isolate* isolate,
                             v8::Local<v8::FunctionTemplate> prototype);
  const char* GetTypeName();

  // JavaScript API
  bool BeginFrame(gin::Arguments* args);
  void Render(FilamentView* view);
  void EndFrame();
  void SetClearOptions(bool clear, float r, float g, float b, float a);
  void RenderStandaloneView(FilamentView* view);
  void ReadPixels(v8::Isolate* isolate,
                  uint32_t x,
                  uint32_t y,
                  uint32_t width,
                  uint32_t height,
                  v8::Local<v8::Function> callback);
  void ReadPixelsFromRenderTarget(v8::Isolate* isolate,
                                  FilamentRenderSurface* surface,
                                  uint32_t x,
                                  uint32_t y,
                                  uint32_t width,
                                  uint32_t height,
                                  v8::Local<v8::Function> callback);
  void Destroy();

  filament::Renderer* GetRenderer() const {
    return (state_ && state_->engine) ? renderer_ : nullptr;
  }

 protected:
  FilamentRenderer(std::shared_ptr<FilamentEngineState> state,
                   filament::Renderer* renderer);
  ~FilamentRenderer() override;

 private:
  void EnqueueReadPixels(v8::Isolate* isolate,
                         filament::RenderTarget* target,
                         uint32_t x,
                         uint32_t y,
                         uint32_t width,
                         uint32_t height,
                         v8::Local<v8::Function> callback);

  std::shared_ptr<FilamentEngineState> state_;
  filament::Renderer* renderer_;
  bool in_frame_ = false;
  base::WeakPtrFactory<FilamentRenderer> weak_factory_{this};
};

}  // namespace electron::api

namespace gin {
template <>
struct Converter<electron::api::FilamentRenderer*> {
  static v8::Local<v8::Value> ToV8(v8::Isolate* isolate,
                                   electron::api::FilamentRenderer* val) {
    return val ? val->GetWrapper() : v8::Null(isolate).As<v8::Value>();
  }
  static bool FromV8(v8::Isolate* isolate,
                     v8::Local<v8::Value> val,
                     electron::api::FilamentRenderer** out) {
    *out = electron::api::UnwrapFilamentObject<electron::api::FilamentRenderer>(
        isolate, val, electron::api::FilamentRenderer::kTag);
    return *out != nullptr;
  }
};
}  // namespace gin

#endif  // ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_RENDERER_H_
