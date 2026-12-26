// @label Circle
// @category curves
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Ovals which grow from the center and fill the frame

uniform float freq; // 0..3 = 1; Speed

vec4 render(vec2 st) {
    st = st*2.0 - 1.0;
    float x = st.x;
    float y = st.y;
    float u = x*x + y*y - 1.0;
    u = fract(freq*time-u);
    return vec4(u, u, u, 1.0);
}
