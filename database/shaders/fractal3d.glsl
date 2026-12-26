// @label 3D Fractal
// @category scenes
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Warm soft spheres, a fractal which moves

uniform float speed;  // 0..5 = 1
uniform float zoom;   // 0.1..3 = 1
uniform float detail; // 1..20 = 3

mat2 rot2d(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

vec4 render(vec2 st) {
    vec2 uv = (st - 0.5) * vec2(resolution.x / resolution.y, 1.0) * zoom;
    float t = time * speed * 0.2;

    // Rotate UV using helper
    uv = rot2d(t) * uv;

    // Fractal iterations
    vec3 col = vec3(0.0);
    float dist = 1000.0;
    int iterations = int(clamp(detail, 1.0, 20.0));

    for (int i = 0; i < 20; i++) {
      if (i >= iterations) break;

      // Fold and scale
      uv = abs(uv);
      uv = uv - 0.5;
      uv = uv * 1.5;

      // Add rotation per iteration using helper
      float fi = float(i);
      uv = rot2d(t * 0.5 + fi * 0.3) * uv;

      // Calculate distance
      float d = length(uv);
      dist = min(dist, d);
    }

    // Colorize based on distance
    float brightness = 1.0 / (dist * 2.0 + 0.5);
    col = vec3(brightness, brightness * 0.8, brightness * 0.5);
    col = pow(col, vec3(0.8)) * 1.2;

    return vec4(col, 1.0);
}
