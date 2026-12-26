// @label Repeat
// @category geometry
// @author Nodemaru
// @description Grid of copies
// @help Offset moves one row, or one column, every two: 0.5 on X gives a wall of bricks.

uniform sampler2D image;
uniform vec2 count;  // 1..20 = 3, 3
uniform vec2 offset; // 0..1 = 0, 0; Moves one row or column every two

vec4 render(vec2 uv) {
    vec2 p = uv * count;
    p += offset * mod(floor(p.yx), 2.0);
    return texture(image, fract(p));
}
