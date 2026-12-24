// @label Repeat
// @category geometry
// @author Nodemaru
// @description Grid of copies

uniform sampler2D image;
uniform vec2 count;  // 1..20 = 3, 3
uniform vec2 offset; // 0..1 = 0, 0

vec4 render(vec2 uv) {
    vec2 p = uv * count;
    p += offset * mod(floor(p.yx), 2.0);
    return texture(image, fract(p));
}
