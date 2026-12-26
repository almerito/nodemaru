// @label Position
// @category geometry
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Moves the image: 0.5, 0.5 is its place
// @help To move, scale and rotate together use Transform.

uniform sampler2D image;
uniform float positionX; // -10..10 = 0.5; 0.5: in its place
uniform float positionY; // -10..10 = 0.5; 0.5: in its place

vec2 move(vec2 st) {
    // st rappresenta la coordinata del pixel corrente (0.0 -> 1.0)
    // La logica è: coord_campionata = st + centro_texture - posizione_desiderata
    return st + vec2(0.5) - vec2(positionX, positionY);
}

vec4 render(vec2 uv) {
    return texture(image, move(uv));
}
