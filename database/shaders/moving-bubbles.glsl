// @label Moving Bubbles
// @category scenes
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Rows of glowing bubbles in many colors

uniform float speed;   // 0..3 = 1
uniform float density; // 0.1..3 = 1
uniform float jitter;  // 0..1 = 0.5

float hash22(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

vec4 render(vec2 st) {
    vec2 uv = (st * 2.0 - 1.0) * vec2(resolution.x / resolution.y, 1.0);
    float t = time * speed;

    // Grid setup
    float zoom = 5.0 * density;
    vec2 grid = uv * zoom;
    vec2 id = floor(grid);
    vec2 gv = fract(grid) - 0.5;

    vec3 col = vec3(0.0);

    // Check neighbor cells (3x3)
    for(float y=-1.0; y<=1.0; y++) {
        for(float x=-1.0; x<=1.0; x++) {
            vec2 offs = vec2(x, y);
            vec2 nID = id + offs;

            // Random hash using helper
            float n = hash22(nID);

            // Animate position
            vec2 pos = offs;
            pos.x += sin(t * (n * 0.5 + 0.5) + n * 6.28) * 0.4 * jitter;
            pos.y += cos(t * (n * 0.5 + 0.5) + n * 6.28) * 0.4 * jitter;

            // Distance to circle center
            float d = length(gv - pos);

            // Radius modulation
            float r = 0.25 + 0.15 * sin(t * 2.0 + n * 10.0);

            // Color palette
            vec3 c = 0.6 + 0.4 * cos(t + nID.xyx * 0.8 + vec3(0,2,4));

            // Draw circle with glow
            float circle = smoothstep(r, r - 0.05, d);
            float halo = smoothstep(r + 0.2, r, d) * 0.3;
            float shadow = smoothstep(r + 0.05, r, d + 0.05) * 0.5;

            vec3 bubbleCol = c * (circle + halo);
            bubbleCol -= vec3(shadow) * 0.2;

            // Specular highlight
            float spec = smoothstep(0.1, 0.0, length(gv - pos - vec2(-0.05, 0.05)));
            bubbleCol += vec3(spec) * circle * 0.8;

            col += bubbleCol;
        }
    }

    // Gamma correction
    col = pow(col, vec3(1.0/2.2));

    return vec4(col, 1.0);
}
