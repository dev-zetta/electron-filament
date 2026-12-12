// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#include "shell/common/api/filament/filament_swapchain.h"

#include <filament/Engine.h>
#include <filament/SwapChain.h>

#include "build/build_config.h"
#if BUILDFLAG(IS_LINUX)
#include "shell/common/api/filament/filament_platform_linux.h"
#endif
#include "shell/common/gin_helper/object_template_builder.h"

namespace electron::api {

// static
void FilamentSwapChain::BuildPrototype(
    v8::Isolate* isolate,
    v8::Local<v8::FunctionTemplate> prototype) {
  prototype->SetClassName(gin::StringToV8(isolate, "FilamentSwapChain"));
  gin_helper::ObjectTemplateBuilder(isolate, prototype->PrototypeTemplate())
      .SetMethod("setBounds", &FilamentSwapChain::SetBounds)
      .SetMethod("setVisible", &FilamentSwapChain::SetVisible)
      .SetMethod("destroy", &FilamentSwapChain::Destroy);
}

FilamentSwapChain::FilamentSwapChain(
    std::shared_ptr<FilamentEngineState> state,
    filament::SwapChain* swapchain,
    bool owned_by_surface,
    uint32_t child_xid)
    : state_(std::move(state)),
      swapchain_(swapchain),
      owned_by_surface_(owned_by_surface),
      child_xid_(child_xid) {
  if (!owned_by_surface_ && state_ && swapchain_) {
    state_->swap_chains.insert(swapchain_);
  }
  if (child_xid_ && state_) {
    state_->child_windows.insert(child_xid_);
  }
}

FilamentSwapChain::~FilamentSwapChain() {
  swapchain_ = nullptr;
}

gin_helper::Handle<FilamentSwapChain> FilamentSwapChain::Create(
    v8::Isolate* isolate,
    std::shared_ptr<FilamentEngineState> state,
    filament::SwapChain* swapchain,
    bool owned_by_surface,
    uint32_t child_xid) {
  v8::Local<v8::Object> wrapper;
  if (!GetConstructor(isolate)
           ->InstanceTemplate()
           ->NewInstance(isolate->GetCurrentContext())
           .ToLocal(&wrapper)) {
    return gin_helper::Handle<FilamentSwapChain>();
  }
  auto* obj = new FilamentSwapChain(std::move(state), swapchain,
                                    owned_by_surface, child_xid);
  obj->InitWith(isolate, wrapper);
  TagFilamentWrapper(isolate, wrapper, kTag);
  return gin_helper::Handle<FilamentSwapChain>(wrapper, obj);
}

void FilamentSwapChain::SetBounds(int x,
                                  int y,
                                  uint32_t width,
                                  uint32_t height) {
#if BUILDFLAG(IS_LINUX)
  if (child_xid_ && state_ && state_->engine &&
      state_->child_windows.contains(child_xid_)) {
    MoveResizeFilamentChildWindow(child_xid_, x, y, width, height);
  }
#endif
}

void FilamentSwapChain::SetVisible(bool visible) {
#if BUILDFLAG(IS_LINUX)
  if (child_xid_ && state_ && state_->engine &&
      state_->child_windows.contains(child_xid_)) {
    SetFilamentChildWindowVisible(child_xid_, visible);
  }
#endif
}

void FilamentSwapChain::Destroy() {
  if (!owned_by_surface_ && swapchain_ && state_ && state_->engine) {
    if (state_->swap_chains.erase(swapchain_) > 0) {
      state_->engine->destroy(swapchain_);
      if (child_xid_) {
        state_->engine->flushAndWait();
      }
    }
  }
  swapchain_ = nullptr;
#if BUILDFLAG(IS_LINUX)
  if (child_xid_ && state_) {
    if (state_->child_windows.erase(child_xid_) > 0) {
      DestroyFilamentChildWindow(child_xid_);
    }
  }
#endif
  child_xid_ = 0;
}

const char* FilamentSwapChain::GetTypeName() {
  return "FilamentSwapChain";
}

}  // namespace electron::api
