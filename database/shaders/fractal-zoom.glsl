// @label Fractal Zoom
// @category scenes
// @author kishimisu
// @url https://www.shadertoy.com/user/kishimisu
// @description Neon lines which repeat inside themselves

uniform float speed;      // 0..2 = 0.4
uniform float scale;      // 1.1..3 = 1.5
uniform float iterations; // 1..8 = 4

vec3 palette(float t, vec3 a, vec3 b, vec3 c, vec3 d) {
  return a + b * cos(6.28318 * (c * t + d));
}

vec4 render(vec2 st) {
    vec2 uv = (st - 0.5) * 2.0;
    uv.x *= resolution.x / resolution.y;
    vec2 uv0 = uv;
    vec3 finalColor = vec3(0.0);

    float t = time * speed;
    int iters = int(clamp(iterations, 1.0, 8.0));

    for (int i = 0; i < 8; i++) {
      if (i >= iters) break;

      uv = fract(uv * scale) - 0.5;

      float d = length(uv) * exp(-length(uv0));

      // IQ cosine palette using helper
      float palT = length(uv0) + float(i) * 0.4 + t;
      vec3 col = palette(palT, vec3(0.5), vec3(0.5), vec3(1.0), vec3(0.263, 0.416, 0.557));

      d = sin(d * 8.0 + t) / 8.0;
      d = abs(d);
      d = pow(0.01 / d, 1.2);

      finalColor += col * d;
    }

    return vec4(finalColor, 1.0);
}
