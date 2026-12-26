// @label Hex Tile
// @category patterns
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Hexagons in four grays

uniform float tiles; // 1..50 = 10

vec4 render(vec2 st) {
    const vec2 s = vec2(1.0, sqrt(3.0));
    vec2 p = (st - 0.5) * tiles;
    vec4 hC = floor(vec4(p, p - vec2(0.5, 1)) / s.xyxy) + 0.5;
    vec4 h = vec4(p - hC.xy*s, p - (hC.zw + 0.5) * s);
    float d = length(h.xy) < length(h.zw) ?
              fract(p.x*0.5) < 0.5 ? 0.75 : 0.0 :
              fract(p.x*0.5-s.y-0.01) < 0.5 ? 0.25 : 1.0;
    return vec4(d, d, d, 1);
}
