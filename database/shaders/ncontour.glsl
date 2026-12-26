// @label Noise Contour
// @category textures
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Thin lines like the ones of a map, which move

uniform float thresh;    // 0..1 = 0.5; Height of the lines
uniform float smoothing; // 0..1 = 0.1
uniform int octaves;     // 1..10 = 3
uniform float scale;     // 1..50 = 5
uniform float speed;     // 0..5 = 0.5
uniform float stepping;  // 0..6 = 2; How much finer each octave is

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
    float scaleValue = scale;
    float speedValue = speed;
    vec2 st = _st - 0.5;
    float d0 = noise3(vec3(st*scaleValue, speedValue*time));
    for(int ni=1; ni < 5; ++ni) {
      if(ni >= octaves)
        break;
      speedValue /= stepping;
      scaleValue *= stepping;
      d0 += noise3(vec3(st*scaleValue, speedValue*time));
    }
    float d = distance(d0, thresh);
    float g = smoothstep(0.0, smoothing, d);
    return vec4(vec3(g, g, g), 1.0);
}
