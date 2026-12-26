// @label Gradient Ua
// @category color
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Replaces the brightness with a gradient from pale yellow to green and dark blue

uniform sampler2D image;
uniform float amount; // 0..1 = 1

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
    vec3 co = vec3(0.0);
    const float d3 = 1.0 / 3.0;
    float gray = d3 * (color.r + color.g + color.b);
    if (gray < 0.2523055374622345) {
        co.r = (-5.80630393656902E+02 * gray - 8.20261301968494E+01) * gray + 2.53829637096771E+02;
    } else if (gray < 0.6267540156841278) {
        co.r = (((-4.07958939010649E+03 * gray + 8.13296992114899E+03) * gray - 5.30725139102868E+03) * gray + 8.58474724851723E+02) * gray + 2.03329669375107E+02;
    } else if (gray < 0.8763731146612115) {
        co.r = 3.28717357910916E+01 * gray + 8.82117255504255E+00;
    } else {
        co.r = -2.29186583577707E+02 * gray + 2.38482038123159E+02;
    }
    if (gray < 0.4578040540218353) {
        co.g = ((4.49001704856054E+02 * gray - 5.56217473429394E+02) * gray + 2.09812296466262E+01) * gray + 2.52987561849833E+02;
    } else {
        co.g = ((1.28031059709139E+03 * gray - 2.71007279113343E+03) * gray + 1.52699334501816E+03) * gray - 6.48190622715140E+01;
    }
    if (gray < 0.1239372193813324) {
        co.b = (1.10092779856059E+02 * gray - 3.41564374557536E+02) * gray + 2.17553885630496E+02;
    } else if (gray < 0.7535201013088226) {
        co.b = ((((3.86204601547122E+03 * gray - 8.79126469446648E+03) * gray + 6.80922226393264E+03) * gray - 2.24007302003438E+03) * gray + 3.51344388740066E+02) * gray + 1.56774650431396E+02;
    } else {
        co.b = (((((-7.46693234167480E+06 * gray + 3.93327773566702E+07) * gray - 8.61050867447971E+07) * gray + 1.00269040461745E+08) * gray - 6.55080846112976E+07) * gray + 2.27664953009389E+07) * gray - 3.28811994253461E+06;
    }
    return vec4(amount * clamp(co / 255.0, 0.0, 1.0) + (1.0 - amount) * color.rgb, color.a);
}
