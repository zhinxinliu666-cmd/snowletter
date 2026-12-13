precision highp float;
attribute vec3 a_anchor;
attribute vec2 a_offset,a_uv;
uniform mat4 u_vp,u_model;
uniform vec3 u_side;
varying vec2 v_uv;
void main(){
 vec3 world=(u_model*vec4(a_anchor,1.)).xyz+u_side*a_offset.x+u_model[1].xyz*a_offset.y;
 gl_Position=u_vp*vec4(world,1.);v_uv=a_uv;
}
