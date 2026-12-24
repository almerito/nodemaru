// @label Transform
// @category geometry
// @author Nodemaru
// @description Move, scale and rotate

uniform sampler2D image;
uniform vec2 position; // -1..1 = 0, 0
uniform float scale;    // 0.05..5 = 1
uniform float rotation; // 0..360 = 0
uniform float spin;     // -360..360 = 0

vec4 render(vec2 uv) {
    vec2 p = (uv - 0.5 - position) * vec2(aspect, 1.0);
    float a = radians(rotation + spin * time);
    p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p / max(scale, 1e-3);
    return texture(image, p / vec2(aspect, 1.0) + 0.5);
}
