// @label Klein Bottle Surface
// @category curves
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Formula of a Klein bottle painted as moving colors: eyes and drops

uniform float freq; // 0..3 = 1; Speed
uniform float aa;   // 0..3 = 1

vec4 render(vec2 st) {
    st = st * 2.0 - 1.0;
    float u = (st.x*2.0*3.14);
    float v = (st.y*2.0*3.14);
    float r = (aa + cos(v / 2.0) * sin(u) - sin(v / 2.0) * sin(2.0 * u)) * cos(v);
    r = fract(r-freq*time);
    float g = (aa + cos(v / 2.0) * sin(u) - sin(v / 2.0) * sin(2.0 * u)) * sin(v);
    g = fract(g+freq*time);
    float b = sin(v / 2.0) * sin(u) + cos(v / 2.0) * sin(2.0 * u);
    b = fract(b + freq*time);
    return vec4(r, g, b, 1.0);
}
