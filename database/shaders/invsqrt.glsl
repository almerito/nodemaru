// @label InvSqrt
// @category geometry
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Folds the image in four and turns it inside out

uniform sampler2D image;
uniform float amount; // 0..5 = 0.5

vec2 move(vec2 st) {
      vec2 xy = st - vec2(0.5);
    xy = inversesqrt(abs(xy) + vec2(amount));
    return xy + vec2(0.5);
}

vec4 render(vec2 uv) {
    return texture(image, move(uv));
}
