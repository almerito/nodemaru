// @label Turning Tiles
// @category patterns
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Checkerboard where the dark squares turn, then the light ones, in a loop without an end
// @help It moves by itself. To follow the music set Speed to 0 and connect to Turn an LFO with the shape "saw", from 0 to 2, in beats.
// @help With two colors close to each other it is a quiet background.

uniform float speed; // 0..2 = 0.5; Turns per second. Set it to 0 when a cable moves the turn.
uniform float turn;  // 0..2 = 0; From 0 to 1 the dark squares turn, from 1 to 2 the light ones: 2 is equal to 0
uniform float size;  // 1..12 = 4; Squares from the bottom to the top
uniform vec3 dark;   // = #e8503a
uniform vec3 light;  // = #ffe9c7

vec4 render(vec2 uv) {
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * size;
    float now = turn + time * speed;
    float isSecond = step(1.0, mod(now, 2.0));
    float t = fract(now);
    t = t * t * t * (t * (6.0 * t - 15.0) + 10.0);
    // Nearest square of the color which is turning
    p.x += isSecond;
    vec2 q = vec2(p.x + p.y, p.x - p.y) * 0.5;
    vec2 near = floor(q + 0.5);
    vec2 d = p - vec2(near.x + near.y, near.x - near.y);
    float a = t * 1.5707963;
    d = abs(mat2(cos(a), -sin(a), sin(a), cos(a)) * d);
    float edge = fwidth(p.y);
    float inside = 1.0 - smoothstep(0.5 - edge, 0.5 + edge, max(d.x, d.y));
    return vec4(isSecond < 0.5 ? mix(light, dark, inside) : mix(dark, light, inside), 1.0);
}
