// Copyright (c) 2026 Electron contributors
// Use of this source code is governed by the MIT license that can be
// found in the LICENSE file.

#include "shell/common/api/filament/filament_platform_linux.h"

#include "base/compiler_specific.h"
#include "ui/gfx/x/connection.h"
#include "ui/gfx/x/xlib_support.h"
#include "ui/ozone/public/ozone_platform.h"

// Xlib for child window creation (must come after Chromium X11 headers)
#include <X11/Xlib.h>

namespace electron::api {

bool IsRunningOnX11() {
  return ui::OzonePlatform::GetPlatformNameForTest() == "x11";
}

uint32_t CreateFilamentChildWindow(uint32_t parent_xid,
                                   int x,
                                   int y,
                                   unsigned int width,
                                   unsigned int height) {
  if (!IsRunningOnX11() || width == 0 || height == 0) {
    return 0;
  }

  auto* connection = x11::Connection::Get();
  if (!connection) {
    return 0;
  }

  Display* display = connection->GetXlibDisplay().display();
  if (!display) {
    return 0;
  }

  UNSAFE_BUFFERS({
    int screen = DefaultScreen(display);
    Window root = RootWindow(display, screen);
    Window parent = parent_xid ? static_cast<Window>(parent_xid) : root;

    Window child = XCreateSimpleWindow(
        display, parent, x, y, width, height, 0,
        BlackPixel(display, screen), BlackPixel(display, screen));

    if (!child) {
      return 0;
    }

    XMapRaised(display, child);
    XFlush(display);
    return static_cast<uint32_t>(child);
  });
}

void MoveResizeFilamentChildWindow(uint32_t child_xid,
                                   int x,
                                   int y,
                                   unsigned int width,
                                   unsigned int height) {
  if (!child_xid || !IsRunningOnX11() || width == 0 || height == 0) {
    return;
  }
  auto* connection = x11::Connection::Get();
  if (!connection) {
    return;
  }
  Display* display = connection->GetXlibDisplay().display();
  if (!display) {
    return;
  }
  XMoveResizeWindow(display, static_cast<Window>(child_xid), x, y, width,
                    height);
  XFlush(display);
}

void SetFilamentChildWindowVisible(uint32_t child_xid, bool visible) {
  if (!child_xid || !IsRunningOnX11()) {
    return;
  }
  auto* connection = x11::Connection::Get();
  if (!connection) {
    return;
  }
  Display* display = connection->GetXlibDisplay().display();
  if (!display) {
    return;
  }
  if (visible) {
    XMapRaised(display, static_cast<Window>(child_xid));
  } else {
    XUnmapWindow(display, static_cast<Window>(child_xid));
  }
  XFlush(display);
}

void DestroyFilamentChildWindow(uint32_t child_xid) {
  if (!child_xid || !IsRunningOnX11()) {
    return;
  }
  auto* connection = x11::Connection::Get();
  if (!connection) {
    return;
  }
  Display* display = connection->GetXlibDisplay().display();
  if (!display) {
    return;
  }
  XDestroyWindow(display, static_cast<Window>(child_xid));
  XFlush(display);
}

}  // namespace electron::api
