// @label Chroma Key
// @category color
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it

uniform sampler2D image;
uniform vec3 key;   // = #00ff00
uniform float tol;  // 0..1.7 = 0.1
uniform float soft; // 0..1 = 0.1

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
    float d = distance(color.rgb, key);

    // Closer than "tol": transparent, with a soft edge
    float alpha = smoothstep(tol, tol + max(soft, 0.0001), d);

    return vec4(color.rgb, color.a * alpha);
}
