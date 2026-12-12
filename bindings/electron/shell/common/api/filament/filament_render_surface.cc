// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#include "shell/common/api/filament/filament_render_surface.h"

#include <algorithm>

#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wshadow"
#include <filament/Engine.h>
#include <filament/RenderTarget.h>
#include <filament/SwapChain.h>
#include <filament/Texture.h>
#pragma clang diagnostic pop

#include "base/logging.h"
#include "content/browser/compositor/image_transport_factory.h"  // nogncheck
#include "gpu/command_buffer/client/client_shared_image.h"
#include "gpu/command_buffer/client/shared_image_interface.h"
#include "shell/common/api/filament/filament_swapchain.h"
#include "shell/common/api/filament/filament_view.h"
#include "shell/common/gin_helper/error_thrower.h"
#include "shell/common/gin_helper/object_template_builder.h"
#include "ui/compositor/compositor.h"

namespace electron::api {

namespace {

// Safely obtain SharedImageInterface; returns nullptr when --disable-gpu is
// passed or GPU compositing is unavailable (avoiding null dereference).
gpu::SharedImageInterface* GetSharedImageInterface() {
  auto* factory = content::ImageTransportFactory::GetInstance();
  if (!factory) {
    return nullptr;
  }
  auto* context_factory = factory->GetContextFactory();
  if (!context_factory) {
    return nullptr;
  }
  auto context_provider =
      context_factory->SharedMainThreadRasterContextProvider();
  if (!context_provider) {
    return nullptr;
  }
  return context_provider->SharedImageInterface();
}

}  // namespace

void FilamentRenderSurface::BuildPrototype(
    v8::Isolate* isolate,
    v8::Local<v8::FunctionTemplate> prototype) {
  prototype->SetClassName(gin::StringToV8(isolate, "FilamentRenderSurface"));
  gin_helper::ObjectTemplateBuilder(isolate, prototype->PrototypeTemplate())
      .SetMethod("resize", &FilamentRenderSurface::Resize)
      .SetProperty("width", &FilamentRenderSurface::GetWidth)
      .SetProperty("height", &FilamentRenderSurface::GetHeight)
      .SetMethod("getSwapChain", &FilamentRenderSurface::GetSwapChainWrapped)
      .SetMethod("markFrameReady", &FilamentRenderSurface::MarkFrameReady)
      .SetMethod("destroy", &FilamentRenderSurface::Destroy);
}

FilamentRenderSurface::FilamentRenderSurface(
    std::shared_ptr<FilamentEngineState> state,
    uint32_t width,
    uint32_t height)
    : state_(std::move(state)), size_(width, height) {
  texture_layer_ = cc::TextureLayer::Create(this);
  texture_layer_->SetIsDrawable(true);
  texture_layer_->SetContentsOpaque(true);
  texture_layer_->SetBounds(size_);

  if (!InitializeGpuResources()) {
    LOG(ERROR)
        << "Failed to initialize GPU resources for FilamentRenderSurface";
  }
}

FilamentRenderSurface::~FilamentRenderSurface() {
  Destroy();
}

gin_helper::Handle<FilamentRenderSurface> FilamentRenderSurface::Create(
    v8::Isolate* isolate,
    std::shared_ptr<FilamentEngineState> state,
    uint32_t width,
    uint32_t height) {
  v8::Local<v8::Object> wrapper;
  if (!GetConstructor(isolate)
           ->InstanceTemplate()
           ->NewInstance(isolate->GetCurrentContext())
           .ToLocal(&wrapper)) {
    return gin_helper::Handle<FilamentRenderSurface>();
  }
  auto* obj = new FilamentRenderSurface(std::move(state), width, height);
  obj->InitWith(isolate, wrapper);
  TagFilamentWrapper(isolate, wrapper, kTag);
  return gin_helper::Handle<FilamentRenderSurface>(wrapper, obj);
}

bool FilamentRenderSurface::InitializeGpuResources() {
  filament::Engine* fil_engine = state_ ? state_->engine : nullptr;
  if (!fil_engine) {
    LOG(ERROR) << "Filament engine not available";
    return false;
  }

  // Optional SharedImage creation when Chromium GPU compositing is active.
  if (auto* sii = GetSharedImageInterface()) {
    shared_image_ = sii->CreateSharedImage(
        {viz::SinglePlaneFormat::kRGBA_8888,
         size_,
         gfx::ColorSpace::CreateSRGB(),
         kBottomLeft_GrSurfaceOrigin,
         kPremul_SkAlphaType,
         gpu::SHARED_IMAGE_USAGE_GLES2_WRITE |
             gpu::SHARED_IMAGE_USAGE_DISPLAY_READ,
         "FilamentRenderSurface"},
        gpu::kNullSurfaceHandle);
    if (shared_image_) {
      sync_token_ = sii->GenVerifiedSyncToken();
    }
  }

  swap_chain_ = fil_engine->createSwapChain(
      static_cast<uint32_t>(size_.width()),
      static_cast<uint32_t>(size_.height()));
  if (!swap_chain_) {
    LOG(ERROR) << "Failed to create Filament headless swap chain";
    ReleaseGpuResources();
    return false;
  }
  state_->swap_chains.insert(swap_chain_);

  filament_color_texture_ = filament::Texture::Builder()
      .width(size_.width())
      .height(size_.height())
      .levels(1)
      .usage(filament::Texture::Usage::COLOR_ATTACHMENT |
             filament::Texture::Usage::SAMPLEABLE |
             filament::Texture::Usage::BLIT_SRC)
      .format(filament::Texture::InternalFormat::RGBA8)
      .build(*fil_engine);
  if (!filament_color_texture_) {
    LOG(ERROR) << "Failed to create Filament color texture";
    ReleaseGpuResources();
    return false;
  }
  state_->textures.insert(filament_color_texture_);

  filament_depth_texture_ = filament::Texture::Builder()
      .width(size_.width())
      .height(size_.height())
      .levels(1)
      .usage(filament::Texture::Usage::DEPTH_ATTACHMENT)
      .format(filament::Texture::InternalFormat::DEPTH24)
      .build(*fil_engine);
  if (!filament_depth_texture_) {
    LOG(ERROR) << "Failed to create Filament depth texture";
    ReleaseGpuResources();
    return false;
  }
  state_->textures.insert(filament_depth_texture_);

  render_target_ = filament::RenderTarget::Builder()
      .texture(filament::RenderTarget::AttachmentPoint::COLOR0,
               filament_color_texture_)
      .texture(filament::RenderTarget::AttachmentPoint::DEPTH,
               filament_depth_texture_)
      .build(*fil_engine);
  if (!render_target_) {
    LOG(ERROR) << "Failed to create Filament RenderTarget";
    ReleaseGpuResources();
    return false;
  }
  state_->render_targets.insert(render_target_);

  return true;
}

void FilamentRenderSurface::ReleaseGpuResources() {
  for (auto& wrapper : swap_chain_wrappers_) {
    if (wrapper) {
      wrapper->Invalidate();
    }
  }
  swap_chain_wrappers_.clear();

  filament::RenderTarget* old_rt = render_target_;
  filament::Texture* old_color = filament_color_texture_;
  filament::Texture* old_depth = filament_depth_texture_;
  filament::SwapChain* old_sc = swap_chain_;

  render_target_ = nullptr;
  filament_color_texture_ = nullptr;
  filament_depth_texture_ = nullptr;
  swap_chain_ = nullptr;

  NotifyBoundViews();

  if (state_) {
    if (old_rt) state_->render_targets.erase(old_rt);
    if (old_color) state_->textures.erase(old_color);
    if (old_depth) state_->textures.erase(old_depth);
    if (old_sc) state_->swap_chains.erase(old_sc);
  }
  if (filament::Engine* fil_engine = state_ ? state_->engine : nullptr) {
    if (old_rt) fil_engine->destroy(old_rt);
    if (old_color) fil_engine->destroy(old_color);
    if (old_depth) fil_engine->destroy(old_depth);
    if (old_sc) fil_engine->destroy(old_sc);
  }

  if (shared_image_) {
    shared_image_->UpdateDestructionSyncToken(sync_token_);
    shared_image_ = nullptr;
  }
}

void FilamentRenderSurface::AddBoundView(FilamentView* view) {
  if (!view) {
    return;
  }
  bound_views_.push_back(view->GetWeakPtr());
}

void FilamentRenderSurface::RemoveBoundView(FilamentView* view) {
  std::erase_if(bound_views_, [view](const base::WeakPtr<FilamentView>& ptr) {
    return !ptr || ptr.get() == view;
  });
}

void FilamentRenderSurface::NotifyBoundViews() {
  filament::RenderTarget* target = GetRenderTarget();
  for (auto it = bound_views_.begin(); it != bound_views_.end();) {
    if (!*it) {
      it = bound_views_.erase(it);
    } else {
      (*it)->OnSurfaceRenderTargetChanged(target);
      ++it;
    }
  }
}

void FilamentRenderSurface::MarkFrameReady() {
  if (!shared_image_) {
    return;
  }
  if (auto* sii = GetSharedImageInterface()) {
    sync_token_ = sii->GenVerifiedSyncToken();
  }
  frame_ready_ = true;
  if (texture_layer_) {
    texture_layer_->SetNeedsDisplay();
  }
}

bool FilamentRenderSurface::PrepareTransferableResource(
    viz::TransferableResource* resource,
    viz::ReleaseCallback* release_callback) {
  if (!frame_ready_ || !shared_image_) {
    return false;
  }

  *resource = viz::TransferableResource::Make(
      shared_image_, viz::TransferableResource::ResourceSource::kCanvas,
      sync_token_);

  *release_callback = base::BindOnce(
      &FilamentRenderSurface::OnSharedImageReleased, shared_image_);

  frame_ready_ = false;
  return true;
}

// static
void FilamentRenderSurface::OnSharedImageReleased(
    scoped_refptr<gpu::ClientSharedImage> shared_image,
    const gpu::SyncToken& sync_token,
    bool lost) {
  if (shared_image) {
    shared_image->UpdateDestructionSyncToken(sync_token);
  }
}

v8::Local<v8::Value> FilamentRenderSurface::GetSwapChainWrapped(
    v8::Isolate* isolate) {
  filament::SwapChain* sc = GetSwapChain();
  if (!sc) {
    return v8::Null(isolate);
  }
  auto handle = FilamentSwapChain::Create(isolate, state_, sc,
                                          /*owned_by_surface=*/true);
  if (handle.IsEmpty()) {
    return v8::Null(isolate);
  }
  swap_chain_wrappers_.push_back(handle->GetWeakPtr());
  return handle.ToV8();
}

void FilamentRenderSurface::Resize(v8::Isolate* isolate,
                                   uint32_t width,
                                   uint32_t height) {
  if (width == 0 || height == 0) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Render surface dimensions must be > 0");
    return;
  }
  if (size_.width() == static_cast<int>(width) &&
      size_.height() == static_cast<int>(height)) {
    return;
  }

  ReleaseGpuResources();

  size_ = gfx::Size(width, height);
  InitializeGpuResources();
  NotifyBoundViews();

  if (texture_layer_) {
    texture_layer_->SetBounds(size_);
    texture_layer_->SetNeedsDisplay();
  }
}

void FilamentRenderSurface::Destroy() {
  if (texture_layer_) {
    texture_layer_->ClearTexture();
    texture_layer_->ClearClient();
    texture_layer_ = nullptr;
  }
  ReleaseGpuResources();
}

const char* FilamentRenderSurface::GetTypeName() {
  return "FilamentRenderSurface";
}

}  // namespace electron::api
