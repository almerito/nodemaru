// @label Pulse
// @category patterns
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description One vertical line with sharp edges

uniform float edge;    // 0..1 = 0.5; Position
uniform float width;   // 0..0.5 = 0.05
uniform float epsilon; // 0.0001..0.01 = 0.001; Softness of the edges

vec4 render(vec2 st) {
    float ea = abs(epsilon);
    float wa = abs(width);
    float d0 = smoothstep(edge-ea, edge+ea, st.x);
    float d1 = smoothstep(edge+wa-ea, edge+wa+ea, st.x);
    float d = d0-d1;
    return vec4(d, d, d, 1);
}
