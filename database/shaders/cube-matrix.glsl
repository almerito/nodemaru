// @label Cube Matrix
// @category scenes
// @author phreax
// @url https://www.shadertoy.com/user/phreax
// @description Three cubes which turn, drawn with small green squares

uniform float speed;       // 0..5 = 1
uniform float gridDensity; // 10..200 = 50
uniform vec3 tint;         // = #00ff00

mat2 rot2d(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}
float sdBox3(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

vec4 render(vec2 st) {
    vec2 uv = (st - 0.5) * vec2(resolution.x / resolution.y, 1.0);
    float t = time * speed;

    // Raymarching setup
    vec3 ro = vec3(0.0, 0.0, -4.0);
    vec3 rd = normalize(vec3(uv, 1.0));

    float rayT = 0.0;
    float d = 0.0;
    vec3 col = vec3(0.0);
    vec3 p = vec3(0.0);

    // Precompute rotation matrices using helper
    mat2 rot1 = rot2d(t);
    mat2 rot2 = rot2d(-0.5 * t);
    mat2 rot3 = rot2d(0.5 * t);

    // Raymarching loop
    for (int i = 0; i < 80; i++) {
      p = ro + rayT * rd;
      vec3 bp = p;

      // Cube 1 - small, fast rotation
      vec3 p1 = bp;
      p1.xy = rot1 * p1.xy;
      p1.xz = rot1 * p1.xz;
      float d1 = sdBox3(p1, vec3(0.33));

      // Cube 2 - medium, at z=5
      vec3 p2 = bp;
      p2.z -= 5.0;
      p2.xy = rot2 * p2.xy;
      p2.xz = rot2 * p2.xz;
      float d2 = sdBox3(p2, vec3(1.5));

      // Cube 3 - large, at z=9
      vec3 p3 = bp;
      p3.z -= 9.0;
      p3.xy = rot3 * p3.xy;
      p3.xz = rot2 * p3.xz;
      float d3 = sdBox3(p3, vec3(3.0));

      d = min(min(d1, d2), d3);
      rayT += d;
      if (d < 0.0001 || rayT > 20.0) break;
    }

    if (d < 0.0001) {
      // Simple lighting based on position
      float dif = 0.5 + 0.5 * p.y / (length(p) + 0.001);
      float fog = exp(-0.01 * rayT * rayT) * 0.1;
      float c = dif + fog;

      // Grid pattern
      float gridScale = mix(20.0, 100.0, sin(0.5 * t) * 0.5 + 0.5) * gridDensity / 50.0;
      vec2 gp = abs(fract(uv * gridScale) - 0.5);
      float grid = max(gp.x, gp.y) - 0.4 * c;
      col += smoothstep(0.0, 0.01, grid);
      col += 1.0 - c;
      col = 1.0 - col;
    }

    return vec4(col * tint, 1.0);
}
