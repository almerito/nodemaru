// @label Shape
// @category shapes
// @author Nodemaru
// @description Regular polygon with transparent background
// @help The background is transparent: put it over other images with Layers.
// @help Many sides give a circle. For a beat, connect the bass of an Audio node to Size.

uniform int sides;       // 3..12 = 3
uniform float size;      // 0..1 = 0.5
uniform float softness;  // 0..1 = 0.01
uniform vec4 color;      // = #ffffff
uniform vec2 center;     // 0..1 = 0.5, 0.5

vec4 render(vec2 uv) {
    vec2 p = (uv - center) * vec2(aspect, 1.0) * 2.0;
    float sector = 6.2831853 / float(max(sides, 3));
    float angle = atan(p.x, -p.y);
    float distance = cos(floor(0.5 + angle / sector) * sector - angle) * length(p);
    float mask = 1.0 - smoothstep(size, size + softness + 1e-3, distance);
    return vec4(color.rgb, color.a * mask);
}
