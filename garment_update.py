"""Shape the hanging tops on the same pattern surface as their seams and decoration."""

def apply(change):
    change("      function body(a,t){", """      const drape=tee?1:hood?.60:pileJacket?.43:jacket?.52:.68;
      function hemDrop(a,t){
        return drape*(5.5*sin(2*a-.45)+3.2*sin(5*a+.8)-4.8*cos(a-.22))*(1-smooth(t/.48));
      }
      function body(a,t,relaxed=true){""")
    change("hemSag*.2;wrinkle*=tee?.16:.44;", """hemSag*.2+(relaxed?hemDrop(a,t):0);
        // Fullness drops from the armholes. The hanging length fans out toward
        // the free edge while the yoke and ribbed collar support the cloth.
        if(relaxed){
        const loose=1-smooth((t-.04)/.79);
        const phase=6*a+.66*sin(2*a+.8)+1.35*t*sin(a+.48);
        const flutes=8.8*cos(phase)+3.6*cos(2*phase+.63)+3.1*sin(3*a-1.6*t);
        wrinkle*=tee?.64:jacket?.53:.71;
        wrinkle+=drape*loose*flutes;
        const waist=bell((t-.38)/.29);
        w-=drape*(9*loose+26*waist+5*bell((t-.81)/.13));
        }else wrinkle*=tee?.16:.44;""")
    change("const bodyMap=(u,v,p)=>[chestArc((panelUV(u,v)[0]-.5)*tau),473-p[1]];",
           """const bodyMap=(u,v,p)=>{const [s,t]=panelUV(u,v),a=(s-.5)*tau;return [chestArc(a),473-p[1]+hemDrop(a,t)];};""")
    change("const axis=unit([sign*.88,-.48,0]),across=[sign*.48,.88,0],blend=smooth(t/.46),length=117;",
           """const bend=.51+.58*t,across=[sign*sin(bend),cos(bend),0],blend=smooth(t/.60),length=117;""")
    change("const center=add(mid,mul(axis,length*t)),rY=mix(86,65,t),rZ=mix(80,62,t);",
           """const center=add(mid,[sign*length*(sin(bend)-sin(.51))/.58,
              length*(cos(bend)-cos(.51))/.58,(3+sign*2)*t*t]);
            const fold=(5.5*cos(3*a+.7*t+.3*sign)+2.6*sin(5*a-t))*smooth(t);
            const rY=mix(86,57,t)+fold,rZ=mix(80,48,t)+fold;""")
    change("values[k]=.22*drop+.22*arm*drop+.13*hood;", """const sleeveEnd=arm*arm*(1-.42*drop);
        values[k]=.22*drop+.22*arm*drop+.13*hood+.22*sleeveEnd;""")
    change("values[k+1]=drop*drop*(.72+.20*arm)+.26*Math.min(hood,1.3);",
           "values[k+1]=drop*drop*(.84+.20*arm)+.26*Math.min(hood,1.3)+.45*sleeveEnd;")
    change("m.decay=(k?2.85:4.8)*damping;", """const softness=Math.max(0,give-.65);
        m.frequency=(k?5.9:8.8)/(1+.38*softness);
        m.decay=(k?2.85:4.8)*damping/(1+.20*softness);""")

    # Sew the pouch to the same points in the original pattern, then drape it with the body.
    change("function pocket(u,v){\n          const half=curve", "function pocket(u,v,relaxed=true){\n          const half=curve")
    change("const g=body(a,t);a+=(x-g[0])", "const g=body(a,t,false);a+=(x-g[0])")
    change("const p=body(a,t),mouth=smooth", "const p=body(a,t,relaxed),mouth=smooth")
    change("map:(u,v,p)=>[chestArc(Math.asin(p[0]/237)),473-p[1]]", "map:(u,v)=>{const p=pocket(u,v,false);return [chestArc(Math.asin(p[0]/237)),473-p[1]];}")
