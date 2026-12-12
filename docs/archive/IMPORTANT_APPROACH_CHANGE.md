# ⚠️ IMPORTANT: Integration Approach Changed

**Date**: April 15, 2026
**Change**: Reference Filament, don't copy files
**Reason**: Better maintainability and version control

## What Changed

### ❌ Old Approach (Don't Use)

```bash
# BAD: Copying files
cp -r ../filament/install/include/* electron/third_party/filament/include/
cp -r ../filament/install/lib/* electron/third_party/filament/lib/
```

**Problems**:
- Difficult to update Filament
- No version control
- Duplicated files
- Manual synchronization

### ✅ New Approach (Use This)

```bash
# GOOD: Reference external build
export FILAMENT_DIR=/path/to/filament
# Electron BUILD.gn references $FILAMENT_DIR/install/
```

**Benefits**:
- Easy to update Filament (`git pull`)
- Version controlled
- No file duplication
- Automatic synchronization

## Quick Migration

If you followed the old documentation:

```bash
# 1. Remove copied files
cd electron/third_party/filament
rm -rf include/ lib/

# 2. Set environment variable
export FILAMENT_DIR=/path/to/filament

# 3. Rebuild Electron
cd ../..
e build
```

## Updated Files

The following files have been updated to reflect the new approach:

1. ✅ `electron/third_party/filament/BUILD.gn` - Now references external Filament
2. ✅ `electron/third_party/filament/README.md` - Updated instructions
3. ✅ `FILAMENT_INTEGRATION_APPROACH.md` - Complete explanation

## Recommended Setup

### For Development

```bash
# Directory structure
workspace/
├── electron/
└── filament/

# Set environment variable
export FILAMENT_DIR=$(pwd)/filament

# Build Filament
cd filament
./build-for-electron.sh

# Build Electron (automatically finds Filament)
cd ../electron
e build
```

### For Production

```bash
# Use git submodule
cd electron/third_party
git submodule add https://github.com/google/filament.git filament-src

# Build Filament
cd filament-src
./build-for-electron.sh

# Build Electron
cd ../..
e build
```

## How It Works

The updated `BUILD.gn` file:

```gn
# Tries multiple approaches to find Filament
declare_args() {
  filament_dir = ""
}

if (filament_dir == "") {
  # 1. Try environment variable
  filament_dir = getenv("FILAMENT_DIR")

  # 2. Fall back to sibling directory
  if (filament_dir == "") {
    filament_dir = "//../../filament"
  }
}

# Reference Filament's install directory
filament_install_dir = "$filament_dir/install"

config("filament_config") {
  include_dirs = [
    "$filament_install_dir/include",
  ]
}
```

## Updating Filament

With the new approach, updating is easy:

```bash
cd $FILAMENT_DIR
git pull
./build-for-electron.sh

# Electron automatically picks up changes
cd /path/to/electron
e build
```

## Documentation

For complete details, see:
- [FILAMENT_INTEGRATION_APPROACH.md](../FILAMENT_INTEGRATION_APPROACH.md) - Full explanation
- [electron/third_party/filament/README.md](../../bindings/electron/third_party/filament/README.md) - Setup instructions

## Why This Matters

This change makes the integration:
- ✅ **Maintainable**: Easy to update Filament
- ✅ **Flexible**: Can switch Filament versions
- ✅ **Standard**: Follows best practices
- ✅ **Trackable**: Version control for Filament
- ✅ **Clean**: No file duplication

## Action Required

If you're continuing this integration:

1. **Don't copy files** - Use references instead
2. **Set FILAMENT_DIR** - Or use sibling directory
3. **Read** [FILAMENT_INTEGRATION_APPROACH.md](../FILAMENT_INTEGRATION_APPROACH.md)
4. **Update** any scripts that copy files

---

**Thank you for catching this!** This is a much better approach for long-term maintainability.
