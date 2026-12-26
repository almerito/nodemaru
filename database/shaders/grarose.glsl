// @label Gradient Rose
// @category color
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Replaces the brightness with a gradient from black to violet, orange and yellow

uniform sampler2D image;
uniform float amount; // 0..1 = 1

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
    const float d3 = 1.0 / 3.0;
    float gray = d3 * (color.r + color.g + color.b);
    vec3 co = vec3(1.0);
    if (gray < 0.0) {
        co.r = 54.0 / 255.0;
    } else if (gray < 20049.0 / 82979.0) {
        co.r = (829.79 * gray + 54.51) / 255.0;
    }
    if (gray < 20049.0 / 82979.0) {
        co.g = 0.0;
    } else if (gray < 327013.0 / 810990.0) {
        co.g = (8546482679670.0 / 10875673217.0 * gray - 2064961390770.0 / 10875673217.0) / 255.0;
    } else if (gray <= 1.0) {
        co.g = (103806720.0 / 483977.0 * gray + 19607415.0 / 483977.0) / 255.0;
    }
    if (gray < 0.0) {
        co.b = 54.0 / 255.0;
    } else if (gray < 7249.0 / 82979.0) {
        co.b = (829.79 * gray + 54.51) / 255.0;
    } else if (gray < 20049.0 / 82979.0) {
        co.b = 127.0 / 255.0;
    } else if (gray < 327013.0 / 810990.0) {
        co.b = (792.02249341361393720147485376583 * gray - 64.364790735602331034989206222672) / 255.0;
    }
    return vec4(amount * clamp(co, 0.0, 1.0) + (1.0 - amount) * color.rgb, color.a);
}
