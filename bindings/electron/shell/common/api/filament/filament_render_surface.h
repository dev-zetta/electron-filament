// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#ifndef ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_RENDER_SURFACE_H_
#define ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_RENDER_SURFACE_H_

#include <memory>
#include <vector>

#include "base/memory/weak_ptr.h"
#include "cc/layers/texture_layer.h"
#include "cc/layers/texture_layer_client.h"
#include "components/viz/common/resources/release_callback.h"
#include "components/viz/common/resources/transferable_resource.h"
#include "shell/common/gin_helper/handle.h"
#include "gpu/command_buffer/client/client_shared_image.h"
#include "shell/common/api/filament/filament_wrapper_utils.h"
#include "shell/common/gin_helper/wrappable.h"
#include "ui/gfx/geometry/size.h"

namespace filament {
class Engine;
class RenderTarget;
class SwapChain;
class Texture;
}  // namespace filament

namespace electron::api {

class FilamentSwapChain;
class FilamentView;

class FilamentRenderSurface
    : public gin_helper::Wrappable<FilamentRenderSurface>,
      public cc::TextureLayerClient {
 public:
  static constexpr FilamentWrapperTag kTag = FilamentWrapperTag::kRenderSurface;

  static gin_helper::Handle<FilamentRenderSurface> Create(
      v8::Isolate* isolate,
      std::shared_ptr<FilamentEngineState> state,
      uint32_t width,
      uint32_t height);

  FilamentRenderSurface(const FilamentRenderSurface&) = delete;
  FilamentRenderSurface& operator=(const FilamentRenderSurface&) = delete;
  static void BuildPrototype(v8::Isolate* isolate,
                             v8::Local<v8::FunctionTemplate> prototype);
  const char* GetTypeName();

  // cc::TextureLayerClient
  bool PrepareTransferableResource(
      viz::TransferableResource* resource,
      viz::ReleaseCallback* release_callback) override;

  // JavaScript API
  void Resize(v8::Isolate* isolate, uint32_t width, uint32_t height);
  uint32_t GetWidth() const { return size_.width(); }
  uint32_t GetHeight() const { return size_.height(); }
  v8::Local<v8::Value> GetSwapChainWrapped(v8::Isolate* isolate);
  void MarkFrameReady();
  void Destroy();

  void AddBoundView(FilamentView* view);
  void RemoveBoundView(FilamentView* view);

  base::WeakPtr<FilamentRenderSurface> GetWeakPtr() {
    return weak_factory_.GetWeakPtr();
  }

  cc::TextureLayer* GetTextureLayer() const { return texture_layer_.get(); }
  filament::SwapChain* GetSwapChain() const {
    return (state_ && state_->engine) ? swap_chain_ : nullptr;
  }
  filament::RenderTarget* GetRenderTarget() const {
    return (state_ && state_->engine) ? render_target_ : nullptr;
  }

 protected:
  FilamentRenderSurface(std::shared_ptr<FilamentEngineState> state,
                        uint32_t width,
                        uint32_t height);
  ~FilamentRenderSurface() override;

 private:
  bool InitializeGpuResources();
  void ReleaseGpuResources(bool invalidate_wrappers = true);
  void NotifyBoundViews();

  static void OnSharedImageReleased(
      scoped_refptr<gpu::ClientSharedImage> shared_image,
      const gpu::SyncToken& sync_token,
      bool lost);

  std::shared_ptr<FilamentEngineState> state_;
  gfx::Size size_;

  scoped_refptr<gpu::ClientSharedImage> shared_image_;
  gpu::SyncToken sync_token_;
  scoped_refptr<cc::TextureLayer> texture_layer_;
  bool frame_ready_ = false;

  filament::Texture* filament_color_texture_ = nullptr;
  filament::Texture* filament_depth_texture_ = nullptr;
  filament::RenderTarget* render_target_ = nullptr;
  filament::SwapChain* swap_chain_ = nullptr;

  std::vector<base::WeakPtr<FilamentSwapChain>> swap_chain_wrappers_;
  std::vector<base::WeakPtr<FilamentView>> bound_views_;
  base::WeakPtrFactory<FilamentRenderSurface> weak_factory_{this};
};

}  // namespace electron::api

namespace gin {
template <>
struct Converter<electron::api::FilamentRenderSurface*> {
  static v8::Local<v8::Value> ToV8(
      v8::Isolate* isolate,
      electron::api::FilamentRenderSurface* val) {
    return val ? val->GetWrapper() : v8::Null(isolate).As<v8::Value>();
  }
  static bool FromV8(v8::Isolate* isolate,
                     v8::Local<v8::Value> val,
                     electron::api::FilamentRenderSurface** out) {
    *out = electron::api::UnwrapFilamentObject<
        electron::api::FilamentRenderSurface>(
        isolate, val, electron::api::FilamentRenderSurface::kTag);
    return *out != nullptr;
  }
};
}  // namespace gin

#endif  // ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_RENDER_SURFACE_H_
