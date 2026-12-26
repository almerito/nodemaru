// @label AbsLog
// @category geometry
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Folds the image in four and stretches it with a logarithm

uniform sampler2D image;
uniform float amount; // 0..10 = 1

vec2 move(vec2 st) {
      vec2 xy = st - vec2(0.5);
    xy.x = log(abs(xy.x) + amount);
    xy.y = log(abs(xy.y) + amount);
    xy += 0.5;
    return xy;
}

vec4 render(vec2 uv) {
    return texture(image, move(uv));
}
