// Runs before every client test file: rounds start with no rivals, so every
// existing single-hole test keeps its world. Rival tests opt in with setRivalConfig.
import { DEFAULT_RIVAL_CONFIG } from '@gape/shared';
import { setRivalConfig } from '../game/rivalTuning';

setRivalConfig({ ...DEFAULT_RIVAL_CONFIG, count: 0 });
