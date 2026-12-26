// @label Endless Rings
// @category patterns
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Rings with four colors and a zoom which never ends
// @help It moves by itself. To follow the music set Speed to 0 and connect to Zoom an LFO with the shape "saw", in beats.
// @help A slow LFO on Twist, from -0.5 to 0.5, bends the rings one way and then the other.
// @help Give the same value to two colors to have wider rings.

uniform float speed;   // -1..1 = 0.12; Loops of four rings per second, backwards if negative. Set it to 0 when a cable moves the zoom.
uniform float zoom;    // 0..1 = 0; Point of the loop: 1 is equal to 0
uniform float twist;   // -2..2 = 0.35; How much the rings turn towards the center
uniform int sides;     // 3..12 = 6
uniform float density; // 0.3..5 = 1.6; How many rings
uniform float shade;   // 0..1 = 0.28; Shadow on the inner edge of each ring
uniform vec3 color1;   // = #171438
uniform vec3 color2;   // = #ed525c
uniform vec3 color3;   // = #ffc259
uniform vec3 color4;   // = #29999e

vec3 paint(float ring) {
    float i = mod(ring, 4.0);
    return i < 0.5 ? color1 : i < 1.5 ? color2 : i < 2.5 ? color3 : color4;
}

vec4 render(vec2 uv) {
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    float depth = log2(max(length(p), 1e-5)) * density;
    float a = atan(p.y, p.x) + depth * twist;
    float sector = 6.2831853 / float(max(sides, 3));
    float side = cos(mod(a, sector) - sector * 0.5) / cos(sector * 0.5);
    // After four rings it starts again, and nobody can see it
    float ring = depth + log2(side) * density - fract(zoom + time * speed) * 4.0;
    float f = fract(ring), edge = max(fwidth(depth), 1e-4) * 1.5;
    vec3 color = mix(paint(floor(ring) - 1.0), paint(floor(ring)), smoothstep(0.0, edge, f));
    color *= mix(1.0 - shade, 1.0, f);
    return vec4(color * smoothstep(0.0, 0.05, length(p)), 1.0);
}
