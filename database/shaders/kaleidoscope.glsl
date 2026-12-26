// @label Kaleidoscope
// @category geometry
// @author Nodemaru
// @description Mirrored sectors
// @help Any image works. Put a Transform or a Scroll before it: the drawing keeps changing.

uniform sampler2D image;
uniform float sectors; // 1..24 = 6
uniform float rotation; // 0..360 = 0

vec4 render(vec2 uv) {
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    float sector = 6.2831853 / max(sectors, 1.0);
    float a = mod(atan(p.y, p.x) + radians(rotation), sector);
    a = abs(a - sector * 0.5);
    return texture(image, length(p) * vec2(cos(a), sin(a)) / vec2(aspect, 1.0) + 0.5);
}
