// @label Dither 2 (Bayer)
// @category stylize
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Eight colors, with a pattern of 2×2 pixels

uniform sampler2D image;

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
    vec4 frag = vec4(st * resolution, 0.0, 1.0);
      float lum = 0.299 * color.r + 0.587 * color.g + 0.114 * color.b;
      int x = int(mod(frag.x, 2.0));
      int y = int(mod(frag.y, 2.0));
      float bayer = 0.0;
    if (x == 0) {
      if (y == 0) {
      }
      else if (y == 1) {
        bayer = 3.0 / 4.0;
      }
    }
    else if (x == 1) {
      if (y == 0) {
        bayer = 2.0 / 4.0;
      }
      else if (y == 1) {
        bayer = 1.0 / 14.0;
      }
    }
    bayer += 1.0 / 8.0;
    return vec4(
      step(bayer, color.r),
      step(bayer, color.g),
      step(bayer, color.b),
      color.a);
}
