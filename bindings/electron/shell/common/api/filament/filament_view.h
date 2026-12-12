// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#ifndef ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_VIEW_H_
#define ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_VIEW_H_

#include <memory>

#include "base/memory/weak_ptr.h"
#include "shell/common/gin_helper/handle.h"
#include "shell/common/api/filament/filament_wrapper_utils.h"
#include "shell/common/gin_helper/wrappable.h"

namespace filament {
class RenderTarget;
class View;
}  // namespace filament

namespace electron::api {

class FilamentScene;
class FilamentCamera;
class FilamentRenderSurface;

class FilamentView : public gin_helper::Wrappable<FilamentView> {
 public:
  static constexpr FilamentWrapperTag kTag = FilamentWrapperTag::kView;

  static gin_helper::Handle<FilamentView> Create(
      v8::Isolate* isolate,
      std::shared_ptr<FilamentEngineState> state,
      filament::View* view);
  static void BuildPrototype(v8::Isolate* isolate,
                             v8::Local<v8::FunctionTemplate> prototype);
  const char* GetTypeName();

  void SetScene(v8::Local<v8::Value> scene_val);
  void SetCamera(v8::Local<v8::Value> camera_val);
  void SetViewport(int32_t x, int32_t y, uint32_t width, uint32_t height);
  void SetPostProcessingEnabled(bool enabled);
  void SetRenderTarget(v8::Local<v8::Value> surface_val);
  void Destroy();

  // Notified by FilamentRenderSurface when its RenderTarget changes or dies.
  void OnSurfaceRenderTargetChanged(filament::RenderTarget* target);

  base::WeakPtr<FilamentView> GetWeakPtr() {
    return weak_factory_.GetWeakPtr();
  }

  filament::View* GetView() const {
    return (state_ && state_->engine) ? view_ : nullptr;
  }

 protected:
  FilamentView(std::shared_ptr<FilamentEngineState> state,
               filament::View* view);
  ~FilamentView() override;

 private:
  std::shared_ptr<FilamentEngineState> state_;
  filament::View* view_;
  base::WeakPtr<FilamentRenderSurface> attached_surface_;
  base::WeakPtrFactory<FilamentView> weak_factory_{this};
};

}  // namespace electron::api

namespace gin {
template <>
struct Converter<electron::api::FilamentView*> {
  static v8::Local<v8::Value> ToV8(v8::Isolate* isolate,
                                   electron::api::FilamentView* val) {
    return val ? val->GetWrapper() : v8::Null(isolate).As<v8::Value>();
  }
  static bool FromV8(v8::Isolate* isolate,
                     v8::Local<v8::Value> val,
                     electron::api::FilamentView** out) {
    *out = electron::api::UnwrapFilamentObject<electron::api::FilamentView>(
        isolate, val, electron::api::FilamentView::kTag);
    return *out != nullptr;
  }
};
}  // namespace gin

#endif  // ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_VIEW_H_
