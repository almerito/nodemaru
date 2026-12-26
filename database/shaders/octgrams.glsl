// @label Octgrams
// @category scenes
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Faint cubes in a blue which breathes: a background

uniform float speed;      // 0..3 = 1
uniform float zoom;       // 0.5..3 = 1.5
uniform float brightness; // 0.1..3 = 1

mat2 rot2d(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

vec4 render(vec2 st) {
    vec2 p = (st * 2.0 - 1.0) * vec2(resolution.x / resolution.y, 1.0);
    float t = time * speed;

    // Camera movement
    vec3 ro = vec3(0.0, -0.2, t * 4.0);
    vec3 ray = normalize(vec3(p, zoom));

    // Rotate ray using helper
    ray.xy = rot2d(sin(t * 0.03) * 5.0) * ray.xy;
    ray.yz = rot2d(sin(t * 0.05) * 0.2) * ray.yz;

    float accumulation = 0.0;

    // Fixed rotation matrix for box
    mat2 boxRot = rot2d(0.8);

    // Simplified raymarching
    for (int i = 0; i < 20; i++) {
      float marchT = float(i) * 0.5;
      vec3 pos = ro + ray * marchT;

      // Modulo repetition
      pos = mod(pos - 2.0, 4.0) - 2.0;

      // Simple distance estimation (box-like)
      vec3 q = abs(pos);
      q.xy *= boxRot;
      float boxDist = max(max(q.x, q.y), q.z) - 0.4;

      // Accumulate color
      accumulation += exp(-abs(boxDist) * 23.0);
    }

    vec3 col = vec3(accumulation * 0.02 * brightness);
    col += vec3(0.0, 0.2 * abs(sin(t)), 0.5 + sin(t) * 0.2);

    return vec4(col, 1.0);
}
