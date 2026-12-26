// @label Radial Stripes
// @category patterns
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Rings with flat grays which change in turn

uniform float frequency; // 1..100 = 10
uniform float speed;     // 0..5 = 1

vec4 render(vec2 st) {
      // float d = floor((st.x + time * speed) * frequency) / frequency;
      float d = fract(floor(distance(st, vec2(0.5, 0.5)) * frequency) / frequency + time * speed);
    return vec4(d, d, d, 1.0);
}
