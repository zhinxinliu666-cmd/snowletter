precision highp float;
uniform sampler2D u_objects;
varying vec2 v_uv;
void main(){vec4 p=texture2D(u_objects,v_uv);if(p.a<.41)discard;gl_FragColor=vec4(p.rgb,1.);}
