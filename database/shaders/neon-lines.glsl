// @label Neon Lines
// @category scenes
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Neon lines which wave

uniform float speed; // 0..3 = 1
uniform float lines; // 1..20 = 10
uniform float hue;   // 0..1 = 0.5

float hash21(float p) {
  return fract(sin(p * 127.1) * 43758.5453);
}
vec3 hsv2rgb(float h, float s, float v) {
  float hh = fract(h) * 6.0;
  float sector = floor(hh);
  float ff = hh - sector;
  float p = v * (1.0 - s);
  float q = v * (1.0 - s * ff);
  float t = v * (1.0 - s * (1.0 - ff));
  if (sector == 0.0) return vec3(v, t, p);
  if (sector == 1.0) return vec3(q, v, p);
  if (sector == 2.0) return vec3(p, v, t);
  if (sector == 3.0) return vec3(p, q, v);
  if (sector == 4.0) return vec3(t, p, v);
  return vec3(v, p, q);
}

vec4 render(vec2 st) {
    vec2 uv = (st - 0.5) * vec2(resolution.x / resolution.y, 1.0);
    float t = time * speed;
    vec3 col = vec3(0.02);

    float numLines = clamp(lines, 1.0, 20.0);

    for (float i = 0.0; i < 20.0; i++) {
      if (i >= numLines) break;

      // Random seeds using helper
      float seed = hash21(i);
      float seed2 = hash21(i * 2.45);

      // Wave parameters
      float freq = 3.0 * (0.5 + seed);
      float amp = 0.3 * (0.3 + seed2 * 0.7);
      float phase = seed * 6.28 + t * (0.5 + seed * 0.5);

      float lineY = sin(uv.x * freq + phase) * amp;
      lineY += (seed - 0.5) * 1.5;

      float d = abs(uv.y - lineY);

      // Glow
      float lineGlow = 0.02 / (d + 0.001);
      lineGlow = pow(lineGlow, 1.5) * 0.5;

      // Pulse
      float pulse = 0.5 + 0.5 * sin(t * 2.0 + i * 1.5);
      lineGlow *= 0.5 + pulse * 0.5;

      // Trail
      float trail = smoothstep(-1.5, 0.5, uv.x + sin(t + seed * 6.28) * 0.3);
      lineGlow *= trail;

      // Color using helper
      float lineHue = hue + i * 0.08 + t * 0.05;
      vec3 lineCol = hsv2rgb(lineHue, 0.8, 1.0);

      col += lineCol * lineGlow;
    }

    col = pow(col, vec3(0.9));
    col = clamp(col, 0.0, 1.0);

    return vec4(col, 1.0);
}
