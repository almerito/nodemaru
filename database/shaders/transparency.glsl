// @label Chroma Key
// @category color
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Makes a color transparent, like a green screen
// @help Choose in Key the color to remove, then raise Tol until it disappears and Soft for a softer edge.
// @help The background goes under it with Layers. To remove black or white, Luma Key is simpler.

uniform sampler2D image;
uniform vec3 key;   // = #00ff00; Color to remove
uniform float tol;  // 0..1.7 = 0.1; How different from the color it can be
uniform float soft; // 0..1 = 0.1; Softness of the edge

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
    float d = distance(color.rgb, key);

    // Closer than "tol": transparent, with a soft edge
    float alpha = smoothstep(tol, tol + max(soft, 0.0001), d);

    return vec4(color.rgb, color.a * alpha);
}
