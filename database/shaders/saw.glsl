// @label Sawtooth
// @category patterns
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Vertical bands which go from black to white and start again

uniform float frequency; // 1..100 = 10
uniform float speed;     // 0..2 = 0.1

vec4 render(vec2 st) {
      float d = fract((st.x + time * speed) * frequency);
    return vec4(d, d, d, 1.0);
}
