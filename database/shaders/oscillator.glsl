// @label Oscillator
// @category patterns
// @author Nodemaru
// @description Moving bands with separated color phases
// @help A good first node. Try it before Kaleidoscope, Displace or Pixelate.

uniform float frequency; // 0..100 = 12
uniform float speed;     // -2..2 = 0.2
uniform float spread;    // 0..1 = 0.15

vec4 render(vec2 uv) {
    float phase = uv.x * frequency + time * speed * 6.2831853;
    vec3 shift = vec3(0.0, 1.0, 2.0) * spread * 6.2831853;
    return vec4(0.5 + 0.5 * sin(phase + shift), 1.0);
}
