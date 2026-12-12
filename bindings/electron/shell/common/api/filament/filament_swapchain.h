// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#ifndef ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_SWAPCHAIN_H_
#define ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_SWAPCHAIN_H_

#include <memory>

#include "base/memory/weak_ptr.h"
#include "shell/common/gin_helper/handle.h"
#include "shell/common/api/filament/filament_wrapper_utils.h"
#include "shell/common/gin_helper/wrappable.h"

namespace filament {
class SwapChain;
}

namespace electron::api {

class FilamentSwapChain : public gin_helper::Wrappable<FilamentSwapChain> {
 public:
  static constexpr FilamentWrapperTag kTag = FilamentWrapperTag::kSwapChain;

  static gin_helper::Handle<FilamentSwapChain> Create(
      v8::Isolate* isolate,
      std::shared_ptr<FilamentEngineState> state,
      filament::SwapChain* swapchain,
      bool owned_by_surface = false,
      uint32_t child_xid = 0);
  static void BuildPrototype(v8::Isolate* isolate,
                             v8::Local<v8::FunctionTemplate> prototype);
  const char* GetTypeName();

  void SetBounds(int x, int y, uint32_t width, uint32_t height);
  void SetVisible(bool visible);
  void Destroy();
  void Invalidate() { swapchain_ = nullptr; }
  void Rebind(filament::SwapChain* swapchain) { swapchain_ = swapchain; }

  base::WeakPtr<FilamentSwapChain> GetWeakPtr() {
    return weak_factory_.GetWeakPtr();
  }

  filament::SwapChain* GetSwapChain() const {
    return (state_ && state_->engine) ? swapchain_ : nullptr;
  }

 protected:
  FilamentSwapChain(std::shared_ptr<FilamentEngineState> state,
                    filament::SwapChain* swapchain,
                    bool owned_by_surface,
                    uint32_t child_xid);
  ~FilamentSwapChain() override;

 private:
  std::shared_ptr<FilamentEngineState> state_;
  filament::SwapChain* swapchain_;
  bool owned_by_surface_ = false;
  uint32_t child_xid_ = 0;
  base::WeakPtrFactory<FilamentSwapChain> weak_factory_{this};
};

}  // namespace electron::api

namespace gin {
template <>
struct Converter<electron::api::FilamentSwapChain*> {
  static v8::Local<v8::Value> ToV8(v8::Isolate* isolate,
                                   electron::api::FilamentSwapChain* val) {
    return val ? val->GetWrapper() : v8::Null(isolate).As<v8::Value>();
  }
  static bool FromV8(v8::Isolate* isolate,
                     v8::Local<v8::Value> val,
                     electron::api::FilamentSwapChain** out) {
    *out = electron::api::UnwrapFilamentObject<
        electron::api::FilamentSwapChain>(
        isolate, val, electron::api::FilamentSwapChain::kTag);
    return *out != nullptr;
  }
};
}  // namespace gin

#endif  // ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_SWAPCHAIN_H_
