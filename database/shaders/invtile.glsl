// @label InvTile
// @category geometry
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Four mirrored copies, stretched as the amount grows

uniform sampler2D image;
uniform float amount; // 0..10 = 1

vec2 move(vec2 st) {
      vec2 xy = st - vec2(0.5);
    return mix(abs(xy), exp(abs(xy)), amount) + vec2(0.5);
}

vec4 render(vec2 uv) {
    return texture(image, move(uv));
}
