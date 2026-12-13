precision highp float;
varying float v_alpha,v_gold,v_kind,v_crystal,v_angle;
void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);
 float facet=max(abs(p.x)*.85+abs(p.y)*.45,abs(p.y)*.88+abs(p.x)*.28);r=mix(r,facet,.62*v_kind);if(r>1.)discard;float core=1.-smoothstep(.22,1.,r);
 if(v_crystal>.5){
   float arm=abs(sin(3.*(atan(p.y,p.x)+v_angle)))*r;
   core=max(core*.69,(1.-smoothstep(.045,.31,arm))*(1.-smoothstep(.68,.96,r)));
 }
 vec3 col=mix(vec3(.92,.94,.99),vec3(1.,.84,.47),v_gold);
 gl_FragColor=vec4(col,core*v_alpha);
}
