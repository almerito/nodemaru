// @label 3D Tunnel
// @category scenes
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Spiral of colored dust which goes to the center

uniform float speed; // 0..3 = 1
uniform float scale; // 0.5..5 = 2
uniform float depth; // 1..10 = 3

vec4 render(vec2 st) {
    vec2 uv = st * 2.0 - 1.0;
    uv.x *= resolution.x / resolution.y;

    float t = time * speed;

    // Tunnel effect - polar coordinates
    float angle = atan(uv.y, uv.x);
    float radius = length(uv);

    // Prevent division by zero
    radius = max(radius, 0.01);

    // Create tunnel depth
    float tunnelZ = depth / radius + t * 5.0;
    float tunnelX = angle / 3.14159 * scale;

    // Create pattern with multiple layers
    vec2 tunnelUV = vec2(tunnelX, tunnelZ);

    // Noise-like pattern using sine waves
    float pattern = 0.0;
    pattern += sin(tunnelUV.x * 8.0 + tunnelUV.y * 2.0) * 0.5;
    pattern += sin(tunnelUV.x * 4.0 - tunnelUV.y * 3.0 + t) * 0.3;
    pattern += sin(tunnelUV.y * 6.0 + sin(tunnelUV.x * 2.0)) * 0.2;

    // Add depth shading
    float shade = 1.0 / (radius * 3.0 + 0.5);

    // Color based on pattern and depth
    vec3 col = vec3(0.0);
    col.r = (0.5 + 0.5 * sin(pattern + t)) * shade;
    col.g = (0.5 + 0.5 * sin(pattern + t + 2.0)) * shade * 0.8;
    col.b = (0.5 + 0.5 * sin(pattern + t + 4.0)) * shade * 0.6;

    // Add vignette
    col *= 1.0 - radius * 0.3;

    // Add some grain
    float grain = fract(sin(dot(uv + t, vec2(12.9898, 78.233))) * 43758.5453) * 0.1;
    col += grain;

    return vec4(col, 1.0);
}
