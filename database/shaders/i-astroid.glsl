// @label Astroid
// @category curves
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Four soft petals which grow and wrap

uniform float freq; // 0..3 = 1; Speed
uniform float wrap; // 0..3 = 1; Distance before the grays start again
uniform float amp;  // 0..3 = 1

vec4 render(vec2 st) {
    st = st*2.0 - 1.0;
    float x = st.x;
    float y = st.y;
    float u = pow(pow(x, 2.0), .33) + pow(pow(y, 2.0), .33*sin(freq*time-x))- pow(pow(amp*sin(freq*time), 2.0), .33);
    u = mod(u, wrap*5.0);
    return vec4(u, u, u, 1.0);
}
