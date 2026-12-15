import type { CityProp, PropDef } from '@gape/shared';
import { MANIFEST } from '../content/manifest';
import { modelIndexFor, modelsFor } from '../content/models';
import { propsByDef } from '../game/propsRuntime';

/** One draw slot: the props of one archetype that show one model (or the archetype's primitive when it has none). */
export interface Slot {
  key: string;
  def: PropDef;
  modelId: string | null;
  props: CityProp[];
}

function slotsOf(def: PropDef): Slot[] {
  const props = propsByDef.get(def.id) ?? [];
  const models = modelsFor(def.id);
  if (models.length === 0) return [{ key: `${def.id}:primitive`, def, modelId: null, props }];
  return models.map((model, index) => ({
    key: `${def.id}:${model.id}`,
    def,
    modelId: model.id,
    props: props.filter((p) => modelIndexFor(def, p.variant) === index),
  }));
}

/** Every slot, in manifest order and model index order within an archetype. */
export const SLOTS: readonly Slot[] = MANIFEST.props.flatMap(slotsOf);

/** The distinct model ids the slots draw, in slot order. */
export function slotModelIds(): string[] {
  return [...new Set(SLOTS.flatMap((s) => (s.modelId === null ? [] : [s.modelId])))];
}
