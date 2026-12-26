// @label Freeth Nephroid
// @category curves
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Curved blades which turn around the center

uniform float freq1; // 0..3 = 1; Speed of the first movement
uniform float freq2; // 0..3 = 1; Speed of the second movement
uniform float a;     // 0..6 = 2

vec4 render(vec2 st) {
    st = st * 2.0 - 1.0;
    float x = st.x;
    float y = st.y;
    float r = length(st);
    float theta = atan(y / x);
    float u = r - a * (1.0 + 2.0*sin(.5*theta-.5*freq2*time));
    u = fract(u-freq1*time);
    return vec4(u, u, u, 1.0);
}
