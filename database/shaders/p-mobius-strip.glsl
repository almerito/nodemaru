// @label Mobius Strip Surface
// @category curves
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Formula of a Möbius strip painted as moving colors

uniform float freq; // 0..3 = 1; Speed
uniform float a;    // 0..3 = 1

vec4 render(vec2 st) {
    st = st * 2.0 - 1.0;
    float x = (st.x*2.0*3.14);
    float y = (st.y*2.0*3.14);
    float r = (1.0+a*cos(x)/2.0)*cos(y);
    r = fract(r-freq*time);
    float g = (1.0+a*cos(x)/2.0)*sin(y);
    g = fract(g+freq*time);
    float b = a*sin(x);
    b = fract(b+freq*time);
    return vec4(r, g, b, 1.0);
}
