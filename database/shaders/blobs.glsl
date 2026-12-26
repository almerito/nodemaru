// @label Blobs
// @category curves
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Three soft dark drops which turn and melt together

uniform float speed; // 0..2 = 0.1
uniform float tresh; // 0..1 = 0.2; Size of the drops
uniform float soft;  // 0..0.5 = 0.05; Softness of the edge

vec4 render(vec2 _st) {
        float edge = 0.2;
        float border = 0.05;
        float vv = 0.5;
        vec2 st = _st - 0.5;
        int dir = 1;
        float speed0 = speed * time;
    vv *= distance(st * 2.0,
      vec2(cos(speed0), sin(speed0)));
        float speed1 = -2.0 * speed * time;
    vv *= distance(st * 2.0,
      vec2(cos(speed1), sin(speed1)));
        float speed2 = 3.0 * speed * time;
    vv *= distance(st * 2.0,
      vec2(cos(speed2), sin(speed2)));
        float gray = smoothstep(tresh - soft,
        tresh + soft,
        vv);
    return vec4(gray, gray, gray, 1.0);
}
