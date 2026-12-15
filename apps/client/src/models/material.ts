import { Color, DoubleSide, FrontSide, LinearMipmapLinearFilter, MeshLambertMaterial, SRGBColorSpace, type Texture } from 'three';
import { MODEL_ALBEDO_GAIN } from '../scene/palette';

/** The texture state every model shares (UI-SPEC Lighting and shading): sRGB, glTF orientation, mipmapped. */
export function configureModelTexture(texture: Texture): Texture {
  texture.colorSpace = SRGBColorSpace;
  texture.flipY = false;
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 1;
  return texture;
}

export interface ModelMaterialOptions {
  /** A row that sets doubleSided in assets.json draws both faces; everything else is back-face culled. */
  doubleSided: boolean;
}

/**
 * The one model material recipe: Lambert, the base colour map, colour white times MODEL_ALBEDO_GAIN, no
 * vertex colours, opaque. Every model shares this program, so the shader compiles once.
 */
export function modelMaterial(map: Texture, { doubleSided }: ModelMaterialOptions): MeshLambertMaterial {
  return new MeshLambertMaterial({
    map,
    color: new Color(MODEL_ALBEDO_GAIN, MODEL_ALBEDO_GAIN, MODEL_ALBEDO_GAIN),
    vertexColors: false,
    transparent: false,
    alphaTest: 0,
    side: doubleSided ? DoubleSide : FrontSide,
  });
}
