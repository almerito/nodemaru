// @label Cross Cap Surface
// @category curves
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Formula of a cross cap painted as moving colors

uniform float freq; // 0..3 = 1; Speed
uniform float aa;   // 0..3 = 1

vec4 render(vec2 st) {
    st = st * 2.0 - 1.0;
    float u = (st.x*2.0*3.14);
    float v = (st.y*2.0*3.14);
    float r = (aa * aa) * (sin(u) * sin(2.0 * v) / 2.0);
    r = fract(r-freq*time);
    float g = (aa * aa) * (sin(2.0 * u) * cos(v) * cos(v));
    g = fract(g-freq*time);
    float b = (aa * aa) * (cos(2.0 * u) * cos(v) * cos(v));
    b = fract(b + freq*time);
    return vec4(r, g, b, 1.0);
}
