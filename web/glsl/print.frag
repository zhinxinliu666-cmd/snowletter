precision highp float;
uniform sampler2D u_print;
uniform float u_brightness;
varying vec2 v_uv;
void main(){vec4 c=texture2D(u_print,v_uv);if(c.a<.35)discard;gl_FragColor=vec4(c.rgb*u_brightness,1.);}
