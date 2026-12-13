attribute vec3 a_pos,a_normal,a_color;
attribute float a_kind;
uniform mat4 u_vp,u_model;
uniform float u_yaw;
varying vec4 v_under;
varying vec3 v_world,v_normal,v_color,v_local;
varying float v_kind;
void main(){
 vec4 w=u_model*vec4(a_pos,1.);
 float sn=sin(u_yaw),cs=cos(u_yaw);v_under=u_vp*vec4(a_pos.x*cs+a_pos.z*sn,a_pos.y,a_pos.z*cs-a_pos.x*sn,1.);
 v_world=w.xyz;v_normal=mat3(u_model)*a_normal;v_color=a_color;v_kind=a_kind;v_local=a_pos;
 gl_Position=u_vp*w;
}
