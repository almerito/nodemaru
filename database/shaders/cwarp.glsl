// @label Circular Warp
// @category textures
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Smoke around the center

uniform float scalei;       // 1..100 = 10; Scale of the noise which bends
uniform float offset;       // 0..1 = 0.1; Speed
uniform float octaves;      // 1..10 = 2; Finer detail
uniform float octavesinner; // 1..10 = 3; Finer detail of the noise which bends
uniform float scale;        // 0.1..10 = 1
uniform float focus;        // 0..1 = 0.5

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
    #define FOCUS pow(r, abs(focus))
    float r = length(vec2(st.y-0.5, st.x-0.5));
    int oin = int(abs(octavesinner));
    float fri = fract(octavesinner);
    float fbmx = 0.0;
    {
    vec2 pos = scalei * st;
    float sc = 1.0;
    for (int io = 0; io<8; io++) {
      fbmx += sc * noise3(vec3(pos, offset * time));
      pos *= 2.0;
      sc /= 2.0;
      if(io >= oin) break;
    }
    fbmx += fri * sc * noise3(vec3(pos, offset * time));
    fbmx = (0.5 + 0.5 * fbmx) - FOCUS;
    }
    float fbmy = 0.0;
    {
    vec2 pos = scalei * (st + vec2(5.123, 3.987));
    float sc = 1.0;
    for (int io = 0; io<8; io++) {
      fbmy += sc * noise3(vec3(pos, offset * time));
      pos *= 2.0;
      sc /= 2.0;
      if(io >= oin) break;
    }
    fbmy += fri * sc * noise3(vec3(pos, offset * time));
    fbmy = (0.5 + 0.5 * fbmy) - FOCUS;
    }
    int on = int(abs(octaves));
    float fr = fract(octaves);
    float fbm = 0.0;
    vec2 pos = scale * vec2(fbmx, fbmy);
    float sc = 1.0;
    for (int io = 0; io<8; io++) {
      fbm += sc*noise3(vec3(pos, offset*time));
      pos *= 2.0;
      sc /= 2.0;
      if(io >= on) break;
    }
    fbm += fr * sc * noise3(vec3(pos, offset * time));
    fbm = (0.5 + 0.5 * fbm) - FOCUS;
    return vec4(fbm, fbm, fbm, 1.0);
}
