#!/bin/bash
# Check Filament Build Dependencies for Fedora Linux

echo "=============================================="
echo "Filament Build Dependencies Checker (Fedora)"
echo "=============================================="
echo ""

MISSING_DEPS=()

# Check Clang
if command -v clang &> /dev/null && command -v clang++ &> /dev/null; then
    CLANG_VERSION=$(clang --version 2>&1 | head -n1)
    echo "✓ Clang: $CLANG_VERSION"
else
    echo "✗ Clang: NOT FOUND"
    MISSING_DEPS+=("clang")
fi

# Check CMake
if command -v cmake &> /dev/null; then
    CMAKE_VERSION=$(cmake --version 2>&1 | head -n1)
    echo "✓ CMake: $CMAKE_VERSION"
else
    echo "✗ CMake: NOT FOUND"
    MISSING_DEPS+=("cmake")
fi

# Check Ninja
if command -v ninja &> /dev/null; then
    NINJA_VERSION=$(ninja --version 2>&1)
    echo "✓ Ninja: $NINJA_VERSION"
else
    echo "✗ Ninja: NOT FOUND"
    MISSING_DEPS+=("ninja-build")
fi

# Check libc++ (Fedora packages)
if rpm -qa | grep -q "libcxx-devel"; then
    echo "✓ libc++-devel: INSTALLED"
else
    echo "✗ libc++-devel: NOT FOUND"
    MISSING_DEPS+=("libcxx-devel")
fi

if rpm -qa | grep -q "libcxx-static"; then
    echo "✓ libc++-static: INSTALLED"
else
    echo "✗ libc++-static: NOT FOUND"
    MISSING_DEPS+=("libcxx-static")
fi

if rpm -qa | grep -q "libcxxabi-static"; then
    echo "✓ libc++abi-static: INSTALLED"
else
    echo "✗ libc++abi-static: NOT FOUND"
    MISSING_DEPS+=("libcxxabi-static")
fi

# Check other dependencies
if rpm -qa | grep -q "mesa-libGLU-devel"; then
    echo "✓ mesa-libGLU-devel: INSTALLED"
else
    echo "✗ mesa-libGLU-devel: NOT FOUND"
    MISSING_DEPS+=("mesa-libGLU-devel")
fi

if rpm -qa | grep -q "libXi-devel"; then
    echo "✓ libXi-devel: INSTALLED"
else
    echo "✗ libXi-devel: NOT FOUND"
    MISSING_DEPS+=("libXi-devel")
fi

if rpm -qa | grep -q "libXcomposite-devel"; then
    echo "✓ libXcomposite-devel: INSTALLED"
else
    echo "✗ libXcomposite-devel: NOT FOUND"
    MISSING_DEPS+=("libXcomposite-devel")
fi

if rpm -qa | grep -q "libXxf86vm-devel"; then
    echo "✓ libXxf86vm-devel: INSTALLED"
else
    echo "✗ libXxf86vm-devel: NOT FOUND"
    MISSING_DEPS+=("libXxf86vm-devel")
fi

echo ""
echo "=============================================="

if [ ${#MISSING_DEPS[@]} -eq 0 ]; then
    echo "✓ All dependencies satisfied!"
    echo ""
    echo "You can now build Filament:"
    echo "  ./scripts/build-filament.sh"
    exit 0
else
    echo "✗ Missing ${#MISSING_DEPS[@]} dependencies"
    echo ""
    echo "Install missing dependencies with:"
    echo "  sudo dnf install -y ${MISSING_DEPS[*]}"
    echo ""
    echo "After installation, run this script again to verify."
    exit 1
fi
