// @label Fractal Pyramid
// @category scenes
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Cloud of blue lights which folds over itself

uniform float speed;    // 0..3 = 1
uniform float zoom;     // 0.5..3 = 1
uniform float colorMix; // 0..1 = 0.5

mat2 rot2d(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

vec4 render(vec2 st) {
    vec2 uv = (st - 0.5) * vec2(resolution.x / resolution.y, 1.0);
    float t = time * speed * 0.2;

    // Camera setup
    vec3 ro = vec3(0.0, 0.0, -50.0 * zoom);

    // Rotate camera around origin using helper
    ro.xz = rot2d(t) * ro.xz;

    // Camera vectors
    vec3 cf = normalize(-ro);
    vec3 cs = normalize(cross(cf, vec3(0.0, 1.0, 0.0)));
    vec3 cu = normalize(cross(cf, cs));

    // Ray direction
    vec3 uuv = ro + cf * 3.0 + uv.x * cs + uv.y * cu;
    vec3 rd = normalize(uuv - ro);

    // Raymarching
    float marchT = 0.0;
    vec3 col = vec3(0.0);
    float d = 1.0;

    // Precompute rotation matrices
    mat2 rotXZ = rot2d(t);
    mat2 rotXY = rot2d(t * 1.89);

    for (int i = 0; i < 64; i++) {
      vec3 p = ro + rd * marchT;

      // Map function - folding space
      vec3 mp = p;
      for (int j = 0; j < 8; j++) {
        mp.xz = rotXZ * mp.xz;
        mp.xy = rotXY * mp.xy;
        mp.xz = abs(mp.xz);
        mp.xz -= 0.5;
      }
      d = dot(sign(mp), mp) / 5.0 * 0.5;

      if (d < 0.02) break;
      if (d > 100.0) break;

      // Palette: mix cyan to magenta based on distance
      float palD = length(p) * 0.1;
      vec3 palCol = mix(vec3(0.2, 0.7, 0.9), vec3(1.0, 0.0, 1.0), palD * colorMix);
      col += palCol / (400.0 * d);

      marchT += d;
    }

    return vec4(col, 1.0);
}
