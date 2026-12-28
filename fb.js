/* Feedback box on every page: posts to the family PC receiver (config.json). Sent only when the user presses the button. */
(function(){
 const css=`#fbBtn{position:fixed;right:14px;bottom:14px;z-index:99;font:700 18px/1 system-ui,sans-serif;padding:14px 18px;border:0;border-radius:30px;background:#2f6f5e;color:#fff;box-shadow:0 3px 10px #0003;cursor:pointer}
#fbBox{position:fixed;right:10px;left:10px;bottom:76px;z-index:99;max-width:460px;margin-left:auto;background:#fff;border:2px solid #2f6f5e;border-radius:16px;padding:14px;display:none;font:18px/1.5 system-ui,sans-serif;color:#222}
#fbBox textarea{width:100%;min-height:110px;font:18px/1.5 inherit;box-sizing:border-box}
#fbBox button{font:700 18px/1 inherit;padding:12px 16px;margin-top:8px;border-radius:12px;border:0;background:#d9572b;color:#fff;cursor:pointer}`;
 const st=document.createElement("style");st.textContent=css;document.head.appendChild(st);
 const b=document.createElement("button");b.id="fbBtn";b.type="button";b.textContent="💬 의견 보내기";
 const box=document.createElement("div");box.id="fbBox";
 box.innerHTML='<b>어렵거나 바꿨으면 하는 점을 적어 주세요</b><textarea id="fbTxt" aria-label="의견"></textarea><button type="button" id="fbSend">보내기</button> <span id="fbMsg" aria-live="polite"></span><div style="font-size:14px;color:#666;margin-top:6px">이름·연락처·병명은 적지 마세요. 누르실 때만 만든 가족의 컴퓨터로 갑니다.</div>';
 document.body.appendChild(b);document.body.appendChild(box);
 b.onclick=()=>{box.style.display=box.style.display==="block"?"none":"block"};
 box.querySelector("#fbSend").onclick=async()=>{
  const m=box.querySelector("#fbMsg"),t=box.querySelector("#fbTxt").value.trim();
  if(!t){m.textContent="먼저 적어 주세요.";return}
  m.textContent="보내는 중…";
  try{const c=await(await fetch("config.json?"+Date.now())).json();
   const r=await fetch(c.answer_url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({page:"feedback:"+location.pathname.split("/").pop(),text:t})});
   if(!r.ok)throw 0;m.textContent="보냈어요. 고맙습니다!";box.querySelector("#fbTxt").value=""}
  catch(e){m.textContent="지금은 안 돼요. 카톡으로 알려 주세요."}};
})();
