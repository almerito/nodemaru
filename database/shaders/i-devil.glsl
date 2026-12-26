// @label Devil
// @category curves
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Field of the devil’s curve, which moves

uniform float freq; // 0..3 = 1; Speed
uniform float wrap; // 0..12 = 4; Distance before the grays start again
uniform float k;    // 0..3 = 1
uniform float a;    // 0..9 = 3

vec4 render(vec2 st) {
    st = st*2.0 - 1.0;
    float x = st.x;
    float y = st.y;
    float u = pow(y, 4.0)- pow(x, 4.0) + a*y*y + k*x*x;
    u = mod(u, wrap*sin(freq*time-y*x)+wrap);
    return vec4(u, u, u, 1.0);
}
