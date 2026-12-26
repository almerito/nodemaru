// @label Fractal Complex
// @category scenes
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Pink fractal ball which turns in the dark

uniform float speed;      // 0..3 = 1
uniform float zoom;       // 0.1..2 = 1
uniform float colorShift; // 0..1 = 0.5

mat2 rot2d(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

vec4 render(vec2 st) {
    vec2 uv = (st * 2.0 - 1.0) * vec2(resolution.x / resolution.y, 1.0);
    float t = time * speed + 385.0;

    // Time animation
    float tfract = fract(t);
    tfract *= tfract;
    float animT = (floor(t) + tfract) * 0.2;

    // Camera
    vec3 ro = vec3(0.0, 0.0, -40.0 / zoom);
    vec3 rd = normalize(vec3(uv, 1.0));

    // Raymarching
    float marchDist = 0.0;
    vec3 col = vec3(0.0);

    // Precompute rotation matrices using helper
    mat2 rot1 = rot2d(animT);
    mat2 rot2 = rot2d(animT * 1.89);
    mat2 rot3 = rot2d(animT * 20.0);

    for(int i = 0; i < 50; i++) {
        vec3 p = ro + marchDist * rd;
        vec3 q = p;

        // Iterative folding
        vec3 pp = p;
        for(int j = 0; j < 13; j++) {
            pp.xz = rot1 * pp.xz;
            pp.xy = rot2 * pp.xy;
            pp.xz = abs(pp.xz);
            pp.xz -= 1.0;
        }

        // Q rotation for artifacts
        q.xy = rot3 * q.xy;

        // Box distances
        vec3 b1 = abs(pp) - vec3(2.0, 0.5, 0.3);
        float d1 = max(b1.x, max(b1.y, b1.z));

        vec3 b2 = abs(q) - vec3(0.5, 2.0, 0.3);
        float d2 = max(b2.x, max(b2.y, b2.z));

        float d = min(d1, d2) * 0.5;

        if(d > 200.0) break;
        if(d < 0.01) d = 0.1;

        marchDist += d;

        // Color accumulation
        float iter = float(i) / 50.0;
        vec3 c1 = vec3(0.0, 0.2, 0.2) + colorShift * 0.1;
        vec3 c2 = vec3(0.8, 0.2, 0.5) + colorShift * 0.1;
        vec3 pal = mix(c1, c2, 1.0 - iter) * 3.5;

        col += pal * 0.005 / (0.2 + abs(d));
    }

    return vec4(col, 1.0);
}
