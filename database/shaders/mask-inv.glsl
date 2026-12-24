// @label Mask Inverse
// @category mix
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it

uniform sampler2D image;
uniform sampler2D mask;

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
    vec4 color2 = texture(mask, st);
    float luma = dot(color2.rgb, vec3(0.299, 0.587, 0.114));
    // White: transparent, black: visible
    float inv = 1.0 - luma;
    return vec4(color.rgb, color.a * inv);
}
