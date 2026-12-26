// @label SWave
// @category geometry
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Folds the image along curved lines which cross the center

uniform sampler2D image;
uniform float amount; // 0..10 = 1

vec2 move(vec2 st) {
      vec2 xy = st - vec2(0.5);
    xy = mix(xy.xx, xy.yy, amount * dot(xy, xy.yx));
    return xy + vec2(0.5);
}

vec4 render(vec2 uv) {
    return texture(image, move(uv));
}
