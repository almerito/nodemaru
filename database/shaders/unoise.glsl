// @label U-Noise
// @category textures
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Soft moving noise in gray

uniform float scale;  // 1..100 = 10
uniform float offset; // 0..1 = 0.1; Speed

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

vec4 render(vec2 st) {
    float noi = noise3(vec3(st*scale, offset*time));
    noi = 0.5 + 0.5 * noi;
    return vec4(noi, noi, noi, 1.0);
}
