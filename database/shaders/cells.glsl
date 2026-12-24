// @label Cells
// @category textures
// @author Nodemaru
// @description Moving cells

uniform float scale;  // 1..30 = 6
uniform float speed;  // 0..5 = 1
uniform float border; // 0..1 = 0

vec2 hash2(vec2 p) {
    return fract(sin(vec2(dot(p, vec2(269.5, 183.3)), dot(p, vec2(113.5, 271.9)))) * 43758.5453);
}

vec4 render(vec2 uv) {
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * scale;
    vec2 cell = floor(p);
    float nearest = 8.0;
    float second = 8.0;
    vec2 id = vec2(0.0);
    for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
            vec2 other = cell + vec2(x, y);
            vec2 point = other + 0.5 + 0.45 * sin(time * speed + 6.2831853 * hash2(other));
            float d = distance(p, point);
            if (d < nearest) {
                second = nearest;
                nearest = d;
                id = other;
            } else second = min(second, d);
        }
    }
    vec3 color = 0.5 + 0.5 * cos(6.2831853 * (hash2(id).x + vec3(0.0, 0.33, 0.67)));
    return vec4(mix(color, vec3(0.0), border * (1.0 - smoothstep(0.0, 0.15, second - nearest))), 1.0);
}
