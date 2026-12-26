// @label Center Mag
// @category geometry
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Magnifying glass over a part of the image

uniform sampler2D image;
uniform float r;  // 0..1 = 0.4; Radius of the lens
uniform float h;  // 0..1 = 0.2; Height of the lens
uniform float cx; // 0..1 = 0; Horizontal distance from the center
uniform float cy; // 0..1 = 0; Vertical distance from the center

vec2 move(vec2 st) {
    float hValue = h;
      vec2 xy = st - vec2(cx + 0.5, cy + 0.5);
    hValue = r + hValue;
      float hr = r * sqrt(1.0 - ((r - hValue) / r) * ((r - hValue) / r));
      float rr = length(xy);
    return (rr < hr ? xy * (r - hValue) / sqrt(r * r - rr * rr) : xy) + vec2(cx + 0.5, cy + 0.5);
}

vec4 render(vec2 uv) {
    return texture(image, move(uv));
}
