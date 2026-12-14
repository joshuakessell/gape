// Fixed iso camera offset from the hole, used by the camera rig and by the
// touch-stick mapping so steering always matches the view. Kept free of
// three.js imports so node tests can load it.
export const CAMERA_OFFSET = { x: 18, y: 26, z: 18 } as const;
