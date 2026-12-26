// @label Supernova Tunnel
// @category scenes
// @author Danguafer
// @url https://www.shadertoy.com/user/Danguafer
// @description Star with rays and rings of light which come closer

uniform float speed;      // 0..5 = 1
uniform float zoom;       // 1..30 = 9
uniform float brightness; // 0.001..0.1 = 0.01

vec4 render(vec2 st) {
    float t = time * speed;
    vec2 r = resolution.xy;
    vec3 c = vec3(0.0);
    float l = 0.0;
    float z = t;

    // RGB chromatic separation loop
    for (int i = 0; i < 3; i++) {
      vec2 uv = st;
      vec2 p = st;
      p -= 0.5;
      p.x *= r.x / r.y;
      z += 0.07;
      l = length(p);
      uv += p / l * (sin(z) + 1.0) * abs(sin(l * zoom - z - z));

      if (i == 0) c.r = brightness / length(mod(uv, 1.0) - 0.5);
      else if (i == 1) c.g = brightness / length(mod(uv, 1.0) - 0.5);
      else c.b = brightness / length(mod(uv, 1.0) - 0.5);
    }

    return vec4(c / l, 1.0);
}
