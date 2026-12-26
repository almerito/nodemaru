// @label Sepia
// @category color
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description The brown of old photographs

uniform sampler2D image;
uniform float amount; // 0..1 = 1

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
    const mat3 sepiaMat = mat3(
      0.393, 0.769, 0.189,
      0.349, 0.686, 0.168,
      0.272, 0.534, 0.131);
    vec3 se = color.rgb * sepiaMat;
    return vec4(amount * se + (1.0 - amount) * color.rgb, color.a);
}
