// @label Blinking
// @category curves
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Tiles which light up in many colors

uniform float tiles; // 1..20 = 5
uniform float scale; // 1..20 = 5
uniform float speed; // 0..5 = 0.5
uniform float phase; // 0..1 = 0.03

vec3 hsvToRgb(vec3 c) {
    vec3 ramp = clamp(abs(mod(c.x * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
    return c.z * mix(vec3(1.0), ramp, c.y);
}

vec3 noiseGradient(vec3 cell) {
    vec3 p = fract(cell * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return normalize(fract((p.xxy + p.yxx) * p.zyx) * 2.0 - 1.0 + 1e-4);
}

/** Gradient noise, about -1..1 */
float noise3(vec3 p) {
    vec3 cell = floor(p);
    vec3 f = p - cell;
    vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float result = 0.0;
    for (int i = 0; i < 8; i++) {
        vec3 corner = vec3(i & 1, (i >> 1) & 1, (i >> 2) & 1);
        vec3 w = mix(1.0 - u, u, corner);
        result += w.x * w.y * w.z * dot(noiseGradient(cell + corner), f - corner);
    }
    return result * 1.6;
}

vec4 render(vec2 _st) {
      vec2 st = floor(_st * tiles) / tiles;
      float h = noise3(vec3((st + vec2(0.0, phase)) * scale, speed * time));
      float s = 0.5 * noise3(vec3((st + vec2(phase, 0.0)) * scale, speed * time)) + 0.5;
      float v = 0.5 * noise3(vec3((st + vec2(0.0, phase)) * scale, speed * time)) + 0.5;
    v *= (1.0 - tiles * distance(_st, st + 0.5 / tiles));
    return vec4(hsvToRgb(vec3(h, s, v)), 1.0);
}
