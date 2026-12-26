// @label Set Alpha
// @category color
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Makes the whole image more or less transparent

uniform sampler2D image;
uniform float alpha; // 0..1 = 1

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
    return vec4(color.rgb, color.a * alpha);
}
