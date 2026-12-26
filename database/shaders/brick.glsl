// @label Brick
// @category patterns
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Wall of bricks

uniform float width;  // 0.01..1 = 0.25
uniform float height; // 0.01..1 = 0.08
uniform float gap;    // 0.001..0.1 = 0.01

vec4 render(vec2 st) {
    vec2 p = st-0.5;
    const float eps = 0.001;
    float BMWIDTH = width+gap;
    float BMHEIGHT = height+gap;
    float MWF = gap * 0.5 / BMWIDTH;
    float MHF = gap * 0.5 / BMHEIGHT;
    float bms = p.x / BMWIDTH;
    float bmt = p.y / BMHEIGHT;
    if(mod(bmt*0.5, 1.0) > 0.5)
      bms += 0.5;
    float sbrick = floor(bms);
    float tbrick = floor(bmt);
    bms -= sbrick;
    bmt -= tbrick;
    float w = smoothstep(MWF, MWF+eps, bms) - smoothstep(1.0-MWF-eps, 1.0-MWF, bms);
    float h = smoothstep(MHF, MHF+eps, bmt) - smoothstep(1.0-MHF-eps, 1.0-MHF, bmt);
    float d = w*h;
    return vec4(d, d, d, 1);
}
