# Filament Entity System Guide

**Version**: 1.0
**Status**: Complete
**Last Updated**: April 16, 2026

---

## Table of Contents

1. [Overview](#overview)
2. [Entity Management](#entity-management)
3. [Transform Component](#transform-component)
4. [Renderable Component](#renderable-component)
5. [Examples](#examples)
6. [Best Practices](#best-practices)

---

## Overview

The Entity System provides a simple Entity-Component-System (ECS) architecture for managing 3D objects in Filament. It handles:

- **Entity lifecycle** - Creation and destruction
- **Transform components** - Position, rotation, scale
- **Renderable components** - Geometry and materials
- **Tags and names** - Organization and querying

### Architecture

```
Entity (ID)
├── Transform Component (optional)
│   ├── Position [x, y, z]
│   ├── Rotation [x, y, z]
│   ├── Scale [x, y, z]
│   └── Matrix (4x4)
├── Renderable Component (optional)
│   ├── Geometry (buffers)
│   ├── Material
│   └── Rendering options
├── Name (optional)
└── Tags (optional)
```

---

## Entity Management

### Creating an Entity Manager

```javascript
const { EntityManager } = require('electron/lib/browser/api/filament-entity');

const entityManager = new EntityManager();
```

### Creating Entities

```javascript
// Create entity with optional name
const cubeEntity = entityManager.createEntity('my-cube');

// Create multiple entities
const sphere = entityManager.createEntity('sphere');
const plane = entityManager.createEntity('ground');
```

### Destroying Entities

```javascript
// Destroy entity and all its components
entityManager.destroyEntity(cubeEntity);
```

### Checking Entity Existence

```javascript
if (entityManager.hasEntity(cubeEntity)) {
  console.log('Entity exists');
}
```

### Getting All Entities

```javascript
const allEntities = entityManager.getAllEntities();
console.log(`Total entities: ${allEntities.length}`);
```

---

## Transform Component

### Adding a Transform

```javascript
// Add transform with default values (0,0,0 position, no rotation, scale 1,1,1)
entityManager.addTransform(cubeEntity);

// Add transform with custom values
entityManager.addTransform(
  cubeEntity,
  [0, 2, -5],      // position [x, y, z]
  [0, Math.PI/4, 0], // rotation [x, y, z] in radians
  [2, 2, 2]        // scale [x, y, z]
);
```

### Setting Position

```javascript
// Set absolute position
entityManager.setPosition(cubeEntity, [5, 0, -10]);

// Translate by offset
entityManager.translate(cubeEntity, [1, 0, 0]); // Move right by 1 unit
```

### Setting Rotation

```javascript
// Set absolute rotation (in radians)
entityManager.setRotation(cubeEntity, [0, Math.PI/2, 0]); // 90° around Y

// Rotate by offset
entityManager.rotate(cubeEntity, [0, 0.1, 0]); // Rotate 0.1 radians around Y
```

### Setting Scale

```javascript
// Set absolute scale
entityManager.setScale(cubeEntity, [2, 2, 2]); // Double size

// Non-uniform scale
entityManager.setScale(cubeEntity, [1, 2, 1]); // Stretch vertically
```

### Getting Transform Data

```javascript
const transform = entityManager.getTransform(cubeEntity);
if (transform) {
  console.log('Position:', transform.position);
  console.log('Rotation:', transform.rotation);
  console.log('Scale:', transform.scale);
}
```

### Getting Transformation Matrix

```javascript
// Get 4x4 transformation matrix (automatically recalculated if dirty)
const matrix = entityManager.getMatrix(cubeEntity);
// Use matrix for rendering or further calculations
```

### Animation Example

```javascript
function animate(deltaTime) {
  // Rotate cube
  entityManager.rotate(cubeEntity, [0, deltaTime * 1.0, 0]);

  // Bob up and down
  const transform = entityManager.getTransform(cubeEntity);
  if (transform) {
    transform.position[1] = Math.sin(Date.now() / 1000) * 2;
    transform.dirty = true;
  }

  // Get updated matrix for rendering
  const matrix = entityManager.getMatrix(cubeEntity);
}
```

---

## Renderable Component

### Adding a Renderable

```javascript
entityManager.addRenderable(cubeEntity, {
  geometry: {
    vertexBuffer: vertexBuffer,
    indexBuffer: indexBuffer,
    primitiveType: 'triangles',
    offset: 0,
    count: 36 // Number of indices
  },
  material: material,
  castShadows: true,
  receiveShadows: true,
  priority: 0
});
```

### Renderable Configuration

```javascript
const renderableConfig = {
  // Geometry (required)
  geometry: {
    vertexBuffer: vb,        // FilamentVertexBuffer
    indexBuffer: ib,         // FilamentIndexBuffer
    primitiveType: 'triangles', // 'triangles', 'lines', or 'points'
    offset: 0,               // Start index
    count: 36                // Number of indices to render
  },

  // Material (required)
  material: material,        // FilamentMaterial

  // Bounding box for culling (optional)
  boundingBox: {
    center: [0, 0, 0],
    halfExtent: [1, 1, 1]
  },

  // Shadow options (optional)
  castShadows: true,
  receiveShadows: true,

  // Rendering priority (optional, lower = rendered first)
  priority: 0
};

entityManager.addRenderable(entity, renderableConfig);
```

### Getting Renderable Entities

```javascript
// Get all entities that have renderable components
const renderables = entityManager.getRenderableEntities();

for (const entity of renderables) {
  const renderable = entityManager.getRenderable(entity);
  const matrix = entityManager.getMatrix(entity);

  // Render entity with its transform
  // ... rendering code ...
}
```

---

## Tags and Names

### Setting Names

```javascript
// Set name during creation
const cube = entityManager.createEntity('my-cube');

// Set name later
entityManager.setName(cube, 'rotating-cube');

// Get name
const name = entityManager.getName(cube);
console.log(name); // 'rotating-cube'
```

### Using Tags

```javascript
// Add tags
entityManager.addTag(cube, 'animated');
entityManager.addTag(cube, 'interactive');
entityManager.addTag(cube, 'player-object');

// Check for tag
if (entityManager.hasTag(cube, 'animated')) {
  // Update animation
}

// Find entities with tag
const animatedEntities = entityManager.findEntitiesWithTag('animated');
for (const entity of animatedEntities) {
  // Update all animated entities
}

// Remove tag
entityManager.removeTag(cube, 'interactive');
```

---

## Examples

### Example 1: Create and Animate a Cube

```javascript
const { EntityManager } = require('electron/lib/browser/api/filament-entity');
const { createCube } = require('electron/lib/browser/api/filament-geometry');

const entityManager = new EntityManager();

// Create entity
const cube = entityManager.createEntity('rotating-cube');

// Add transform
entityManager.addTransform(cube, [0, 0, -5], [0, 0, 0], [1, 1, 1]);

// Add tag
entityManager.addTag(cube, 'animated');

// Create geometry
const geometry = createCube(1.0);

// Add renderable (when buffers are created)
// entityManager.addRenderable(cube, { ... });

// Add to scene
scene.addEntity(cube);

// Animation loop
function animate(deltaTime) {
  entityManager.rotate(cube, [0, deltaTime, 0]);
  const matrix = entityManager.getMatrix(cube);
  // Use matrix for rendering
}
```

### Example 2: Multiple Objects with Different Behaviors

```javascript
// Create multiple entities
const entities = {
  player: entityManager.createEntity('player'),
  enemy1: entityManager.createEntity('enemy-1'),
  enemy2: entityManager.createEntity('enemy-2'),
  ground: entityManager.createEntity('ground')
};

// Set up player
entityManager.addTransform(entities.player, [0, 0, 0]);
entityManager.addTag(entities.player, 'player');
entityManager.addTag(entities.player, 'controllable');

// Set up enemies
entityManager.addTransform(entities.enemy1, [5, 0, 0]);
entityManager.addTag(entities.enemy1, 'enemy');
entityManager.addTag(entities.enemy1, 'ai');

entityManager.addTransform(entities.enemy2, [-5, 0, 0]);
entityManager.addTag(entities.enemy2, 'enemy');
entityManager.addTag(entities.enemy2, 'ai');

// Set up ground
entityManager.addTransform(entities.ground, [0, -1, 0], [0, 0, 0], [10, 1, 10]);
entityManager.addTag(entities.ground, 'static');

// Update loop
function update(deltaTime) {
  // Update AI entities
  const aiEntities = entityManager.findEntitiesWithTag('ai');
  for (const entity of aiEntities) {
    updateAI(entity, deltaTime);
  }

  // Update player
  const playerEntities = entityManager.findEntitiesWithTag('player');
  for (const entity of playerEntities) {
    updatePlayer(entity, deltaTime);
  }
}
```

### Example 3: Scene Graph with Parent-Child (Future)

```javascript
// Note: Parent-child relationships not yet implemented
// This is a preview of future functionality

// Create parent
const parent = entityManager.createEntity('parent');
entityManager.addTransform(parent, [0, 0, 0]);

// Create children
const child1 = entityManager.createEntity('child-1');
entityManager.addTransform(child1, [2, 0, 0]); // Relative to parent

const child2 = entityManager.createEntity('child-2');
entityManager.addTransform(child2, [-2, 0, 0]); // Relative to parent

// Set parent-child relationships (future API)
// entityManager.setParent(child1, parent);
// entityManager.setParent(child2, parent);

// When parent moves, children move with it
entityManager.translate(parent, [0, 1, 0]);
```

---

## Best Practices

### 1. Use Meaningful Names

```javascript
// Good
const playerCube = entityManager.createEntity('player-character');
const enemyTank = entityManager.createEntity('enemy-tank-01');

// Bad
const entity1 = entityManager.createEntity();
const e = entityManager.createEntity('e');
```

### 2. Use Tags for Grouping

```javascript
// Tag entities by behavior
entityManager.addTag(entity, 'animated');
entityManager.addTag(entity, 'interactive');
entityManager.addTag(entity, 'physics-enabled');

// Update by tag
const animated = entityManager.findEntitiesWithTag('animated');
for (const entity of animated) {
  updateAnimation(entity, deltaTime);
}
```

### 3. Check Existence Before Use

```javascript
// Good
if (entityManager.hasEntity(entity)) {
  entityManager.setPosition(entity, [0, 0, 0]);
}

// Bad - may throw error
entityManager.setPosition(entity, [0, 0, 0]);
```

### 4. Clean Up Entities

```javascript
// Destroy entities when no longer needed
function cleanup() {
  const allEntities = entityManager.getAllEntities();
  for (const entity of allEntities) {
    entityManager.destroyEntity(entity);
  }
}

// Or clear all at once
entityManager.clear();
```

### 5. Use Transform Dirty Flag Efficiently

```javascript
// The transform matrix is only recalculated when dirty
const transform = entityManager.getTransform(entity);

// Multiple changes - matrix recalculated once
transform.position[0] = 5;
transform.position[1] = 2;
transform.rotation[1] = Math.PI;
transform.dirty = true;

// Get matrix (recalculates once)
const matrix = entityManager.getMatrix(entity);
```

### 6. Batch Updates

```javascript
// Good - batch updates by tag
const enemies = entityManager.findEntitiesWithTag('enemy');
for (const enemy of enemies) {
  updateEnemy(enemy, deltaTime);
}

// Bad - iterate all entities every time
const allEntities = entityManager.getAllEntities();
for (const entity of allEntities) {
  if (entityManager.hasTag(entity, 'enemy')) {
    updateEnemy(entity, deltaTime);
  }
}
```

### 7. Debug Entities

```javascript
// Use debug method to inspect entities
entityManager.debugEntity(cubeEntity);

// Output:
// Entity 1:
//   Name: rotating-cube
//   Tags: animated, interactive
//   Has Transform: true
//   Has Renderable: true
//   Position: [0, 2, -5]
//   Rotation: [0, 1.57, 0]
//   Scale: [1, 1, 1]
```

### 8. Monitor Performance

```javascript
// Check entity manager stats
const stats = entityManager.getStats();
console.log(`Entities: ${stats.entityCount}`);
console.log(`Transforms: ${stats.transformCount}`);
console.log(`Renderables: ${stats.renderableCount}`);

// Warn if too many entities
if (stats.entityCount > 1000) {
  console.warn('High entity count, consider optimization');
}
```

---

## API Reference

### EntityManager

**Creation:**
- `createEntity(name?)` - Create new entity
- `destroyEntity(entity)` - Destroy entity
- `hasEntity(entity)` - Check if entity exists
- `getAllEntities()` - Get all entity IDs
- `clear()` - Remove all entities

**Names:**
- `getName(entity)` - Get entity name
- `setName(entity, name)` - Set entity name

**Tags:**
- `addTag(entity, tag)` - Add tag
- `removeTag(entity, tag)` - Remove tag
- `hasTag(entity, tag)` - Check for tag
- `findEntitiesWithTag(tag)` - Find entities with tag

**Transform:**
- `addTransform(entity, pos?, rot?, scale?)` - Add transform component
- `removeTransform(entity)` - Remove transform
- `hasTransform(entity)` - Check for transform
- `getTransform(entity)` - Get transform data
- `setPosition(entity, pos)` - Set position
- `setRotation(entity, rot)` - Set rotation
- `setScale(entity, scale)` - Set scale
- `translate(entity, offset)` - Translate by offset
- `rotate(entity, offset)` - Rotate by offset
- `getMatrix(entity)` - Get transformation matrix

**Renderable:**
- `addRenderable(entity, config)` - Add renderable component
- `removeRenderable(entity)` - Remove renderable
- `hasRenderable(entity)` - Check for renderable
- `getRenderable(entity)` - Get renderable config
- `getRenderableEntities()` - Get all renderable entities

**Utility:**
- `getStats()` - Get statistics
- `debugEntity(entity)` - Print entity info

---

## Next Steps

- See [sample-complete-rendering.js](../samples/sample-complete-rendering.js) for complete example
- Check [JAVASCRIPT_API_GUIDE.md](JAVASCRIPT_API_GUIDE.md) for core API
- Review [UTILITIES_COMPLETE.md](archive/UTILITIES_COMPLETE.md) for math utilities

---

**Last Updated**: April 16, 2026
**API Version**: 1.0
**Status**: Complete
