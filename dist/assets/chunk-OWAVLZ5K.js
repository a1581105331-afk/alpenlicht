var V=[["\u8393\u679C\u7EA2","#cf3439","#8d1b2b","#ff7661"],["\u677E\u9488\u7EFF","#207959","#114539","#58b580"],["\u84DD\u8393\u84DD","#4168b0","#213d76","#88b7eb"],["\u8702\u871C\u91D1","#dc8829","#924518","#ffc759"],["\u8461\u8404\u7D2B","#9562b4","#613977","#ce94df"]],I=["\u661F\u661F","\u7231\u5FC3","\u96EA\u82B1","\u5C0F\u82B1"],q=["\u59DC\u997C\u4EBA","\u62D0\u6756\u7CD6","\u70ED\u53EF\u53EF"],j=a=>typeof a=="string"&&/^[A-Za-z0-9\p{Unified_Ideograph}]?$/u.test(a),E=(a,c)=>Array.from({length:a},($,f)=>c(f)).join(""),k=(a,c,$,f)=>`<circle cx="${a}" cy="${c}" r="${$}" fill="${f}"/>`,s=(a,c,$)=>`<path d="${a}" fill="none" stroke="${c}" stroke-width="${$}"/>`,L=(a,c)=>`<path d="${a}" fill="${c}"/>`,l="#fff8db",A="#5a251b",Q=(a,c,$,f,y)=>`<g transform="translate(${c} ${$}) scale(${f/10})" stroke-linejoin="round" stroke-linecap="round">${[L("M0-10 3-3 10-3 5 2 6 9 0 6-6 9-5 2-10-3-3-3Z",y),L("M0 9C-3 6-11 2-10-5Q-8-13 0-6Q8-13 10-5C11 2 3 6 0 9Z",y),E(6,x=>`<g transform="rotate(${x*60})">${s("M0 0V-10M-3-7 0-5 3-7",y,1.9)}</g>`),E(6,x=>`<g transform="rotate(${x*60})">${k(0,-6,4,y)}</g>`)+k(0,0,3.1,"#ffc854")][a]}</g>`,H=0;function N({gift:a=0,color:c=0,pattern:$=0,mark:f=""}={}){let y=(t,i)=>Number.isInteger(t)&&t>=0&&t<i.length?t:0,x=y(a,q),T=y($,I),[,p,o,b]=V[y(c,V)],u=x!==2&&j(f)?f:"",M="lumiTreat"+ ++H,d=t=>"url(#"+M+t+")",z=(t,i,h='x2="0%" y2="100%"')=>`<linearGradient id="${M+t}" ${h}>${i.map((n,m)=>`<stop offset="${m/(i.length-1)}" stop-color="${n}"/>`).join("")}</linearGradient>`,P=z("syrup",[b,p,o])+z("glass",[o,p,b,p,o],'x2="100%" y2="0%"')+z("cookie",["#efac59","#d9883b","#b96029"])+z("gold",["#ffdf77","#ec9f33","#ab521b"])+`<pattern id="${M}crumb" width="21" height="15" patternUnits="userSpaceOnUse">${k(3,5,.94,"#72311759")+k(4,6,.73,"#ffe69980")+k(17,3,.8,"#fff6bf75")+k(9,14,1,"#99411b4f")}</pattern>`,Z=(t,i,h)=>`<g transform="translate(${t} ${i}) scale(${h})">
  ${L("M0 0Q-55-41-41-5Q-51 27-8 11L-6 2 14 13Q52 26 41-4Q51-37 0 0Z",o)}
  ${L("M0-4Q-51-41-40-7Q-49 26 0 6Q47 26 40-5Q50-42 0-4Z",d("syrup"))}
  ${s("M-12-5Q-23-11-33-10M11-5Q25-12 33-10",b,3)}
  ${L("M-10 0Q-28-6-32 1L-9 5M10 1Q29-7 33 0L9 5Z",o)}
  <rect x="-11" y="-13" width="22" height="27" rx="8" fill="${d("gold")}" stroke="#9a4b20" stroke-width="2"/>
  ${s("M-6-5Q-7-10 3-9",l,2)}
 </g>`,v=(t,i,h)=>`<g transform="translate(${t} ${i}) scale(${h/26})">
  ${k(0,2,26,A)+k(0,0,26,d("gold"))+k(0,0,22.8,o)+k(0,-1,21.5,l)}
  ${u?`<text x="0" y="9" font-family="Georgia,PingFang SC,Microsoft YaHei,sans-serif" font-size="29" font-weight="bold" fill="${o}" text-anchor="middle">${u}</text>`:Q(T,0,-1,16,p)}
 </g>`,g;if(x===0){let t="M92 95C48 67 61 10 120 10C179 10 192 67 148 95L188 85C221 75 238 118 205 133L168 146L185 182C204 218 164 242 141 215L120 185L99 215C76 242 36 218 55 182L72 146L35 133C2 118 19 75 52 85Z";g=`<path d="${t}" fill="${A}" stroke="${A}" stroke-width="6" transform="translate(0 4)"/>
  <path d="${t}" fill="${d("cookie")}" stroke="#a55328" stroke-width="4"/>
  <path d="${t}" fill="${d("crumb")}" fill-opacity=".44" stroke="#ffc46b" stroke-width="2"/>
  ${s("M78 51Q87 19 119 22T163 49M82 44Q92 31 102 42T122 42T142 42T158 43",l,4)}
  ${E(2,i=>`<g transform="translate(${240*i} 0) scale(${i?-1:1} 1)">
    ${k(99,60,6.1,A)+k(100,58,2,l)}
    <ellipse cx="85" cy="71" rx="8.8" ry="5.7" fill="#e97450"/>
    ${s("M63 98Q70 106 59 115Q52 123 55 133M75 181Q85 176 91 187Q95 194 102 196",p,10)}
    ${s("M62 97Q69 106 58 114Q51 123 54 133M75 180Q85 175 91 186Q95 193 102 195",l,3.3)}
    ${Q(T,41,109,12,l)+Q(T,72,204,11,l)}
  </g>`)}
  ${s("M107 73Q120 89 133 73",A,4)}
  ${L("M79 130L92 155Q120 173 148 155L161 130Q120 141 79 130Z",d("syrup"))}
  ${s("M87 143L92 152M153 143L148 152",l,2.8)}
  ${Z(120,111,.88)+v(120,155,24)}`}else if(x===1){let t="M57 205V82A69 69 0 0 1 195 82V94A21 21 0 0 1 153 94V82A27 27 0 0 0 99 82V205A21 21 0 0 1 57 205Z",i=(n,m)=>{if(n<123)return[78+m,205-n];if(n>123+48*Math.PI)return[174-m,82+n-123-48*Math.PI];let C=(n-123)/48;return[126-(48-m)*Math.cos(C),82-(48-m)*Math.sin(C)]},h=(n,m,C)=>L("M"+[i(n-8,-21),i(n+8,21),i(n+m+8,21),i(n+m-8,-21)].map(e=>e.join(" ")).join("L")+"Z",C);g=`<g transform="rotate(13 120 120)">
   <clipPath id="${M}cane"><path d="${t}"/></clipPath>
   <path d="${t}" fill="${l}" stroke="${o}" stroke-width="6"/>
   <g clip-path="${d("cane")}">
    ${E(7,n=>h(n*46-13,25,p)+h(n*46+15,3,b)+Q(T,...i(n*46-1,0),6.8,l))}
    ${s("M93 209V82A33 33 0 0 1 159 82V94","#50112535",11)}
    ${s("M64 207V82A62 62 0 0 1 188 82V94","#fff9df9e",6)}
   </g>
   ${s(t,o,2.2)}
   ${L("M81 129L44 175 65 170 67 190 88 151 115 175 116 160 135 161Z",d("syrup"))}
   ${s("M91 131Q138 122 143 164",A,4)+s("M91 131Q138 122 143 164","#facc5a",2)}
   ${Z(80,126,.96)}
  </g>${v(141,176,31)}`}else g=`${s("M78 66C44 40 100 40 74 12M122 57C98 38 137 36 114 14","#ffe7bd",8)}
   ${s("M171 101Q227 81 221 133Q217 171 165 170",o,24)}
   ${s("M171 98Q224 81 218 133Q212 164 165 164",b,11)}
   <path d="M33 86H184L171 189Q168 217 110 217Q49 217 46 189Z" fill="${d("glass")}" stroke="${o}" stroke-width="4"/>
   <ellipse cx="108" cy="86" rx="75" ry="23" fill="#69341d" stroke="${l}" stroke-width="7"/>
   ${s("M142 84L173 31",A,17)+s("M140 83L171 30","#bc632c",10)+s("M139 82L170 29","#ffb85b",3)}
   ${E(4,t=>`<rect x="${58+26*t}" y="${t%2?69:53}" width="27" height="25" rx="7" fill="${l}" stroke="#eac794" stroke-width="2" transform="rotate(${t%2?-16:12} ${71+26*t} 71)"/>`)}
   ${s("M41 119Q110 143 176 119M48 175Q109 197 169 175",l,4)}
   ${Q(2,110,156,23,l)+Q(2,66,149,11,l)+Q(2,153,149,11,l)}`;return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="100%" height="100%" role="img" aria-label="${q[x]}${u?" \xB7 "+u:""}" stroke-linecap="round" stroke-linejoin="round"><defs>${P}</defs>${g}</svg>`}function W({root:a,api:c,onTreats:$}){let f=a.parentElement,y=f.scrollTop,x=[...a.children].filter(e=>!e.hidden),T=a.getAttribute("aria-labelledby"),p={gift:0,color:0,pattern:0,mark:""},o=document.createElement("section");o.className="bake-panel",o.innerHTML=`<div class="r-head">
   <button type="button" class="r-back bake-back">\u2039 \u56DE\u5C0F\u5C4B</button>
   <h2 id="bake-title">\u5723\u8BDE\u70D8\u7119\u53F0</h2><span class="bake-qty">\u793C\u888B</span></div>
  <div class="bake-main">
   <div class="bake-table">
    <div class="bake-plate"><div class="bake-item"></div></div>
   </div>
   <div class="bake-recipe">
    <div class="bake-types" role="group" aria-label="\u9009\u62E9\u70B9\u5FC3">
     ${E(2,e=>`<button type="button" data-bake="gift" data-i="${e}"><span aria-hidden="true">${N({gift:e})}</span>${q[e]}</button>`)}
    </div>
    <div class="bake-label">\u7CD6\u971C\u989C\u8272<span class="bake-color"></span></div>
    <div class="bake-colors" role="group" aria-label="\u7CD6\u971C\u989C\u8272">
     ${V.map(([e,r],w)=>`<button type="button" data-bake="color" data-i="${w}" aria-label="${e}"><span style="background:${r}"></span></button>`).join("")}
    </div>
    <div class="bake-label">\u7CD6\u971C\u82B1\u7EB9</div>
    <div class="bake-patterns" role="group" aria-label="\u7CD6\u971C\u82B1\u7EB9">
     ${I.map((e,r)=>`<button type="button" data-bake="pattern" data-i="${r}"><svg viewBox="0 0 24 24" aria-hidden="true">${Q(r,12,12,10,"currentColor")}</svg>${e}</button>`).join("")}
    </div>
    <label class="bake-mark">\u5370\u4E0A\u4E00\u4E2A\u5B57<input autocomplete="off" maxlength="2" placeholder="\u6C49\u5B57\u3001\u5B57\u6BCD\u6216\u6570\u5B57\uFF0C\u53EF\u7559\u7A7A"></label>
    <button class="bake-pack" type="button" disabled>\u505A\u597D\u5E76\u653E\u5165\u793C\u888B</button>
    <div class="bake-info" role="status"></div>
    <button type="button" class="bake-retry" hidden>\u5237\u65B0\u793C\u888B</button>
   </div>
  </div>`;for(let e of x)e.hidden=!0;a.appendChild(o),a.setAttribute("aria-labelledby","bake-title"),f.scrollTop=0;let b=e=>o.querySelector(e),u=b("input"),M=b(".bake-back"),d=b(".bake-pack"),z=b(".bake-info"),P=b(".bake-qty"),Z=b(".bake-retry"),v=b(".bake-item"),g=null,t=!1,i=!1;function h(){if(!t){o.remove(),a.setAttribute("aria-labelledby",T);for(let e of x)e.hidden=!1;f.scrollTop=y,a.querySelector('.r-walk:not([hidden]) .walk-interact, [data-do="bakery"]')?.focus({preventScroll:!0})}}function n(e=""){let r=j(u.value.trim()),w=g>=12;u.setAttribute("aria-invalid",String(!r)),d.disabled=t||i||!r||w||g===null,d.textContent=t?"\u6B63\u5728\u88C5\u888B\u2026":w?"\u793C\u888B\u5DF2\u6EE1":"\u505A\u597D\u5E76\u653E\u5165\u793C\u888B",M.disabled=t,u.readOnly=t,P.textContent="\u793C\u888B "+(g??"\u2026")+" / 12";for(let S of o.querySelectorAll("[data-bake]")){let G=p[S.dataset.bake]===Number(S.dataset.i);S.setAttribute("aria-pressed",String(G)),S.disabled=t}b(".bake-color").textContent=V[p.color][0],v.innerHTML=N(p),z.textContent=r?e||(w?"\u5148\u56DE\u5C0F\u9547\u9001\u51FA\u4E00\u4EFD\u793C\u7269\uFF0C\u5C31\u80FD\u7EE7\u7EED\u505A\u70B9\u5FC3\u3002":"\u505A\u597D\u540E\uFF0C\u5728\u5C0F\u9547\u7684\u793C\u888B\u91CC\u9009\u4E00\u4EFD\u9001\u7ED9\u670B\u53CB\u3002"):"\u53EA\u5370\u4E00\u4E2A\u6C49\u5B57\u3001\u82F1\u6587\u5B57\u6BCD\u6216\u6570\u5B57\u3002"}async function m(e){if(i||t||e&&d.disabled)return;e?t=!0:i=!0,Z.hidden=!0,n(e?"\u6B63\u5728\u628A\u70B9\u5FC3\u653E\u8FDB\u793C\u888B\u2026":"\u6B63\u5728\u67E5\u770B\u793C\u888B\u2026");let r,w;try{r=await c("/api/treats",e?"POST":"GET",e?{...p}:void 0)}catch(S){w=S.message||"\u65E0\u6CD5\u8BFB\u53D6\u793C\u888B\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002"}if(t=i=!1,!(o.parentNode!==a||a.parentNode!==f)){if(w||!Array.isArray(r?.treats)){g=null,Z.hidden=!1,n(w||"\u6682\u65F6\u65E0\u6CD5\u8BFB\u53D6\u793C\u888B\u3002");return}g=r.treats.length,n(e?q[p.gift]+"\u5DF2\u653E\u8FDB\u793C\u888B\u3002"+(g>=12?"\u793C\u888B\u6EE1\u4E86\uFF0C\u53BB\u9001\u4E00\u4EFD\u5427\u3002":""):""),e&&(v.classList.remove("bake-done"),v.offsetWidth,v.classList.add("bake-done")),$?.(r.treats)}}o.addEventListener("click",e=>{let r=e.target.closest("button");if(!(!r||r.disabled||t)){if(r===M){h();return}if(r===Z||r===d){m(r===d);return}r.dataset.bake&&(p[r.dataset.bake]=Number(r.dataset.i),v.classList.remove("bake-done"),n())}});function C(){let e=u.value.trim();p.mark=j(e)?e:"",v.classList.remove("bake-done"),n()}return u.addEventListener("input",e=>{e.isComposing||C()}),u.addEventListener("compositionend",C),o.addEventListener("keydown",e=>{e.key!=="Tab"&&(e.stopPropagation(),!e.isComposing&&(e.key==="Escape"&&(e.preventDefault(),h()),e.key==="Enter"&&e.target===u&&!d.disabled&&(e.preventDefault(),m(!0))))}),M.focus({preventScroll:!0}),m(!1),()=>o.remove()}export{N as a,W as b};
