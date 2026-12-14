/** Static screen for browsers that cannot draw the 3D scene. */
export function WebGlError() {
  return (
    <div className="screen screen--error" role="alert">
      <div className="card">
        <h2>Can&apos;t draw the city</h2>
        <p>Gape needs WebGL. Try updating your browser or opening the game in Chrome or Safari.</p>
      </div>
    </div>
  );
}
