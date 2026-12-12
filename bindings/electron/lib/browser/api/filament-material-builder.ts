/**
 * Filament Material Builder
 *
 * Provides utilities for creating and compiling materials.
 *
 * @module filament-material-builder
 */

import { spawn } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

export type MaterialParameterType =
  | 'bool'
  | 'float'
  | 'float2'
  | 'float3'
  | 'float4'
  | 'int'
  | 'int2'
  | 'int3'
  | 'int4'
  | 'mat3'
  | 'mat4'
  | 'sampler2d'
  | 'samplerCubemap';

export interface MaterialParameter {
  name: string;
  type: MaterialParameterType;
  defaultValue?: unknown;
}

export type MaterialRequiredAttribute =
  | 'uv0'
  | 'uv1'
  | 'color'
  | 'position'
  | 'tangents'
  | 'custom0'
  | 'custom1'
  | 'custom2'
  | 'custom3';

export interface MaterialConfig {
  /** Material name for debugging */
  name: string;
  /** Shading model */
  shadingModel?: 'unlit' | 'lit' | 'subsurface' | 'cloth' | 'specularGlossiness';
  /** Blend mode */
  blendMode?: 'opaque' | 'transparent' | 'add' | 'multiply' | 'screen' | 'fade' | 'masked';
  /** Whether material is double-sided */
  doubleSided?: boolean;
  /** Required vertex attributes (e.g. ['uv0', 'color']) */
  requires?: MaterialRequiredAttribute[];
  /** Custom material parameters */
  parameters?: MaterialParameter[];
  /** Vertex shader code */
  vertexShader?: string;
  /** Fragment shader code */
  fragmentShader?: string;
}

export class MaterialTemplates {
  static unlitColor(color: [number, number, number]): MaterialConfig {
    return {
      name: 'unlit-color',
      shadingModel: 'unlit',
      blendMode: 'opaque',
      parameters: [
        {
          name: 'baseColor',
          type: 'float3',
          defaultValue: color
        }
      ],
      fragmentShader: `
        void material(inout MaterialInputs material) {
          prepareMaterial(material);
          material.baseColor.rgb = materialParams.baseColor;
        }
      `
    };
  }

  static litPBR(baseColor: [number, number, number], metallic = 0.0, roughness = 0.5): MaterialConfig {
    return {
      name: 'lit-pbr',
      shadingModel: 'lit',
      blendMode: 'opaque',
      parameters: [
        { name: 'baseColor', type: 'float3', defaultValue: baseColor },
        { name: 'metallic', type: 'float', defaultValue: metallic },
        { name: 'roughness', type: 'float', defaultValue: roughness }
      ],
      fragmentShader: `
        void material(inout MaterialInputs material) {
          prepareMaterial(material);
          material.baseColor.rgb = materialParams.baseColor;
          material.metallic = materialParams.metallic;
          material.roughness = materialParams.roughness;
        }
      `
    };
  }

  static textured(hasNormalMap = false): MaterialConfig {
    const parameters: MaterialParameter[] = [{ name: 'albedoMap', type: 'sampler2d' }];
    if (hasNormalMap) {
      parameters.push({ name: 'normalMap', type: 'sampler2d' });
    }

    return {
      name: 'textured',
      shadingModel: 'lit',
      blendMode: 'opaque',
      requires: ['uv0'],
      parameters,
      fragmentShader: hasNormalMap
        ? `
          void material(inout MaterialInputs material) {
            material.normal = texture(materialParams_normalMap, getUV0()).xyz * 2.0 - 1.0;
            prepareMaterial(material);
            material.baseColor = texture(materialParams_albedoMap, getUV0());
          }
        `
        : `
          void material(inout MaterialInputs material) {
            prepareMaterial(material);
            material.baseColor = texture(materialParams_albedoMap, getUV0());
          }
        `
    };
  }

  static transparent(baseColor: [number, number, number], alpha = 0.5): MaterialConfig {
    return {
      name: 'transparent',
      shadingModel: 'unlit',
      blendMode: 'transparent',
      parameters: [
        { name: 'baseColor', type: 'float3', defaultValue: baseColor },
        { name: 'alpha', type: 'float', defaultValue: alpha }
      ],
      fragmentShader: `
        void material(inout MaterialInputs material) {
          prepareMaterial(material);
          material.baseColor.rgb = materialParams.baseColor;
          material.baseColor.a = materialParams.alpha;
        }
      `
    };
  }

  static vertexColor(): MaterialConfig {
    return {
      name: 'vertex-color',
      shadingModel: 'unlit',
      blendMode: 'opaque',
      requires: ['color'],
      fragmentShader: `
        void material(inout MaterialInputs material) {
          prepareMaterial(material);
          material.baseColor = getColor();
        }
      `
    };
  }

  static wireframe(color: [number, number, number] = [1, 1, 1], lineWidth = 1.0): MaterialConfig {
    return {
      name: 'wireframe',
      shadingModel: 'unlit',
      blendMode: 'transparent',
      requires: ['uv0'],
      parameters: [
        { name: 'lineColor', type: 'float3', defaultValue: color },
        { name: 'lineWidth', type: 'float', defaultValue: lineWidth }
      ],
      fragmentShader: `
        void material(inout MaterialInputs material) {
          prepareMaterial(material);
          vec3 bary = vec3(getUV0(), 1.0 - getUV0().x - getUV0().y);
          float minDist = min(min(bary.x, bary.y), bary.z);
          float edge = 1.0 - smoothstep(0.0, materialParams.lineWidth / 100.0, minDist);
          material.baseColor.rgb = materialParams.lineColor * edge;
          material.baseColor.a = edge;
        }
      `
    };
  }
}

export class MaterialSourceBuilder {
  /**
   * Generate valid Filament .mat material source code.
   * Note: `vertex {}` and `fragment {}` must be top-level blocks after `material {}`,
   * and Filament uses `blending :` (not `blendingMode :`).
   */
  static generate(config: MaterialConfig): string {
    const {
      name,
      shadingModel = 'unlit',
      blendMode = 'opaque',
      doubleSided = false,
      requires = [],
      parameters = [],
      vertexShader = '',
      fragmentShader = ''
    } = config;

    const safeDisplayName = name.replace(/["\\\r\n]/g, '_');
    const inferredRequires = new Set<MaterialRequiredAttribute>(requires);
    const combinedShader = `${vertexShader}\n${fragmentShader}`;
    if (combinedShader.includes('getUV0()')) inferredRequires.add('uv0');
    if (combinedShader.includes('getUV1()')) inferredRequires.add('uv1');
    if (combinedShader.includes('getColor()')) inferredRequires.add('color');

    const fields: string[] = [
      `  name : "${safeDisplayName}"`,
      `  shadingModel : ${shadingModel}`,
      `  blending : ${blendMode}`,
      `  doubleSided : ${doubleSided}`
    ];

    if (inferredRequires.size > 0) {
      fields.push(`  requires : [ ${Array.from(inferredRequires).join(', ')} ]`);
    }

    if (parameters.length > 0) {
      const paramEntries = parameters.map((param) => `    {\n      type : ${param.type},\n      name : ${param.name}\n    }`);
      fields.push(`  parameters : [\n${paramEntries.join(',\n')}\n  ]`);
    }

    let source = `material {\n${fields.join(',\n')}\n}\n`;

    if (vertexShader) {
      source += `\nvertex {\n${vertexShader}\n}\n`;
    }

    if (fragmentShader) {
      source += `\nfragment {\n${fragmentShader}\n}\n`;
    }

    return source;
  }

  static generateFile(config: MaterialConfig, filename: string): string {
    const source = this.generate(config);
    const outPath = filename.endsWith('.mat') ? filename : `${filename}.mat`;
    fs.writeFileSync(outPath, source, 'utf8');
    return source;
  }
}

export class MaterialCompiler {
  static async compile(
    sourcePath: string,
    outputPath: string,
    options: {
      platform?: 'desktop' | 'mobile' | 'all';
      optimize?: boolean;
      debug?: boolean;
      matcPath?: string;
    } = {}
  ): Promise<void> {
    const { platform = 'desktop', optimize = true, debug = false, matcPath = 'matc' } = options;

    return new Promise((resolve, reject) => {
      const args = ['-o', outputPath, sourcePath];

      if (platform === 'mobile') {
        args.push('-p', 'mobile');
      } else if (platform === 'all') {
        args.push('-p', 'all');
      }

      if (optimize) {
        args.push('-O');
      }

      if (debug) {
        args.push('-g');
      }

      const matc = spawn(matcPath, args, { stdio: ['ignore', 'ignore', 'pipe'] });
      let stderr = '';

      matc.stderr.on('data', (data: Buffer) => {
        if (stderr.length < 65536) {
          stderr += data.toString();
        }
      });

      matc.on('close', (code: number | null) => {
        if (code === 0) {
          resolve();
        } else {
          reject(new Error(`Material compilation failed (exit ${code}):\n${stderr}`));
        }
      });

      matc.on('error', (err: Error) => {
        reject(new Error(`Failed to run matc: ${err.message}`));
      });
    });
  }

  static async load(filePath: string): Promise<Uint8Array> {
    const buffer = await fs.promises.readFile(filePath);
    return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  }

  static async compileAndLoad(config: MaterialConfig, baseTempDir?: string): Promise<Uint8Array> {
    const safeStem = (config.name || 'material').replace(/[^a-zA-Z0-9_-]/g, '_') || 'material';
    const parentDir = baseTempDir ?? os.tmpdir();
    const workDir = await fs.promises.mkdtemp(path.join(parentDir, 'filament-mat-'));
    const sourcePath = path.join(workDir, `${safeStem}.mat`);
    const outputPath = path.join(workDir, `${safeStem}.filamat`);

    try {
      const source = MaterialSourceBuilder.generate(config);
      await fs.promises.writeFile(sourcePath, source, 'utf8');
      await this.compile(sourcePath, outputPath);
      return await this.load(outputPath);
    } finally {
      await fs.promises.rm(workDir, { recursive: true, force: true }).catch(() => {});
    }
  }
}

export const Materials = {
  unlitColor: (color: [number, number, number]) => MaterialTemplates.unlitColor(color),
  litPBR: (baseColor: [number, number, number], metallic?: number, roughness?: number) =>
    MaterialTemplates.litPBR(baseColor, metallic, roughness),
  transparent: (baseColor: [number, number, number], alpha?: number) =>
    MaterialTemplates.transparent(baseColor, alpha),
  vertexColor: () => MaterialTemplates.vertexColor(),
  wireframe: (color?: [number, number, number], lineWidth?: number) => MaterialTemplates.wireframe(color, lineWidth)
};
