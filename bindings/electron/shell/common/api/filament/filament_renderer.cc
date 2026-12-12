// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#include "shell/common/api/filament/filament_renderer.h"

#include <cstdlib>

#include <backend/PixelBufferDescriptor.h>
#include <filament/Engine.h>
#include <filament/RenderTarget.h>
#include <filament/Renderer.h>

#include "base/compiler_specific.h"
#include "base/functional/bind.h"
#include "base/numerics/checked_math.h"
#include "base/task/sequenced_task_runner.h"
#include "shell/common/gin_helper/cleaned_up_at_exit.h"
#include "shell/common/api/filament/filament_render_surface.h"
#include "shell/common/api/filament/filament_swapchain.h"
#include "shell/common/api/filament/filament_view.h"
#include "shell/common/gin_helper/error_thrower.h"
#include "shell/common/gin_helper/object_template_builder.h"

namespace electron::api {

// static
void FilamentRenderer::BuildPrototype(
    v8::Isolate* isolate,
    v8::Local<v8::FunctionTemplate> prototype) {
  prototype->SetClassName(gin::StringToV8(isolate, "FilamentRenderer"));
  gin_helper::ObjectTemplateBuilder(isolate, prototype->PrototypeTemplate())
      .SetMethod("beginFrame", &FilamentRenderer::BeginFrame)
      .SetMethod("render", &FilamentRenderer::Render)
      .SetMethod("endFrame", &FilamentRenderer::EndFrame)
      .SetMethod("setClearOptions", &FilamentRenderer::SetClearOptions)
      .SetMethod("renderStandaloneView",
                 &FilamentRenderer::RenderStandaloneView)
      .SetMethod("readPixels", &FilamentRenderer::ReadPixels)
      .SetMethod("readPixelsFromRenderTarget",
                 &FilamentRenderer::ReadPixelsFromRenderTarget)
      .SetMethod("destroy", &FilamentRenderer::Destroy);
}

FilamentRenderer::FilamentRenderer(std::shared_ptr<FilamentEngineState> state,
                                   filament::Renderer* renderer)
    : state_(std::move(state)), renderer_(renderer) {
  if (state_ && renderer_) {
    state_->renderers.insert(renderer_);
  }
}

FilamentRenderer::~FilamentRenderer() {
  renderer_ = nullptr;
}

gin_helper::Handle<FilamentRenderer> FilamentRenderer::Create(
    v8::Isolate* isolate,
    std::shared_ptr<FilamentEngineState> state,
    filament::Renderer* renderer) {
  v8::Local<v8::Object> wrapper;
  if (!GetConstructor(isolate)
           ->InstanceTemplate()
           ->NewInstance(isolate->GetCurrentContext())
           .ToLocal(&wrapper)) {
    return gin_helper::Handle<FilamentRenderer>();
  }
  auto* obj = new FilamentRenderer(std::move(state), renderer);
  obj->InitWith(isolate, wrapper);
  TagFilamentWrapper(isolate, wrapper, kTag);
  return gin_helper::Handle<FilamentRenderer>(wrapper, obj);
}

bool FilamentRenderer::BeginFrame(gin::Arguments* args) {
  filament::Renderer* renderer = GetRenderer();
  if (!renderer) {
    return false;
  }
  FilamentSwapChain* swapchain = nullptr;
  if (!args->GetNext(&swapchain) || !swapchain || !swapchain->GetSwapChain()) {
    return false;
  }
  uint64_t vsync_ns = 0;
  double vsync_arg = 0.0;
  if (args->GetNext(&vsync_arg) && vsync_arg > 0.0) {
    vsync_ns = static_cast<uint64_t>(vsync_arg);
  }
  in_frame_ = renderer->beginFrame(swapchain->GetSwapChain(), vsync_ns);
  return in_frame_;
}

void FilamentRenderer::Render(FilamentView* view) {
  filament::Renderer* renderer = GetRenderer();
  if (!renderer || !in_frame_ || !view || !view->GetView()) {
    return;
  }
  renderer->render(view->GetView());
}

void FilamentRenderer::EndFrame() {
  filament::Renderer* renderer = GetRenderer();
  if (!renderer || !in_frame_) {
    return;
  }
  in_frame_ = false;
  renderer->endFrame();
}

void FilamentRenderer::SetClearOptions(bool clear,
                                       float r,
                                       float g,
                                       float b,
                                       float a) {
  filament::Renderer* renderer = GetRenderer();
  if (!renderer) {
    return;
  }
  filament::Renderer::ClearOptions opts;
  opts.clearColor = {r, g, b, a};
  opts.clear = clear;
  opts.discard = true;
  renderer->setClearOptions(opts);
}

void FilamentRenderer::RenderStandaloneView(FilamentView* view) {
  filament::Renderer* renderer = GetRenderer();
  if (!renderer || in_frame_ || !view || !view->GetView()) {
    return;
  }
  renderer->renderStandaloneView(view->GetView());
}

void FilamentRenderer::EnqueueReadPixels(v8::Isolate* isolate,
                                         filament::RenderTarget* target,
                                         uint32_t x,
                                         uint32_t y,
                                         uint32_t width,
                                         uint32_t height,
                                         v8::Local<v8::Function> callback,
                                         v8::Local<v8::Value> dest_buffer) {
  filament::Renderer* renderer = GetRenderer();
  if (!renderer) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Renderer or Engine has been destroyed");
    return;
  }
  if (!in_frame_) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "readPixels must be called between beginFrame() and endFrame()");
    return;
  }
  if (width == 0 || height == 0) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "readPixels width and height must be > 0");
    return;
  }

  // Checked 64-bit multiplication prevents 32-bit width*height*4 heap overflow.
  base::CheckedNumeric<size_t> checked_size = width;
  checked_size *= height;
  checked_size *= 4;
  size_t size = 0;
  if (!checked_size.AssignIfValid(&size) || size == 0) {
    gin_helper::ErrorThrower(isolate).ThrowRangeError(
        "readPixels dimensions overflow buffer size");
    return;
  }

  // Zero-allocation fast path when caller supplies a pre-allocated ring-buffer
  // TypedArray or ArrayBuffer; otherwise allocate a fresh V8 BackingStore.
  std::unique_ptr<v8::BackingStore> owned_store;
  std::shared_ptr<v8::BackingStore> shared_store;
  v8::Local<v8::Value> reused_js_view;
  void* buf = nullptr;

  if (!dest_buffer.IsEmpty() && !dest_buffer->IsNullOrUndefined()) {
    if (!dest_buffer->IsArrayBufferView() && !dest_buffer->IsArrayBuffer()) {
      gin_helper::ErrorThrower(isolate).ThrowTypeError(
          "readPixels target buffer must be a TypedArray or ArrayBuffer");
      return;
    }
    v8::Local<v8::ArrayBufferBase> ab;
    size_t byte_offset = 0;
    size_t byte_length = 0;
    if (dest_buffer->IsArrayBufferView()) {
      auto view = dest_buffer.As<v8::ArrayBufferView>();
      ab = view->GetBuffer();
      byte_offset = view->ByteOffset();
      byte_length = view->ByteLength();
    } else {
      ab = dest_buffer.As<v8::ArrayBuffer>();
      byte_length = ab->ByteLength();
    }
    if (ab->WasDetached() || byte_length < size) {
      gin_helper::ErrorThrower(isolate).ThrowRangeError(
          "readPixels target buffer is detached or smaller than width*height*4");
      return;
    }
    shared_store = ab->GetBackingStore();
    if (!shared_store || !shared_store->Data()) {
      gin_helper::ErrorThrower(isolate).ThrowError(
          "Invalid target ArrayBuffer backing store");
      return;
    }
    UNSAFE_BUFFERS({
      buf = static_cast<uint8_t*>(shared_store->Data()) + byte_offset;
    });
    reused_js_view = dest_buffer;
  } else {
    owned_store = v8::ArrayBuffer::NewBackingStore(isolate, size);
    if (!owned_store || !owned_store->Data()) {
      gin_helper::ErrorThrower(isolate).ThrowError(
          "Out of memory allocating V8 BackingStore for readPixels");
      return;
    }
    buf = owned_store->Data();
  }

  // Keep V8 Global handles strictly on the JS thread; store the thread-safe
  // BackingStore separately so it frees safely even if PostTask fails at exit.
  struct JsReadbackState {
    JsReadbackState(v8::Isolate* iso,
                    v8::Local<v8::Context> ctx,
                    v8::Local<v8::Function> fn,
                    v8::Local<v8::Value> view)
        : isolate(iso), context(iso, ctx), callback(iso, fn) {
      if (!view.IsEmpty()) {
        reused_view.Reset(iso, view);
      }
    }
    v8::Isolate* isolate;
    v8::Global<v8::Context> context;
    v8::Global<v8::Function> callback;
    v8::Global<v8::Value> reused_view;
  };

  auto js_state = std::make_unique<JsReadbackState>(
      isolate, isolate->GetCurrentContext(), callback, reused_js_view);

  struct DriverContext {
    scoped_refptr<base::SequencedTaskRunner> runner;
    base::WeakPtr<FilamentRenderer> weak_renderer;
    std::unique_ptr<JsReadbackState> js_state;
    std::unique_ptr<v8::BackingStore> owned_store;
    std::shared_ptr<v8::BackingStore> shared_store;
    uint32_t width;
    uint32_t height;
  };

  auto* ctx = new DriverContext{base::SequencedTaskRunner::GetCurrentDefault(),
                                weak_factory_.GetWeakPtr(),
                                std::move(js_state),
                                std::move(owned_store),
                                std::move(shared_store),
                                width,
                                height};

  auto release_cb = [](void* /*buffer*/, size_t sz, void* user) {
    auto* c = static_cast<DriverContext*>(user);
    auto runner = c->runner;
    runner->PostTask(
        FROM_HERE,
        base::BindOnce(
            [](base::WeakPtr<FilamentRenderer> weak_self,
               std::unique_ptr<JsReadbackState> state,
               std::unique_ptr<v8::BackingStore> owned,
               std::shared_ptr<v8::BackingStore> /*shared*/,
               size_t byte_len, uint32_t w, uint32_t h) {
              if (!weak_self ||
                  gin_helper::CleanedUpAtExit::DidStartCleanup()) {
                return;
              }
              v8::Isolate* iso = state->isolate;
              v8::HandleScope handle_scope(iso);
              v8::Local<v8::Context> context = state->context.Get(iso);
              if (context.IsEmpty()) {
                return;
              }
              v8::Context::Scope context_scope(context);

              v8::Local<v8::Value> out_buf;
              if (!state->reused_view.IsEmpty()) {
                out_buf = state->reused_view.Get(iso);
              } else {
                v8::Local<v8::ArrayBuffer> ab =
                    v8::ArrayBuffer::New(iso, std::move(owned));
                out_buf = v8::Uint8ClampedArray::New(ab, 0, byte_len);
              }

              v8::Local<v8::Value> cb_args[] = {
                  out_buf, v8::Integer::NewFromUnsigned(iso, w),
                  v8::Integer::NewFromUnsigned(iso, h)};
              std::ignore = state->callback.Get(iso)->Call(
                  context, v8::Undefined(iso), 3, cb_args);
            },
            c->weak_renderer, std::move(c->js_state), std::move(c->owned_store),
            std::move(c->shared_store), sz, c->width, c->height));
    delete c;
  };

  filament::backend::PixelBufferDescriptor desc(
      buf, size, filament::backend::PixelDataFormat::RGBA,
      filament::backend::PixelDataType::UBYTE, 1, 0, 0, 0, release_cb, ctx);

  if (target) {
    renderer->readPixels(target, x, y, width, height, std::move(desc));
  } else {
    renderer->readPixels(x, y, width, height, std::move(desc));
  }
}

void FilamentRenderer::ReadPixels(gin::Arguments* args) {
  v8::Isolate* isolate = args->isolate();
  uint32_t x = 0, y = 0, width = 0, height = 0;
  v8::Local<v8::Function> callback;
  if (!args->GetNext(&x) || !args->GetNext(&y) || !args->GetNext(&width) ||
      !args->GetNext(&height) || !args->GetNext(&callback)) {
    gin_helper::ErrorThrower(isolate).ThrowTypeError(
        "readPixels requires (x, y, width, height, callback[, targetBuffer])");
    return;
  }
  v8::Local<v8::Value> dest_buffer;
  args->GetNext(&dest_buffer);
  EnqueueReadPixels(isolate, nullptr, x, y, width, height, callback,
                    dest_buffer);
}

void FilamentRenderer::ReadPixelsFromRenderTarget(gin::Arguments* args) {
  v8::Isolate* isolate = args->isolate();
  FilamentRenderSurface* surface = nullptr;
  uint32_t x = 0, y = 0, width = 0, height = 0;
  v8::Local<v8::Function> callback;
  if (!args->GetNext(&surface) || !surface || !surface->GetRenderTarget()) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Invalid or destroyed FilamentRenderSurface");
    return;
  }
  if (!args->GetNext(&x) || !args->GetNext(&y) || !args->GetNext(&width) ||
      !args->GetNext(&height) || !args->GetNext(&callback)) {
    gin_helper::ErrorThrower(isolate).ThrowTypeError(
        "readPixelsFromRenderTarget requires (surface, x, y, width, height, "
        "callback[, targetBuffer])");
    return;
  }
  v8::Local<v8::Value> dest_buffer;
  args->GetNext(&dest_buffer);
  EnqueueReadPixels(isolate, surface->GetRenderTarget(), x, y, width, height,
                    callback, dest_buffer);
}

void FilamentRenderer::Destroy() {
  weak_factory_.InvalidateWeakPtrs();
  in_frame_ = false;
  if (renderer_ && state_ && state_->engine) {
    if (state_->renderers.erase(renderer_) > 0) {
      state_->engine->destroy(renderer_);
    }
  }
  renderer_ = nullptr;
}

const char* FilamentRenderer::GetTypeName() {
  return "FilamentRenderer";
}

}  // namespace electron::api
