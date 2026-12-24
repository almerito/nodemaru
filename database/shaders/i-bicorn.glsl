// @label Bicorn
// @category curves
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS

uniform float freq;  // 0..3 = 1
uniform float a_exp; // 0..3 = 1
uniform float a;     // 0..3 = 1

vec4 render(vec2 st) {
    st = st*4.0 - 2.0;
    float x = st.x;
    float y = st.y;
    float u = y*y*(a*a - x*x) - pow(x*x + sin(freq*time-y)*a*y - a, 3.0*a_exp);
    return vec4(u, u, u, 1.0);
}
