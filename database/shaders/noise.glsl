// @label Noise
// @category textures
// @author Nodemaru
// @description Soft moving noise
// @help Use it as an image, or to move other nodes: connect it to the map of Displace, or to the dot next to any parameter.

uniform float scale;  // 0..40 = 6
uniform float speed;  // 0..3 = 0.4
uniform int detail;   // 1..6 = 3

float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float value(vec3 p) {
    vec3 cell = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec2 e = vec2(0.0, 1.0);
    return mix(
        mix(mix(hash(cell + e.xxx), hash(cell + e.yxx), f.x), mix(hash(cell + e.xyx), hash(cell + e.yyx), f.x), f.y),
        mix(mix(hash(cell + e.xxy), hash(cell + e.yxy), f.x), mix(hash(cell + e.xyy), hash(cell + e.yyy), f.x), f.y),
        f.z
    );
}

vec4 render(vec2 uv) {
    vec3 p = vec3((uv - 0.5) * vec2(aspect, 1.0) * scale, time * speed);
    float sum = 0.0;
    float total = 0.0;
    float amplitude = 1.0;
    for (int i = 0; i < detail; i++) {
        sum += value(p) * amplitude;
        total += amplitude;
        amplitude *= 0.5;
        p = p * 2.03 + 11.7;
    }
    return vec4(vec3(sum / max(total, 1e-4)), 1.0);
}
