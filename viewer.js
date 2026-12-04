'use strict';
const Q=new URLSearchParams(location.search).get('id')||'', $=id=>document.getElementById(id), a=$('music');
let pool=[],design={},blocked=false,muted=false,failed=false;
function url(s){try{const u=new URL(s);return u.protocol==='https:'?u.href:''}catch{return ''}}
function pick(arr,key){if(!arr.length)return {};let seen=[];try{seen=JSON.parse(localStorage.getItem('seen:'+Q+key)||'[]');if(!Array.isArray(seen))seen=[]}catch{}let choices=arr.filter(x=>!seen.includes(x.id));if(!choices.length){choices=arr.filter(x=>x.id!==seen.at(-1));if(!choices.length)choices=arr;seen=[]}const x=choices[Math.floor(Math.random()*choices.length)];seen.push(x.id);try{localStorage.setItem('seen:'+Q+key,JSON.stringify(seen))}catch{}return x}
let candidates=[], cursor=0, generation=0, timer=0, reason='';
function audioUrl(s){if(typeof s!=='string'||!s.trim())return '';try{const u=new URL(s,location.href);return u.protocol==='https:'?u.href:''}catch{return ''}}
function soundUI(){const playing=!a.paused&&!failed&&!blocked;const b=$('soundToggle');b.hidden=!candidates.length;b.setAttribute('aria-pressed',String(playing));b.setAttribute('aria-label',playing?'Tắt nhạc nền':'Bật nhạc nền');b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/>'+(playing?'<path d="M15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>':'<path d="m16 9 6 6m0-6-6 6"/>')+'</svg>';$('soundStatus').textContent=b.hidden?'':failed?'Không phát được nhạc ('+reason+'). Chạm loa để thử lại.':playing?'Đang phát nhạc nền':blocked?'Trình duyệt đang chặn tự phát nhạc':muted?'Nhạc nền đang tắt':'Đang chuẩn bị nhạc nền…';}
function clearTimer(){clearTimeout(timer)}
function attempt(reload=false){if(!candidates.length||muted)return;clearTimer();const g=++generation;failed=false;blocked=false;a.muted=false;a.volume=1;const src=candidates[cursor];if(reload||a.getAttribute('src')!==src){a.src=src}soundUI();timer=setTimeout(()=>{if(g===generation&&a.paused&&!blocked)advance('quá thời gian tải',g)},15000);let promise;try{promise=a.play()}catch(e){handle(e,g);return}Promise.resolve(promise).then(()=>{if(g!==generation)return;clearTimer();blocked=false;failed=false;soundUI()}).catch(e=>handle(e,g));}
function handle(e,g){if(g!==generation||muted)return;clearTimer();if(e.name==='NotAllowedError'){blocked=true;failed=false;soundUI();return}if(e.name==='AbortError')return;advance(e.name||'lỗi phát',g)}
function advance(why,g){if(g!==generation||muted||failed)return;clearTimer();generation++;reason=why;if(cursor+1<candidates.length){cursor++;attempt(true)}else{failed=true;blocked=false;a.pause();soundUI()}}
function setAudio(){const songs=[...new Set(pool.map(x=>audioUrl(x.audio)).filter(Boolean))].map(src=>({id:src,src}));clearTimer();generation++;candidates=[];if(design.mode==='text'||!songs.length){a.pause();a.removeAttribute('src');a.load();soundUI();return}const first=pick(songs,'tracks').src;candidates=[first,...songs.map(x=>x.src).filter(src=>src!==first)];cursor=0;failed=false;blocked=false;a.src=first;if(!muted)attempt();else{a.pause();soundUI()}}
a.addEventListener('ended',()=>{if(!muted)setAudio()});
a.addEventListener('playing',()=>{clearTimer();failed=false;blocked=false;soundUI()});a.addEventListener('pause',soundUI);a.addEventListener('error',()=>{if(a.error&&!failed)advance('mã lỗi '+a.error.code,generation)});
$('soundToggle').onclick=()=>{if(!a.paused&&!failed&&!blocked){muted=true;generation++;clearTimer();a.pause();soundUI();return}muted=false;if(failed)cursor=0;attempt(failed)};
function retryAutoplay(){if(blocked&&!muted&&document.visibilityState==='visible')attempt()}
window.addEventListener('pageshow',retryAutoplay);
window.addEventListener('focus',retryAutoplay);
document.addEventListener('visibilitychange',retryAutoplay);
function retryOnGesture(e){if(blocked&&!muted&&!e.target.closest('#soundToggle, #next'))attempt()}
document.addEventListener('click',retryOnGesture);
document.addEventListener('keydown',e=>{if(blocked&&!muted&&e.key!=='Tab'&&!e.target.closest('button'))attempt()});
function draw(){const texts=pool.filter(x=>x.text),images=pool.filter(x=>url(x.image)),songs=pool.filter(x=>audioUrl(x.audio));let x=design.mode==='text'?pick(texts,'text'):design.mode==='random'?pick(pool,'all'):{text:pick(texts,'text').text,image:pick(images,'image').image,audio:null};$('message').textContent=String(x.text||(!pool.length?'Kho thông điệp đang được cập nhật.':'')).normalize('NFC');$('quote').hidden=!$('message').textContent;const img=$('vimage');img.hidden=!url(x.image);if(!img.hidden)img.src=url(x.image);else img.removeAttribute('src');setAudio();}
$('vimage').onerror=()=>{$('vimage').hidden=true};$('vlogo').onerror=()=>{$('vlogo').hidden=true};$('next').onclick=draw;
async function start(){if(!/^[a-f0-9]{32}$/.test(Q))throw Error('Mã QR không hợp lệ.');const r=await fetch('data/'+Q+'.json',{cache:'no-cache'});if(!r.ok)throw Error(r.status===404?'Nội dung chưa được xuất bản. Vui lòng thử lại sau.':'Không tải được nội dung (HTTP '+r.status+').');const d=await r.json();if(!d.active)throw Error('Mã QR đang tạm ngưng.');design={...(d.design||{})};
// Migrate only legacy identity; preserve unrelated custom organization names.
const identityKey=s=>String(s??'').normalize('NFC').trim().replace(/\s+/g,' ').toLocaleUpperCase('vi');
const legacyUnit=identityKey(design.unit), legacyOrg=identityKey(design.organization);
if(!legacyUnit||['XÃ LỤC SĨ THÀNH','XÃ LỤC SỸ THÀNH','HỘI LHPN XÃ LỤC SĨ THÀNH','HỘI LHPN XÃ LỤC SỸ THÀNH'].includes(legacyUnit)){
 design.unit='HỘI LHPN XÃ LỤC SĨ THÀNH';
 if(!legacyOrg||legacyOrg==='HỘI LIÊN HIỆP PHỤ NỮ VIỆT NAM')design.organization='';
}
pool=Array.isArray(d.items)?d.items.filter(x=>x&&typeof x==='object'):[];for(const [id,key,fallback] of [['brand','unit','HỘI LHPN XÃ LỤC SĨ THÀNH'],['organization','organization',''],['vheadline','publicHeadline','Bất Ngờ Nhỏ - Niềm Vui Lớn'],['vgreeting','greeting','Chúc bạn một ngày bình an và nhiều niềm vui!'],['footerText','footerText','Một thông điệp nhỏ – Một ngày thêm ý nghĩa.']]){const el=$(id);el.textContent=String(design[key]??fallback).normalize('NFC');el.hidden=!el.textContent.trim()}document.title=$('vheadline').textContent||'QR Moment';$('status').hidden=true;$('viewer').hidden=false;draw();fitHeadline()}
start().catch(e=>{$('status').textContent=e.message||'Không tải được thông điệp.'});

function fitHeadline(){const h=$('vheadline');h.style.fontSize='';let n=parseFloat(getComputedStyle(h).fontSize);while(h.scrollWidth>h.clientWidth&&n>8){n-=0.5;h.style.fontSize=n+'px'}}
window.addEventListener('resize',fitHeadline);

if(document.fonts)document.fonts.ready.then(fitHeadline);
