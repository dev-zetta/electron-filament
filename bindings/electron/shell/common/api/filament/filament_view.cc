// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#include "shell/common/api/filament/filament_view.h"

#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wshadow"
#include <filament/Engine.h>
#include <filament/RenderTarget.h>
#include <filament/View.h>
#include <filament/Viewport.h>
#pragma clang diagnostic pop

#include "shell/common/api/filament/filament_camera.h"
#include "shell/common/api/filament/filament_render_surface.h"
#include "shell/common/api/filament/filament_scene.h"
#include "shell/common/gin_helper/object_template_builder.h"

namespace electron::api {

// static
void FilamentView::BuildPrototype(
    v8::Isolate* isolate,
    v8::Local<v8::FunctionTemplate> prototype) {
  prototype->SetClassName(gin::StringToV8(isolate, "FilamentView"));
  gin_helper::ObjectTemplateBuilder(isolate, prototype->PrototypeTemplate())
      .SetMethod("setScene", &FilamentView::SetScene)
      .SetMethod("setCamera", &FilamentView::SetCamera)
      .SetMethod("setViewport", &FilamentView::SetViewport)
      .SetMethod("setPostProcessingEnabled",
                 &FilamentView::SetPostProcessingEnabled)
      .SetMethod("setRenderTarget", &FilamentView::SetRenderTarget)
      .SetMethod("destroy", &FilamentView::Destroy);
}

FilamentView::FilamentView(std::shared_ptr<FilamentEngineState> state,
                           filament::View* view)
    : state_(std::move(state)), view_(view) {
  if (state_ && view_) {
    state_->views.insert(view_);
  }
}

FilamentView::~FilamentView() {
  if (attached_surface_) {
    attached_surface_->RemoveBoundView(this);
  }
  view_ = nullptr;
}

gin_helper::Handle<FilamentView> FilamentView::Create(
    v8::Isolate* isolate,
    std::shared_ptr<FilamentEngineState> state,
    filament::View* view) {
  v8::Local<v8::Object> wrapper;
  if (!GetConstructor(isolate)
           ->InstanceTemplate()
           ->NewInstance(isolate->GetCurrentContext())
           .ToLocal(&wrapper)) {
    return gin_helper::Handle<FilamentView>();
  }
  auto* obj = new FilamentView(std::move(state), view);
  obj->InitWith(isolate, wrapper);
  TagFilamentWrapper(isolate, wrapper, kTag);
  return gin_helper::Handle<FilamentView>(wrapper, obj);
}

void FilamentView::SetScene(v8::Local<v8::Value> scene_val) {
  filament::View* view = GetView();
  if (!view) {
    return;
  }
  if (scene_val.IsEmpty() || scene_val->IsNullOrUndefined()) {
    view->setScene(nullptr);
    return;
  }
  auto* scene = UnwrapFilamentObject<FilamentScene>(isolate(), scene_val,
                                                    FilamentScene::kTag);
  if (scene) {
    view->setScene(scene->GetScene());
  }
}

void FilamentView::SetCamera(v8::Local<v8::Value> camera_val) {
  filament::View* view = GetView();
  if (!view) {
    return;
  }
  if (camera_val.IsEmpty() || camera_val->IsNullOrUndefined()) {
    view->setCamera(nullptr);
    return;
  }
  auto* camera = UnwrapFilamentObject<FilamentCamera>(isolate(), camera_val,
                                                      FilamentCamera::kTag);
  if (camera) {
    view->setCamera(camera->GetCamera());
  }
}

void FilamentView::SetViewport(int32_t x,
                               int32_t y,
                               uint32_t width,
                               uint32_t height) {
  filament::View* view = GetView();
  if (!view) {
    return;
  }
  view->setViewport(filament::Viewport(x, y, width, height));
}

void FilamentView::SetPostProcessingEnabled(bool enabled) {
  filament::View* view = GetView();
  if (!view) {
    return;
  }
  view->setPostProcessingEnabled(enabled);
}

void FilamentView::SetRenderTarget(v8::Local<v8::Value> surface_val) {
  filament::View* view = GetView();
  if (!view) {
    return;
  }
  if (attached_surface_) {
    attached_surface_->RemoveBoundView(this);
    attached_surface_.reset();
  }
  if (surface_val.IsEmpty() || surface_val->IsNullOrUndefined()) {
    view->setRenderTarget(nullptr);
    return;
  }
  auto* surface = UnwrapFilamentObject<FilamentRenderSurface>(
      isolate(), surface_val, FilamentRenderSurface::kTag);
  if (surface) {
    attached_surface_ = surface->GetWeakPtr();
    surface->AddBoundView(this);
    view->setRenderTarget(surface->GetRenderTarget());
  }
}

void FilamentView::OnSurfaceRenderTargetChanged(
    filament::RenderTarget* target) {
  filament::View* view = GetView();
  if (view) {
    view->setRenderTarget(target);
  }
}

void FilamentView::Destroy() {
  if (attached_surface_) {
    attached_surface_->RemoveBoundView(this);
    attached_surface_.reset();
  }
  if (view_ && state_ && state_->engine) {
    if (state_->views.erase(view_) > 0) {
      state_->engine->destroy(view_);
    }
  }
  view_ = nullptr;
}

const char* FilamentView::GetTypeName() {
  return "FilamentView";
}

}  // namespace electron::api
