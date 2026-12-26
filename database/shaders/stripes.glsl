// @label Stripes
// @category patterns
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Vertical stripes with flat grays which change in turn

uniform float frequency; // 1..100 = 10
uniform float speed;     // 0..5 = 1

vec4 render(vec2 st) {
      // float d = floor((st.x + time * speed) * frequency) / frequency;
      float d = fract(floor(st.x * frequency) / frequency + time * speed);
    return vec4(d, d, d, 1.0);
}
