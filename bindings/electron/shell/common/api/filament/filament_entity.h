// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#ifndef ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_ENTITY_H_
#define ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_ENTITY_H_

#include <memory>
#include <string>

#include <utils/Entity.h>

#include "shell/common/gin_helper/handle.h"
#include "shell/common/api/filament/filament_wrapper_utils.h"
#include "shell/common/gin_helper/wrappable.h"

namespace electron::api {

class FilamentEntity : public gin_helper::Wrappable<FilamentEntity> {
 public:
  static constexpr FilamentWrapperTag kTag = FilamentWrapperTag::kEntity;

  static gin_helper::Handle<FilamentEntity> Create(
      v8::Isolate* isolate,
      std::shared_ptr<FilamentEngineState> state);
  static void BuildPrototype(v8::Isolate* isolate,
                             v8::Local<v8::FunctionTemplate> prototype);
  const char* GetTypeName();

  void SetUserData(const std::string& user_data);
  uint32_t GetId() const { return entity_.getId(); }

  utils::Entity GetEntity() const { return entity_; }

 protected:
  explicit FilamentEntity(std::shared_ptr<FilamentEngineState> state);
  ~FilamentEntity() override;

 private:
  std::shared_ptr<FilamentEngineState> state_;
  utils::Entity entity_;
  std::string user_data_;
};

}  // namespace electron::api

#endif  // ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_ENTITY_H_
