// @label Cissoid
// @category curves
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Field of the cissoid, two waists of thin lines which move

uniform float freq; // 0..3 = 1; Speed
uniform float a;    // 0..3 = 1
uniform float wrap; // 0..30 = 10; Distance before the grays start again

vec4 render(vec2 st) {
    st = st*10.0 - 5.0;
    float x = st.x;
    float y = st.y;
    float r = length(st);
    float theta = atan(y/x);
    float u = r - 2.0*a*tan(theta)*sin(theta);
    u = mod(u, wrap*sin(freq*time-x)+wrap+1.0);
    return vec4(u, u, u, 1.0);
}
