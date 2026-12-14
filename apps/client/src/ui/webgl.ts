type ProbeContext = { getExtension?: (name: string) => { loseContext?: () => void } | null } | null;

function releaseProbe(ctx: ProbeContext): void {
  ctx?.getExtension?.('WEBGL_lose_context')?.loseContext?.();
}

/** Whether this browser can create a WebGL context for the scene. */
export function canUseWebGL(doc: Pick<Document, 'createElement'> = document): boolean {
  // Some locked-down browsers throw from getContext instead of returning null,
  // so this one capability probe is the right place for a try/catch.
  try {
    const canvas = doc.createElement('canvas');
    const ctx = (canvas.getContext('webgl2') ?? canvas.getContext('webgl')) as ProbeContext;
    releaseProbe(ctx);
    return ctx !== null;
  } catch {
    return false;
  }
}
