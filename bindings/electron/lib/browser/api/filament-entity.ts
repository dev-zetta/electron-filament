/**
 * Filament Entity Management
 *
 * Provides entity creation, management, and transform components.
 * Can optionally bind to a FilamentEngine to allocate real native Filament
 * Entity IDs and synchronize world transforms to Filament's TransformManager.
 *
 * @module filament-entity
 */

import { Mat4, mat4Identity, mat4Multiply } from '@electron/internal/browser/api/filament-utils';

export type EntityId = number;

export interface Transform {
  matrix: Mat4;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  dirty: boolean;
}

export interface RenderableConfig {
  geometry: {
    vertexBuffer: Electron.FilamentVertexBuffer;
    indexBuffer: Electron.FilamentIndexBuffer;
    primitiveType?: 'triangles' | 'lines' | 'points';
    offset?: number;
    count?: number;
  };
  material: Electron.FilamentMaterial | Electron.FilamentMaterialInstance;
  boundingBox?: {
    center: [number, number, number];
    halfExtent: [number, number, number];
  };
  castShadows?: boolean;
  receiveShadows?: boolean;
  priority?: number;
}

export class EntityManager {
  private engine?: Electron.FilamentEngine;
  private nextEntityId: EntityId = 1;
  private entities: Set<EntityId> = new Set();
  private transforms: Map<EntityId, Transform> = new Map();
  private renderables: Map<EntityId, RenderableConfig> = new Map();
  private names: Map<EntityId, string> = new Map();
  private tags: Map<EntityId, Set<string>> = new Map();
  private parents: Map<EntityId, EntityId> = new Map();
  private children: Map<EntityId, Set<EntityId>> = new Map();

  constructor(engine?: Electron.FilamentEngine) {
    this.engine = engine;
  }

  /**
   * Bind an existing native entity ID (e.g. returned by engine.buildRenderable)
   * into this EntityManager so hierarchy & tags work with real C++ entities.
   */
  registerEntity(entityId: EntityId, name?: string): EntityId {
    this.entities.add(entityId);
    if (entityId >= this.nextEntityId) {
      this.nextEntityId = entityId + 1;
    }
    if (name) {
      this.names.set(entityId, name);
    }
    return entityId;
  }

  createEntity(name?: string): EntityId {
    const id =
      this.engine && !this.engine.isDestroyed && typeof this.engine.createEntity === 'function'
        ? this.engine.createEntity()
        : this.nextEntityId++;
    this.entities.add(id);

    if (name) {
      this.names.set(id, name);
    }

    return id;
  }

  destroyEntity(entity: EntityId): void {
    const parent = this.parents.get(entity);
    if (parent !== undefined) {
      this.children.get(parent)?.delete(entity);
    }

    const entityChildren = this.children.get(entity);
    if (entityChildren) {
      for (const child of Array.from(entityChildren)) {
        this.destroyEntity(child);
      }
    }

    if (this.engine && !this.engine.isDestroyed && typeof this.engine.destroyEntity === 'function') {
      this.engine.destroyEntity(entity);
    }

    this.entities.delete(entity);
    this.transforms.delete(entity);
    this.renderables.delete(entity);
    this.names.delete(entity);
    this.tags.delete(entity);
    this.parents.delete(entity);
    this.children.delete(entity);
  }

  hasEntity(entity: EntityId): boolean {
    return this.entities.has(entity);
  }

  getAllEntities(): EntityId[] {
    return Array.from(this.entities);
  }

  getName(entity: EntityId): string | undefined {
    return this.names.get(entity);
  }

  setName(entity: EntityId, name: string): void {
    if (this.hasEntity(entity)) {
      this.names.set(entity, name);
    }
  }

  addTag(entity: EntityId, tag: string): void {
    if (!this.hasEntity(entity)) {
      throw new Error(`Entity ${entity} does not exist`);
    }
    let tagSet = this.tags.get(entity);
    if (!tagSet) {
      tagSet = new Set();
      this.tags.set(entity, tagSet);
    }
    tagSet.add(tag);
  }

  removeTag(entity: EntityId, tag: string): void {
    this.tags.get(entity)?.delete(tag);
  }

  hasTag(entity: EntityId, tag: string): boolean {
    return this.tags.get(entity)?.has(tag) ?? false;
  }

  findEntitiesWithTag(tag: string): EntityId[] {
    const result: EntityId[] = [];
    for (const [entity, tags] of this.tags) {
      if (tags.has(tag)) {
        result.push(entity);
      }
    }
    return result;
  }

  setParent(child: EntityId, parent: EntityId | null): void {
    if (!this.hasEntity(child)) {
      throw new Error(`Child entity ${child} does not exist`);
    }
    if (parent !== null && !this.hasEntity(parent)) {
      throw new Error(`Parent entity ${parent} does not exist`);
    }
    if (parent !== null && (parent === child || this.isDescendant(parent, child))) {
      throw new Error('Cannot set parent: would create circular dependency');
    }

    const oldParent = this.parents.get(child);
    if (oldParent !== undefined) {
      this.children.get(oldParent)?.delete(child);
    }

    if (parent !== null) {
      this.parents.set(child, parent);
      let childSet = this.children.get(parent);
      if (!childSet) {
        childSet = new Set();
        this.children.set(parent, childSet);
      }
      childSet.add(child);
    } else {
      this.parents.delete(child);
    }

    const transform = this.transforms.get(child);
    if (transform) {
      transform.dirty = true;
    }
  }

  getParent(entity: EntityId): EntityId | undefined {
    return this.parents.get(entity);
  }

  getChildren(entity: EntityId): EntityId[] {
    return Array.from(this.children.get(entity) || []);
  }

  isDescendant(entity: EntityId, ancestor: EntityId): boolean {
    let current: EntityId | undefined = entity;
    while (current !== undefined) {
      const parent = this.parents.get(current);
      if (parent === undefined) break;
      if (parent === ancestor) return true;
      current = parent;
    }
    return false;
  }

  getWorldMatrix(entity: EntityId): Mat4 | undefined {
    const localMatrix = this.getMatrix(entity);
    if (!localMatrix) return undefined;

    const parent = this.parents.get(entity);
    if (parent === undefined) {
      return localMatrix;
    }

    const parentWorldMatrix = this.getWorldMatrix(parent);
    if (!parentWorldMatrix) {
      return localMatrix;
    }

    return mat4Multiply(parentWorldMatrix, localMatrix);
  }

  /**
   * Synchronize all dirty transforms to Filament's native TransformManager in a single transaction.
   */
  syncTransforms(transformManager?: Electron.FilamentTransformManager): void {
    const tm =
      transformManager ??
      (this.engine && !this.engine.isDestroyed ? this.engine.getTransformManager() : undefined);
    if (!tm) return;

    tm.openLocalTransformTransaction?.();
    try {
      for (const entity of this.entities) {
        const world = this.getWorldMatrix(entity);
        if (world) {
          tm.setTransform(entity, world);
        }
      }
    } finally {
      tm.commitLocalTransformTransaction?.();
    }
  }

  addTransform(
    entity: EntityId,
    position: [number, number, number] = [0, 0, 0],
    rotation: [number, number, number] = [0, 0, 0],
    scale: [number, number, number] = [1, 1, 1]
  ): void {
    if (!this.hasEntity(entity)) {
      throw new Error(`Entity ${entity} does not exist`);
    }

    this.transforms.set(entity, {
      matrix: mat4Identity(),
      position: [...position] as [number, number, number],
      rotation: [...rotation] as [number, number, number],
      scale: [...scale] as [number, number, number],
      dirty: true
    });
  }

  removeTransform(entity: EntityId): void {
    this.transforms.delete(entity);
  }

  hasTransform(entity: EntityId): boolean {
    return this.transforms.has(entity);
  }

  getTransform(entity: EntityId): Transform | undefined {
    return this.transforms.get(entity);
  }

  setPosition(entity: EntityId, position: [number, number, number]): void {
    const transform = this.transforms.get(entity);
    if (transform) {
      transform.position[0] = position[0];
      transform.position[1] = position[1];
      transform.position[2] = position[2];
      transform.dirty = true;
    }
  }

  setRotation(entity: EntityId, rotation: [number, number, number]): void {
    const transform = this.transforms.get(entity);
    if (transform) {
      transform.rotation[0] = rotation[0];
      transform.rotation[1] = rotation[1];
      transform.rotation[2] = rotation[2];
      transform.dirty = true;
    }
  }

  setScale(entity: EntityId, scale: [number, number, number]): void {
    const transform = this.transforms.get(entity);
    if (transform) {
      transform.scale[0] = scale[0];
      transform.scale[1] = scale[1];
      transform.scale[2] = scale[2];
      transform.dirty = true;
    }
  }

  translate(entity: EntityId, offset: [number, number, number]): void {
    const transform = this.transforms.get(entity);
    if (transform) {
      transform.position[0] += offset[0];
      transform.position[1] += offset[1];
      transform.position[2] += offset[2];
      transform.dirty = true;
    }
  }

  rotate(entity: EntityId, offset: [number, number, number]): void {
    const transform = this.transforms.get(entity);
    if (transform) {
      transform.rotation[0] += offset[0];
      transform.rotation[1] += offset[1];
      transform.rotation[2] += offset[2];
      transform.dirty = true;
    }
  }

  getMatrix(entity: EntityId): Mat4 | undefined {
    const transform = this.transforms.get(entity);
    if (!transform) return undefined;

    if (transform.dirty) {
      this.updateMatrix(entity);
    }

    return transform.matrix;
  }

  private updateMatrix(entity: EntityId): void {
    const transform = this.transforms.get(entity);
    if (!transform) return;

    const { position, rotation, scale } = transform;
    const matrix = transform.matrix;

    const cx = Math.cos(rotation[0]);
    const sx = Math.sin(rotation[0]);
    const cy = Math.cos(rotation[1]);
    const sy = Math.sin(rotation[1]);
    const cz = Math.cos(rotation[2]);
    const sz = Math.sin(rotation[2]);

    matrix[0] = scale[0] * (cy * cz);
    matrix[1] = scale[0] * (cy * sz);
    matrix[2] = scale[0] * -sy;
    matrix[3] = 0;

    matrix[4] = scale[1] * (sx * sy * cz - cx * sz);
    matrix[5] = scale[1] * (sx * sy * sz + cx * cz);
    matrix[6] = scale[1] * (sx * cy);
    matrix[7] = 0;

    matrix[8] = scale[2] * (cx * sy * cz + sx * sz);
    matrix[9] = scale[2] * (cx * sy * sz - sx * cz);
    matrix[10] = scale[2] * (cx * cy);
    matrix[11] = 0;

    matrix[12] = position[0];
    matrix[13] = position[1];
    matrix[14] = position[2];
    matrix[15] = 1;

    transform.dirty = false;
  }

  addRenderable(entity: EntityId, config: RenderableConfig): void {
    if (!this.hasEntity(entity)) {
      throw new Error(`Entity ${entity} does not exist`);
    }
    this.renderables.set(entity, config);
  }

  removeRenderable(entity: EntityId): void {
    this.renderables.delete(entity);
  }

  hasRenderable(entity: EntityId): boolean {
    return this.renderables.has(entity);
  }

  getRenderable(entity: EntityId): RenderableConfig | undefined {
    return this.renderables.get(entity);
  }

  getRenderableEntities(): EntityId[] {
    return Array.from(this.renderables.keys());
  }

  clear(): void {
    if (this.engine && !this.engine.isDestroyed && typeof this.engine.destroyEntity === 'function') {
      for (const id of this.entities) {
        this.engine.destroyEntity(id);
      }
    }
    this.entities.clear();
    this.transforms.clear();
    this.renderables.clear();
    this.names.clear();
    this.tags.clear();
    this.parents.clear();
    this.children.clear();
    this.nextEntityId = 1;
  }

  getStats(): {
    entityCount: number;
    transformCount: number;
    renderableCount: number;
    parentChildRelationships: number;
  } {
    return {
      entityCount: this.entities.size,
      transformCount: this.transforms.size,
      renderableCount: this.renderables.size,
      parentChildRelationships: this.parents.size
    };
  }

  debugEntity(entity: EntityId): void {
    if (!this.hasEntity(entity)) {
      console.log(`Entity ${entity} does not exist`);
      return;
    }

    console.log(`Entity ${entity}:`);
    console.log(`  Name: ${this.getName(entity) || 'unnamed'}`);
    console.log(`  Tags: ${Array.from(this.tags.get(entity) || []).join(', ') || 'none'}`);
    console.log(`  Has Transform: ${this.hasTransform(entity)}`);
    console.log(`  Has Renderable: ${this.hasRenderable(entity)}`);

    if (this.hasTransform(entity)) {
      const transform = this.getTransform(entity)!;
      console.log(`  Position: [${transform.position.join(', ')}]`);
      console.log(`  Rotation: [${transform.rotation.join(', ')}]`);
      console.log(`  Scale: [${transform.scale.join(', ')}]`);
    }
  }
}

export function createEntityManager(engine?: Electron.FilamentEngine): EntityManager {
  return new EntityManager(engine);
}
