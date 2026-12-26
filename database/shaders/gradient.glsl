// @label Gradient
// @category colors
// @author Nodemaru
// @description Two colors, straight or circular
// @help Good as a background in Layers, as a mask, or before Color Cycle.

uniform vec4 from;    // = #1a2a6c
uniform vec4 to;      // = #fdbb2d
uniform float angle;  // 0..360 = 90
uniform int type;     // linear | radial = linear

vec4 render(vec2 uv) {
    vec2 p = uv - 0.5;
    float a = radians(angle);
    float t = type == 0 ? dot(p, vec2(cos(a), sin(a))) + 0.5 : length(p * vec2(aspect, 1.0)) * 2.0;
    return mix(from, to, clamp(t, 0.0, 1.0));
}
