// @label Triangle
// @category patterns
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Vertical bands which go from black to white and back, in a straight line

uniform float frequency; // 1..100 = 10
uniform float speed;     // 0..2 = 0.1

vec4 render(vec2 st) {
      float c = abs(mod(1.0 + (st.x + time * speed) * 2.0 * frequency, 2.0) - 1.0);
    return vec4(c, c, c, 1.0);
}
