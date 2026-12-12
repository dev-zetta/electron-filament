# Filament Integration Approach - Reference, Don't Copy

**Updated**: April 15, 2026
**Issue**: Original approach copied Filament files, making updates difficult
**Solution**: Reference Filament from its original location

## Problem with Original Approach

The initial documentation suggested copying Filament headers and libraries to `electron/third_party/filament/`:

```bash
# ❌ BAD: Copying files
cp -r ../filament/install/include/* third_party/filament/include/
cp -r ../filament/install/lib/* third_party/filament/lib/
```

**Problems**:
- ❌ Difficult to track Filament updates
- ❌ No version control for Filament
- ❌ Duplicated files
- ❌ Manual sync required
- ❌ Can't easily switch Filament versions

## Better Approach: Reference External Build

Instead, we reference Filament from its build location:

```bash
# ✅ GOOD: Reference external build
export FILAMENT_DIR=/path/to/filament
# Build references $FILAMENT_DIR/install/
```

## Implementation Options

### Option 1: Environment Variable (Recommended for Development)

**Setup**:
```bash
# Set environment variable
export FILAMENT_DIR=/path/to/filament

# Or add to your shell profile
echo 'export FILAMENT_DIR=/path/to/filament' >> ~/.bashrc
```

**Electron BUILD.gn**:
```gn
# Automatically uses FILAMENT_DIR environment variable
filament_dir = getenv("FILAMENT_DIR")
```

**Pros**:
- ✅ Easy to switch Filament versions
- ✅ No file copying
- ✅ Works with any Filament location
- ✅ Good for development

**Cons**:
- ⚠️ Requires environment variable
- ⚠️ Different developers might have different paths

---

### Option 2: Git Submodule (Recommended for Production)

**Setup**:
```bash
cd electron/third_party
git submodule add https://github.com/google/filament.git filament-src
git submodule update --init --recursive
```

**Directory structure**:
```
electron/
├── third_party/
│   ├── filament/           # Integration (BUILD.gn, patches)
│   └── filament-src/       # Actual Filament repo (submodule)
│       ├── CMakeLists.txt
│       ├── filament/
│       └── out/electron-release/  # Build output
```

**Electron BUILD.gn**:
```gn
filament_dir = "//third_party/filament-src"
```

**Pros**:
- ✅ Version controlled
- ✅ Easy to update (`git submodule update`)
- ✅ Consistent across developers
- ✅ Can pin to specific Filament version
- ✅ Standard Git workflow

**Cons**:
- ⚠️ Adds submodule complexity
- ⚠️ Larger repository size

---

### Option 3: Electron DEPS File (Electron Standard)

**Setup**:

Add to `electron/DEPS`:
```python
vars = {
  'filament_version': 'v1.71.0',  # Or specific commit
}

deps = {
  'src/third_party/filament': {
    'url': 'https://github.com/google/filament.git@{filament_version}',
  },
}
```

**Sync**:
```bash
cd electron
gclient sync
```

**Pros**:
- ✅ Electron's standard approach
- ✅ Automatic syncing
- ✅ Version controlled
- ✅ Consistent with other Electron dependencies

**Cons**:
- ⚠️ Requires gclient
- ⚠️ More complex setup

---

### Option 4: Sibling Directory (Simple Development)

**Setup**:
```
workspace/
├── electron/
└── filament/
```

**Electron BUILD.gn**:
```gn
# Default to sibling directory
filament_dir = "//../../filament"
```

**Pros**:
- ✅ Simple setup
- ✅ No environment variables needed
- ✅ Easy to update Filament

**Cons**:
- ⚠️ Assumes specific directory structure
- ⚠️ Not portable

---

## Recommended Approach

### For Development: Environment Variable + Sibling Directory

```bash
# Directory structure
workspace/
├── electron/
└── filament/

# Set environment variable (optional, has fallback)
export FILAMENT_DIR=$(pwd)/filament

# Build Filament
cd filament
./build-for-electron.sh

# Build Electron (automatically finds Filament)
cd ../electron
e build
```

### For Production: Git Submodule

```bash
# Add Filament as submodule
cd electron/third_party
git submodule add https://github.com/google/filament.git filament-src

# Build Filament
cd filament-src
../filament/build-for-electron.sh

# Build Electron
cd ../..
e build
```

## Updated BUILD.gn

The BUILD.gn now supports multiple approaches:

```gn
declare_args() {
  # Path to Filament directory
  filament_dir = ""
}

# Determine Filament directory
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
    "$filament_install_dir/include/filament",
  ]
}
```

## Building Filament

Regardless of approach, Filament is built in its own directory:

```bash
cd /path/to/filament

# Build for Electron
./build-for-electron.sh

# Output goes to:
# - filament/out/electron-release/  (build artifacts)
# - filament/install/               (installed headers/libs)
```

## Updating Filament

### With Environment Variable:
```bash
cd $FILAMENT_DIR
git pull
./build-for-electron.sh
```

### With Git Submodule:
```bash
cd electron/third_party/filament-src
git pull origin main
./build-for-electron.sh
cd ../..
git add third_party/filament-src
git commit -m "Update Filament to latest"
```

### With DEPS:
```bash
# Update version in DEPS
vim electron/DEPS  # Change filament_version

# Sync
cd electron
gclient sync
```

## Migration from Copy Approach

If you already copied files:

```bash
# Remove copied files
cd electron/third_party/filament
rm -rf include/ lib/

# Set up environment variable
export FILAMENT_DIR=/path/to/filament

# Or add submodule
cd ..
git submodule add https://github.com/google/filament.git filament-src
```

## Benefits of Reference Approach

1. **Easy Updates**: `git pull` in Filament repo
2. **Version Control**: Track Filament version via git
3. **No Duplication**: Single source of truth
4. **Flexible**: Can switch Filament versions easily
5. **Maintainable**: Clear separation of concerns
6. **Standard Practice**: Follows common patterns

## Updated Documentation

All documentation has been updated to reflect this approach:

- ✅ `electron/third_party/filament/README.md` - Updated
- ✅ `electron/third_party/filament/BUILD.gn` - Updated
- ✅ `FILAMENT_INTEGRATION_APPROACH.md` - This document

## Example Workflows

### Developer Workflow

```bash
# Initial setup
git clone https://github.com/electron/electron.git
git clone https://github.com/google/filament.git
export FILAMENT_DIR=$(pwd)/filament

# Build Filament once
cd filament
./build-for-electron.sh

# Build Electron (references Filament)
cd ../electron
e build

# Update Filament later
cd ../filament
git pull
./build-for-electron.sh

# Rebuild Electron (picks up changes)
cd ../electron
e build
```

### CI/CD Workflow

```bash
# Use DEPS file for reproducible builds
cd electron
gclient sync  # Downloads pinned Filament version
cd third_party/filament
./build-for-electron.sh
cd ../..
e build
```

## Conclusion

**Don't copy Filament files**. Instead:
- ✅ Reference Filament from its build location
- ✅ Use environment variables or submodules
- ✅ Keep Filament version controlled
- ✅ Make updates easy

This approach is more maintainable, flexible, and follows best practices for dependency management.

---

**Updated**: April 15, 2026
**Status**: ✅ Recommended approach
**Migration**: Remove copied files, use references
