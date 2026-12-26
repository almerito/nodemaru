// @label SDF Move
// @category patterns
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Soft dark points which slide on five rows

uniform float speed1; // -2..2 = 0.73
uniform float speed2; // -2..2 = 1
uniform float speed3; // -2..2 = -0.53

vec4 render(vec2 _st) {
      vec2 st = _st;
      float d = distance(vec2(fract(st.x + speed3 * time), st.y), vec2(0.0, 0.1));
    d = min(d, distance(vec2(fract(st.x + speed2 * time), st.y), vec2(0.0, 0.3)));
    d = min(d, distance(vec2(fract(st.x + speed1 * time), st.y), vec2(0.0, 0.5)));
    d = min(d, distance(vec2(fract(st.x + speed2 * time), st.y), vec2(0.0, 0.7)));
    d = min(d, distance(vec2(fract(st.x + speed3 * time), st.y), vec2(0.0, 0.9)));
    d = pow(d, 0.4);
    return vec4(d, d, d, 1);
}
