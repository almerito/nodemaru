// @label Dither 4 (Bayer)
// @category stylize
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Eight colors, with a pattern of 4×4 pixels

uniform sampler2D image;

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
    vec4 frag = vec4(st * resolution, 0.0, 1.0);
      int x = int(mod(frag.x, 4.0));
      int y = int(mod(frag.y, 4.0));
      float bayer = 1.0 / 32.0;
    if (x == 0) {
      if (y == 0) {
      }
      else if (y == 1) {
        bayer = 8.0 / 16.0 + 1.0 / 32.0;
      }
      else if (y == 2) {
        bayer = 2.0 / 16.0 + 1.0 / 32.0;
      }
      else if (y == 3) {
        bayer = 10.0 / 16.0 + 1.0 / 32.0;
      }
    }
    else if (x == 1) {
      if (y == 0) {
        bayer = 12.0 / 16.0 + 1.0 / 32.0;
      }
      else if (y == 1) {
        bayer = 4.0 / 16.0 + 1.0 / 32.0;
      }
      else if (y == 2) {
        bayer = 14.0 / 16.0 + 1.0 / 32.0;
      }
      else if (y == 3) {
        bayer = 6.0 / 16.0 + 1.0 / 32.0;
      }
    }
    else if (x == 2) {
      if (y == 0) {
        bayer = 3.0 / 16.0 + 1.0 / 32.0;
      }
      else if (y == 1) {
        bayer = 11.0 / 16.0 + 1.0 / 32.0;
      }
      else if (y == 2) {
        bayer = 1.0 / 16.0 + 1.0 / 32.0;
      }
      else if (y == 3) {
        bayer = 9.0 / 16.0 + 1.0 / 32.0;
      }
    }
    else if (x == 3) {
      if (y == 0) {
        bayer = 15.0 / 16.0 + 1.0 / 32.0;
      }
      else if (y == 1) {
        bayer = 7.0 / 16.0 + 1.0 / 32.0;
      }
      else if (y == 2) {
        bayer = 13.0 / 16.0 + 1.0 / 32.0;
      }
      else if (y == 3) {
        bayer = 5.0 / 16.0 + 1.0 / 32.0;
      }
    }
    return vec4(
      step(bayer, color.r),
      step(bayer, color.g),
      step(bayer, color.b),
      color.a);
}
