// @label Phantom Tunnel
// @category scenes
// @author kasari39
// @url https://www.shadertoy.com/user/kasari39
// @description Tunnel of ice with mirrored walls

uniform float speed;      // 0..5 = 1
uniform float intensity;  // 0.1..3 = 1
uniform float complexity; // 2..8 = 5

mat2 rot2d(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}
float sdBox3(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}
vec2 pmod5(vec2 p) {
  float a = atan(p.x, p.y) + 3.14159 / 5.0;
  float n = 6.28318 / 5.0;
  a = floor(a / n) * n;
  return rot2d(-a) * p;
}

vec4 render(vec2 st) {
    vec2 p = (st - 0.5) * 2.0;
    p.x *= resolution.x / resolution.y;

    float t = time * speed;

    // Camera setup
    vec3 cPos = vec3(0.0, 0.0, -3.0 * t);
    vec3 cDir = normalize(vec3(0.0, 0.0, -1.0));
    vec3 cUp = vec3(sin(t), 1.0, 0.0);
    vec3 cSide = cross(cDir, cUp);
    vec3 ray = normalize(cSide * p.x + cUp * p.y + cDir);

    // Volumetric accumulation
    float acc = 0.0;
    float acc2 = 0.0;
    float rayT = 0.0;

    // Precompute rotation matrices using helpers
    mat2 rotXY = rot2d(t * 0.3);
    mat2 rotXZ = rot2d(t * 0.1);
    mat2 rotXZ2 = rot2d(t);

    int iters = int(clamp(complexity, 2.0, 8.0));

    for (int i = 0; i < 80; i++) {
      vec3 pos = cPos + ray * rayT;
      vec3 p1 = pos;

      // Modulo repetition
      p1.x = mod(p1.x - 5.0, 10.0) - 5.0;
      p1.y = mod(p1.y - 5.0, 10.0) - 5.0;
      p1.z = mod(p1.z, 16.0) - 8.0;

      // Polar modulo using helper
      p1.xy = pmod5(p1.xy);

      // IFS Box
      vec3 ifsP = p1;
      for (int j = 0; j < 8; j++) {
        if (j >= iters) break;
        ifsP = abs(ifsP) - 1.0;
        ifsP.xy = rotXY * ifsP.xy;
        ifsP.xz = rotXZ * ifsP.xz;
      }
      ifsP.xz = rotXZ2 * ifsP.xz;

      // Box SDF using helper
      float dist = sdBox3(ifsP, vec3(0.4, 0.8, 0.3));

      dist = max(abs(dist), 0.02);
      float a = exp(-dist * 3.0);

      // Highlight rings
      if (mod(length(pos) + 24.0 * t, 30.0) < 3.0) {
        a *= 2.0;
        acc2 += a;
      }
      acc += a;
      rayT += dist * 0.5;
    }

    vec3 col = vec3(acc * 0.01, acc * 0.011 + acc2 * 0.002, acc * 0.012 + acc2 * 0.005) * intensity;

    return vec4(col, 1.0);
}
