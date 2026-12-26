// @label Hills
// @category shapes
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Outline of hills, with or without trees, over a transparent sky
// @help Put three or four of them in Layers: the close ones first, dark and low, then the far ones, higher and lighter. Give each one its own Seed.
// @help For the depth, move Camera with one LFO connected to all of them, and make × smaller for the far ones. Or leave a lower Speed on the far ones.

uniform float speed;       // -1..1 = 0.1; Movement by itself. Set it to 0 when a cable moves the camera.
uniform float camera;      // -10..10 = 0; Horizontal position. 1 is the height of the screen.
uniform float height;      // 0..1 = 0.4; Height of the ground
uniform float bumps;       // 0..1 = 0.2; 0: flat
uniform float detail;      // 0.5..8 = 2; How many hills
uniform float seed;        // 0..50 = 0; Another number, another landscape
uniform bool trees;        // = false
uniform float treeHeight;  // 0..3 = 1
uniform float treeDensity; // 2..20 = 9
uniform vec3 tint;         // = #35305f

float hash(float n) { return fract(sin(n * 127.1 + 11.7) * 43758.5453); }
float noise(float x) {
    float i = floor(x), f = fract(x);
    return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f));
}
float ground(float x) {
    return height + bumps * (noise(x * detail + seed) + 0.4 * noise(x * detail * 2.7 + seed + 9.0) - 0.7);
}

vec4 render(vec2 uv) {
    float x = uv.x * aspect + camera + time * speed;
    float edge = 1.5 / resolution.y;
    float inside = 1.0 - smoothstep(-edge, edge, uv.y - ground(x));
    if (trees) for (int k = -1; k <= 1; k++) {
        float i = floor(x * treeDensity) + float(k);
        float c = (i + 0.5 + 0.5 * (hash(i + seed) - 0.5)) / treeDensity;
        float h = max((0.09 + 0.11 * hash(i * 3.1 + seed)) * treeHeight, 1e-3);
        float y = (uv.y - ground(c) + 0.015) / h;
        float w = 0.036 * (1.0 - y) * (0.72 + 0.5 * fract(y * -4.0));
        if (y < 1.0) inside = max(inside, 1.0 - smoothstep(w - edge, w + edge, abs(x - c)));
    }
    return vec4(tint, inside);
}
