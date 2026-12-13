precision highp float;
varying vec2 v_uv;
uniform sampler2D u_stage;
uniform vec4 u_rect;
void main(){
 // The offscreen scene stores the exact section of the window behind the lens.
 // Uncovered pixels keep zero alpha so the live snow outside can show through.
 vec2 windowUV=u_rect.xy+v_uv*u_rect.zw;
 vec3 color=texture2D(u_stage,windowUV).rgb;
 gl_FragColor=vec4(color,0.);
}
