attribute vec3 a_pos;
attribute vec2 a_uv;
uniform mat4 u_vp,u_model;
varying vec2 v_uv;
void main(){v_uv=a_uv;gl_Position=u_vp*u_model*vec4(a_pos,1.);}
