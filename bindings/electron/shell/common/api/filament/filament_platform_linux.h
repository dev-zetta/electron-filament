// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#ifndef ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_PLATFORM_LINUX_H_
#define ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_PLATFORM_LINUX_H_

#include <stdint.h>

namespace electron::api {

// Returns true when Chromium/Ozone is running on X11 (as opposed to Wayland).
bool IsRunningOnX11();

// Create a child X11 window for Filament rendering (avoids compositor conflict).
// Returns 0 on failure or when not running on X11.
uint32_t CreateFilamentChildWindow(uint32_t parent_xid,
                                   int x,
                                   int y,
                                   unsigned int width,
                                   unsigned int height);

// Reposition and resize an existing child X11 window.
void MoveResizeFilamentChildWindow(uint32_t child_xid,
                                   int x,
                                   int y,
                                   unsigned int width,
                                   unsigned int height);

// Show (map raised) or hide (unmap) an existing child X11 window.
void SetFilamentChildWindowVisible(uint32_t child_xid, bool visible);

// Destroy a child X11 window previously created by CreateFilamentChildWindow.
void DestroyFilamentChildWindow(uint32_t child_xid);

}  // namespace electron::api

#endif  // ELECTRON_SHELL_COMMON_API_FILAMENT_FILAMENT_PLATFORM_LINUX_H_
