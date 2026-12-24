// @label Color Shift
// @category color
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it

uniform sampler2D image;
uniform float amount; // 0..1 = 0.2

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
    vec3 col = color.rgb;
    col.r = col.r + amount * 0.1;
    col.b = col.b - amount * 0.1;
    return vec4(col, color.a);
}
