/* Feedback box on every page: posts to the family PC receiver (config.json). Sent only after the user confirms on a preview. */
/* T77 staged (dept-3, from 본부 d1 fixed copy 2026-12-31, R1 R2 R5): two-step send with preview + destination + withdrawal sentence,
   [이대로 보내기 / 고치기 / 안 보내기], payload kind/text(<=500)/date/app (+page, kept by the receiver), copy fallback when the PC is off, one try, no retry. */
(function(){
 const css=`#fbBtn{position:fixed;right:14px;bottom:14px;z-index:99;font:700 18px/1 system-ui,sans-serif;padding:14px 18px;min-height:48px;border:0;border-radius:30px;background:#2f6f5e;color:#fff;box-shadow:0 3px 10px #0003;cursor:pointer}
#fbBox{position:fixed;right:10px;left:10px;bottom:76px;z-index:99;max-width:460px;margin-left:auto;background:#fff;border:2px solid #2f6f5e;border-radius:16px;padding:14px;display:none;font:18px/1.5 system-ui,sans-serif;color:#222;max-height:calc(100vh - 100px);overflow:auto}
#fbBox textarea{width:100%;min-height:110px;font:18px/1.5 system-ui,sans-serif;box-sizing:border-box}
#fbBox button{font:700 18px/1.2 system-ui,sans-serif;padding:12px 16px;margin-top:8px;border-radius:12px;border:0;background:#d9572b;color:#fff;cursor:pointer;min-height:48px}
#fbBox button.q{background:#e8e8e8;color:#222}
#fbPrev{white-space:pre-wrap;background:#f6f6f6;border-radius:10px;padding:8px;margin:6px 0}`;
 const MAX=500;
 const WITHDRAW="보낸 글을 지우고 싶으면 [의견 보내기]로 '지난번 글 지워 주세요'라고 보내 주세요. 받은 가족이 PC에서 지우고 확인해 드립니다.";
 const st=document.createElement("style");st.textContent=css;document.head.appendChild(st);
 const b=document.createElement("button");b.id="fbBtn";b.type="button";b.textContent="💬 의견 보내기";
 const box=document.createElement("div");box.id="fbBox";
 box.innerHTML='<b>어렵거나 바꿨으면 하는 점을 적어 주세요</b><textarea id="fbTxt" aria-label="의견" maxlength="'+MAX+'"></textarea><button type="button" id="fbSend">보내기</button> <span id="fbMsg" aria-live="polite"></span><div id="fbConfirm"></div><div style="font-size:16px;color:#555;margin-top:6px">이름·연락처·병명은 적지 마세요. 누르실 때만 이 누리집을 만든 가족의 컴퓨터로 갑니다. '+MAX+'자까지 적을 수 있어요.</div>';
 document.body.appendChild(b);document.body.appendChild(box);
 const $=s=>box.querySelector(s);
 b.onclick=()=>{box.style.display=box.style.display==="block"?"none":"block"};
 const esc=s=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 // step 1: show exactly what will go, where, and how to withdraw — nothing is sent here (R1)
 $("#fbSend").onclick=()=>{
  const m=$("#fbMsg"),t=$("#fbTxt").value.trim();
  if(!t){m.textContent="먼저 적어 주세요.";return}
  if(t.length>MAX){m.textContent="글이 "+t.length+"자예요. "+MAX+"자까지 줄여 주세요.";return}
  m.textContent="";
  $("#fbConfirm").innerHTML='<p><b>아직 안 보냈어요. 아래 글이 그대로 갑니다.</b></p><div id="fbPrev">'+esc(t)+'</div><p><b>받는 곳:</b> 이 누리집을 만든 가족의 컴퓨터 (중간에 연결 회사를 거쳐요)</p><p style="font-size:16px">'+esc(WITHDRAW)+'</p><button type="button" id="fbGo">이대로 보내기</button> <button type="button" class="q" id="fbNo">고치기</button> <button type="button" class="q" id="fbX">안 보내기</button>';
  $("#fbNo").onclick=()=>{$("#fbConfirm").innerHTML="";$("#fbTxt").focus()};
  $("#fbX").onclick=()=>{$("#fbConfirm").innerHTML="";m.textContent="보내지 않았어요."};
  // step 2: the only place a request is made; one try, no background retry (R5)
  $("#fbGo").onclick=async()=>{
   const c2=$("#fbConfirm");c2.innerHTML="<p>보내는 중…</p>";
   const d={page:"feedback:"+location.pathname.split("/").pop(),kind:"의견",text:t,date:new Date().toISOString().slice(0,10),app:"lifestage_public_v1"};
   try{const c=await(await fetch("config.json?"+Date.now())).json();
    const r=await fetch(c.answer_url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(d)});
    if(!r.ok)throw 0;c2.innerHTML="<p>보냈어요. 고맙습니다!</p>";$("#fbTxt").value=""}
   catch(e){c2.innerHTML='<p>지금은 바로 보내기가 안 됩니다. [글 복사하기]를 눌러 카톡으로 보내 주세요.</p><button type="button" id="fbCp">글 복사하기</button> <span id="fbCpMsg"></span>';
    $("#fbCp").onclick=async()=>{try{await navigator.clipboard.writeText(t);$("#fbCpMsg").textContent="복사됐습니다. 카카오톡에 붙여넣으세요."}catch(_){$("#fbTxt").focus();$("#fbTxt").select();$("#fbCpMsg").textContent="위 칸의 글을 길게 눌러 복사해 주세요."}}}};
 };
})();
