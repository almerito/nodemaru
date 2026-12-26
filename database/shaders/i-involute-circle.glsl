// @label Involute Circle
// @category curves
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Two soft rings side by side, which move

uniform float freq; // 0..3 = 1; Speed
uniform float wrap; // 0..30 = 10; Distance before the grays start again

vec4 render(vec2 st) {
    st = st * 4.0 - 2.0;
    float x = st.x;
    float y = st.y;
    float r = length(st);
    float theta = atan(y/x);
    float u = r*r - cos(theta+freq*time)*theta - 1.0;
    u = 1.0-mod(u, wrap);
    //u = fract(u-time);
    return vec4(u, u, u, 1.0);
}
