// @label Pixel Sort X
// @category stylize
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description One step of a horizontal pixel sort: bright pixels change place with the next ones
// @help It makes a single step at each frame: alone, it changes the image very little.

uniform sampler2D image;
uniform float threshold; // 0..1 = 0.2; Darker pixels stay in their place
uniform int frame;       // 0..100 = 0; Even and odd numbers move different pixels
uniform float dirX;      // -1..1 = 1
uniform float dirY;      // -1..1 = 0

vec4 render(vec2 st) {
    vec4 frag = vec4(st * resolution, 0.0, 1.0);
      vec2 uv2 = frag.xy / resolution.xy;
      float fParity = mod(float(frame), 2.) * 2. - 1.;
      float vp = mod(floor(uv2.x * resolution.x), 2.0) * 2. - 1.;
      vec2 dir = vec2(dirX, dirY);
    dir *= fParity * vp;
    dir /= resolution.xy;
      vec4 curr = texture(image, uv2);
      vec4 comp = texture(image, uv2 + dir);
      float gCurr = (curr.r + curr.g + curr.b) / 3.; // gscale(curr.rgb);
      float gComp = (comp.r + comp.g + comp.b) / 3.; // gscale(comp.rgb);
    if (uv2.x + dir.x < 0.0 || uv2.x + dir.x > 1.0) {
      return curr;
    }
    if (dir.x < 0.0) {
      if (gCurr > threshold && gComp > gCurr) {
        return comp;
      } else {
        return curr;
      }
    }
    else {
      if (gComp > threshold && gCurr >= gComp) {
        return comp;
      } else {
        return curr;
      }
    }
}
