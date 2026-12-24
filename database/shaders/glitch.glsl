// @label Glitch
// @category filters
// @author Nodemaru
// @description Shifted lines and colors

uniform sampler2D image;
uniform float amount; // 0..1 = 0.3
uniform float speed;  // 0..30 = 8

float hash(vec2 p) {
    return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5453);
}

vec4 render(vec2 uv) {
    float step = floor(time * speed);
    float line = hash(vec2(floor(uv.y * 24.0), step));
    float shift = line > 1.0 - amount ? (hash(vec2(line, step)) - 0.5) * amount * 0.5 : 0.0;
    vec4 c = texture(image, uv + vec2(shift, 0.0));
    c.r = texture(image, uv + vec2(shift + amount * 0.02, 0.0)).r;
    c.b = texture(image, uv + vec2(shift - amount * 0.02, 0.0)).b;
    return c;
}
