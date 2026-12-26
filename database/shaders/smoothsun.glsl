// @label Smooth Sun
// @category textures
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Soft white cloud with a burning edge

uniform float threshold; // 0..1 = 0.3
uniform float border;    // 0..1 = 0.2
uniform float speed;     // 0..5 = 1
uniform float ampscale;  // 0..1 = 0.5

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
      float r = length(st - vec2(0.5));
      float bscale = border;
      float nscale = 0.1;
    r += nscale * noise3(vec3(st / nscale, speed * time));
      float d = smoothstep(threshold - bscale, threshold + bscale, r);

    bscale *= ampscale;
    nscale *= ampscale;
    r -= nscale * noise3(vec3(st / nscale, speed * time));
    d -= 10.0 * nscale * smoothstep(threshold - bscale, threshold + bscale, r);

    bscale *= ampscale;
    nscale *= ampscale;
    r += nscale * noise3(vec3(st / nscale, speed * time));
    d += 10.0 * nscale * smoothstep(threshold - bscale, threshold + bscale, r);

    d = pow(1.0 - clamp(d, 0.0, 1.0), 2.0);
    return vec4(d, d, d, 1);
}
