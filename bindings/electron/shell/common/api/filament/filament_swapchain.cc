// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#include "shell/common/api/filament/filament_swapchain.h"

#include <filament/Engine.h>
#include <filament/SwapChain.h>

#include "shell/common/gin_helper/object_template_builder.h"

namespace electron::api {

// static
void FilamentSwapChain::BuildPrototype(
    v8::Isolate* isolate,
    v8::Local<v8::FunctionTemplate> prototype) {
  prototype->SetClassName(gin::StringToV8(isolate, "FilamentSwapChain"));
  gin_helper::ObjectTemplateBuilder(isolate, prototype->PrototypeTemplate())
      .SetMethod("destroy", &FilamentSwapChain::Destroy);
}

FilamentSwapChain::FilamentSwapChain(
    std::shared_ptr<FilamentEngineState> state,
    filament::SwapChain* swapchain,
    bool owned_by_surface)
    : state_(std::move(state)),
      swapchain_(swapchain),
      owned_by_surface_(owned_by_surface) {
  if (!owned_by_surface_ && state_ && swapchain_) {
    state_->swap_chains.insert(swapchain_);
  }
}

FilamentSwapChain::~FilamentSwapChain() {
  swapchain_ = nullptr;
}

gin_helper::Handle<FilamentSwapChain> FilamentSwapChain::Create(
    v8::Isolate* isolate,
    std::shared_ptr<FilamentEngineState> state,
    filament::SwapChain* swapchain,
    bool owned_by_surface) {
  v8::Local<v8::Object> wrapper;
  if (!GetConstructor(isolate)
           ->InstanceTemplate()
           ->NewInstance(isolate->GetCurrentContext())
           .ToLocal(&wrapper)) {
    return gin_helper::Handle<FilamentSwapChain>();
  }
  auto* obj = new FilamentSwapChain(std::move(state), swapchain,
                                    owned_by_surface);
  obj->InitWith(isolate, wrapper);
  TagFilamentWrapper(isolate, wrapper, kTag);
  return gin_helper::Handle<FilamentSwapChain>(wrapper, obj);
}

void FilamentSwapChain::Destroy() {
  if (!owned_by_surface_ && swapchain_ && state_ && state_->engine) {
    if (state_->swap_chains.erase(swapchain_) > 0) {
      state_->engine->destroy(swapchain_);
    }
  }
  swapchain_ = nullptr;
}

const char* FilamentSwapChain::GetTypeName() {
  return "FilamentSwapChain";
}

}  // namespace electron::api
