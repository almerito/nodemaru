// @label Steiner Surface
// @category curves
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Formula of a Steiner surface painted as moving colors: rows of leaves

uniform float freq; // 0..3 = 1; Speed
uniform float aa;   // 0..3 = 1

vec4 render(vec2 st) {
    st = st * 2.0 - 1.0;
    float u = (st.x*2.0*3.14);
    float v = (st.y*2.0*3.14);
    float r = (aa * aa / 2.0) * (sin(2.0 * u) * cos(v) * cos(v));
    r = fract(r-freq*sin(time-u));
    float g = (aa * aa / 2.0) * (sin(u) * sin(2.0 * v));
    g = fract(g-freq*sin(time-r));
    float b = (aa * aa / 2.0) * (cos(u) * sin(2.0 * v));
    b = fract(b + freq*sin(time+g));
    return vec4(r, g, b, 1.0);
}
