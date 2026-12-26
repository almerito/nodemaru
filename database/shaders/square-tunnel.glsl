// @label Square Tunnel
// @category scenes
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Squares of light, one inside the other, which move away

uniform float speed;    // 0..3 = 1
uniform float spacing;  // 0.5..0.99 = 0.9; Close to 1: squares close to each other
uniform float rotation; // -5..5 = 0

mat2 rot2d(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

vec4 render(vec2 st) {
    vec2 u = (st * 2.0 - 1.0) * vec2(resolution.x / resolution.y, 1.0);
    vec4 o = vec4(0.0);
    float r = 0.9;
    float t = time * speed;

    // Rotation matrix using helper
    mat2 rot = rot2d(rotation * t * 0.1);

    for (float i = 0.0; i < 20.0; i++) {
        // Distance to square border
        float d = abs(max(abs(u.x), abs(u.y)) - r);

        // Glow
        float intensity = 0.0014 / max(d, 0.0001);

        // Color variation
        vec3 col = vec3(intensity);
        col *= 0.5 + 0.5 * cos(vec3(0,2,4) + i * 0.2 + t);

        o += vec4(col, 0.0);

        // Move center
        vec2 motion = 0.4 * abs(fract(t * (0.3 + vec2(-i, i) * 0.001)) - 0.5) - 0.1;
        u -= motion * r;

        // Apply rotation
        if(rotation != 0.0) u *= rot;

        // Scale down
        r *= spacing;
    }

    o.a = 1.0;
    return o;
}
