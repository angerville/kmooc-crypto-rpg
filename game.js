'use strict';
/* 강좌 상세 페이지 주소 */
const COURSE_URL = 'https://www.kmooc.kr/view/course/detail/20001';
const COURSE_NAME = '가상자산 추적과 분석';

/* ---------- 도구 ---------- */
const A = n => 'assets/' + n + '.webp';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
const wait = ms => new Promise(r => setTimeout(r, ms));
const MW = 1600, MH = 1067, KX = 16, KY = 10.67;
const stage = $('#stage'), world = $('#world');

const S = { screen: 'title', map: null, stage: 0, miss: 0, t0: 0, tEnd: 0, late: false, muted: false, clues: [], items: [], f: {}, hops: 0, lock: false, overlay: false, goal: null };
const P = { x: 800, y: 700, d: 'down', mv: false, fr: 0, ft: 0, stuck: 0 };
let VW = 1600, VH = 900, SC = 1, CUR = null, NEAR = null;
const cam = { x: 0, y: 0 };

/* ---------- 소리 ---------- */
let ac;
function beep(kind) {
  if (S.muted) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    const f = kind === 'ok' ? [660, 990] : kind === 'bad' ? [240, 170] : kind === 'win' ? [523, 784] : kind === 'item' ? [784, 1046] : [520];
    o.type = kind === 'bad' ? 'triangle' : 'sine';
    o.frequency.setValueAtTime(f[0], t); if (f[1]) o.frequency.setValueAtTime(f[1], t + .09);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.14, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .28);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .3);
  } catch (e) { /* 소리 장치 없음 */ }
}

/* ---------- 등장인물 ---------- */
const CAST = {
  mentor: { n: '한서진 선배', r: '선배 수사관', f: ['face_mentor_c0r0', 'face_mentor_c1r0', 'face_mentor_c2r0'] },
  radio: { n: '한서진 선배', r: '무전', f: ['face_mentor_c0r0', 'face_mentor_c1r0', 'face_mentor_c2r0'] },
  haeun: { n: '하은', r: '피해 신고인', f: ['face_haeun_c0r0', 'face_haeun_c1r0', 'face_haeun_c2r0'] },
  me: { n: '나', r: '신입 수사관', f: ['face_player_c0r0', 'face_player_c1r0', 'face_player_c2r0'] },
  hacker: { n: '후드 해커', r: '용의자', f: ['face_hacker_c0r0', 'face_hacker_c1r0'] },
  recorder: { n: '기록 담당', f: ['face_staff_c3r0'] },
  analyst: { n: '분석팀 직원', f: ['face_staff_c1r0'] },
  desk: { n: '상황 접수 담당', f: ['face_staff_c0r0'] },
  keeper: { n: '증거물 담당', f: ['face_staff2_q0'] },
  forensic: { n: '포렌식 분석관', f: ['face_staff2_q1'] },
  chain: { n: '블록체인 분석관', f: ['face_staff2_q2'] },
  pros: { n: '담당 검사', f: ['face_staff2_q3'] },
  reader: { n: '자료 담당', f: ['face_staff_c2r0'] },
  intl: { n: '국제공조 수사관', f: ['face_intl'] },
  exch: { n: '거래소 보안 담당', f: ['face_exchange'] },
  guard: { n: '경비원', f: ['face_guard'] },
  delivery: { n: '택배 기사', r: '목격자', f: ['face_town_q1'] },
  customer: { n: '가게 손님', f: ['face_town_q3'] },
  grandpa: { n: '산책하는 할아버지', f: ['face_town_q2'] },
  owner: { n: '가게 주인', f: ['face_town2_c0r0'] },
  vendor: { n: '노점 주인', f: ['face_town2_c1r0'] },
  neighbor: { n: '섬 주민', f: ['face_town_q0'] },
  worker: { n: '회사원', f: ['face_town2_c1r1'] }
};
const ITEMS = {
  ledger: { n: '장부 사본', img: 'clue_c0r0' },
  phone: { n: '하은의 휴대폰', img: 'obj_phone' },
  txlog: { n: '탈취 거래 기록', img: 'clue_c2r0' },
  chainlog: { n: '출금·입금 기록', img: 'clue_c1r1' },
  doc: { n: '동결 요청서', img: 'obj_freeze_doc' },
  nick: { n: '범인 닉네임 메모', img: 'face_hacker_c0r0' }
};
const CLEAR = {
  1: { t: '원본 장부 확인', d: '블록 #102: 서연 → 하은 0.80 BTC. 하은의 돈이 맞다.', week: 1, topic: '블록체인과 블록체인 서비스', learn: '블록이 해시로 이어지는 원리, 위조가 어려운 이유, 합의와 작업증명', icon: 'clue_c0r0', room: '장부 보관실' },
  2: { t: '침입 경로', d: '가짜 지갑보안센터 문자로 시드 구문 12단어 유출', week: 2, topic: '가상자산 서비스 개념과 구성', learn: '키·시드·주소의 구조, 수탁형과 비수탁형 지갑, 하나의 시드로 지갑 전체를 복원하는 HD 지갑', icon: 'clue_c1r0', room: '증거 보관실' },
  3: { t: '탈취 거래', d: '하은 fake-1Hae → 범인 fake-1G7k, 0.799 BTC (12. 9. 01:58)', week: 4, topic: '트랜잭션과 네트워크 동작원리', learn: '거래의 생성·검증·전파, 메모리풀, 수수료와 처리 순서, 컨펌과 불변성', icon: 'clue_c2r0', room: '거래 분석실' },
  4: { t: '추적 경로와 주소 묶음', d: 'fake-1G7k → 1Qn4 → 1Pc2 → 1Tr6. 네 주소 모두 범인 지갑, 남은 돈 0.346 BTC', week: 5, topic: '가상자산 거래의 구조와 블록탐색기', learn: 'UTXO와 체인지 주소, 블록탐색기로 입력·출력 읽기, 지갑 클러스터링, 이더스캔 분석', icon: 'clue_c0r1', room: '블록탐색기실' },
  5: { t: '체인 이동 짝', d: 'TRON 출금 3건 → 3분 뒤 이더리움에 같은 금액 입금, 합계 30,300 USDT', week: '3·6', topic: '가상자산 유형 · 가상자산 범죄 유형과 사례', learn: '스테이블코인과 TRON, 소액 분할(Smurfing)과 체인 간 이동(Chain-hopping) 같은 세탁 수법, 시간·금액으로 잇는 추적 기법', icon: 'clue_c1r1', room: '체인 추적실' },
  6: { t: '동결 요청 회신', d: '거래소 입금 주소 fake-0xE4c9 동결, 계정 실명 정보 확보', week: 6, topic: '가상자산 범죄 유형과 사례연구', learn: '온체인 분석과 거래소 KYC 정보의 교차검증, 실시간 추적과 압류', icon: 'clue_c2r1', room: '국제공조실' }
};
const ROOMS = ['', '장부 보관실', '증거 보관실', '거래 분석실', '블록탐색기실', '체인 추적실', '국제공조실'];
const has = k => S.items.includes(k);

/* ---------- 화면 크기 ---------- */
function resize() {
  const iw = window.innerWidth, ih = window.innerHeight;
  const H = ih < 560 ? 720 : 900;
  const W = Math.round(Math.min(1600, Math.max(H * 4 / 3, H * iw / ih)));
  SC = Math.min(iw / W, ih / H); VW = W; VH = H;
  stage.style.width = W + 'px'; stage.style.height = H + 'px';
  stage.style.transform = `translate(${-W * SC / 2}px,${-H * SC / 2}px) scale(${SC})`;
}
window.addEventListener('resize', resize);
resize();
if (window.matchMedia && matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');

/* ---------- 토스트 ---------- */
let toastT;
function toast(text, img) {
  const t = $('#toast');
  t.innerHTML = (img ? `<img src="${A(img)}" alt="">` : '') + `<span>${text}</span>`;
  t.classList.add('show'); clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), 2600);
}
function giveItem(k) { if (!has(k)) S.items.push(k); beep('item'); toast(ITEMS[k].n + ' 획득', ITEMS[k].img); updateHud(); }

/* ---------- 대화창 ---------- */
let D = null;
function say(who, text, o = {}) {
  return new Promise(res => {
    const c = CAST[who], dl = $('#dlg');
    dl.className = 'show' + (o.img ? ' item' : '') + (c || o.img ? '' : ' noface');
    $('#dFace').src = o.img ? A(o.img) : c ? A(c.f[Math.min(o.f || 0, c.f.length - 1)]) : '';
    $('#dName').innerHTML = c ? c.n + (c.r ? `<span>${c.r}</span>` : '') : (o.name || '');
    $('#dText').textContent = text;
    const ch = $('#dChs'); ch.innerHTML = '';
    $('#panel').style.pointerEvents = 'none';
    if (o.ch) {
      o.ch.forEach((t, i) => {
        const b = document.createElement('button');
        b.textContent = t; b.dataset.i = i;
        if (i === o.ch.length - 1 && o.ch.length > 1) b.classList.add('q');
        b.onclick = e => { e.stopPropagation(); finish(i); };
        ch.appendChild(b);
      });
      D = { res, n: o.ch.length, sel: 0 }; markSel();
      $('#dNx').style.display = 'none';
    } else {
      D = { res, n: 0 };
      $('#dNx').style.display = '';
    }
  });
}
function markSel() { $$('#dChs button').forEach((b, i) => b.classList.toggle('sel', D && i === D.sel)); }
function finish(v) { const d = D; if (!d) return; D = null; $('#panel').style.pointerEvents = ''; beep('tap'); d.res(v); setTimeout(() => { if (!D) $('#dlg').className = ''; }); }
function hideDlg() { $('#dlg').className = ''; D = null; $('#panel').style.pointerEvents = ''; }
$('#dlg').addEventListener('click', () => { if (D && D.n === 0) finish(); });
async function talk(lines) { for (const l of lines) await say(l[0], l[1], l[2] || {}); }

/* ---------- 패널 ---------- */
let PZ = null;
function panel(o) {
  $('#pTitle').textContent = o.title; $('#pIcon').src = A(o.icon || 'ui_c0r0');
  $('#pWk').textContent = o.wk || ''; $('#pWk').style.display = o.wk ? '' : 'none';
  $('#pX').style.display = o.close === false ? 'none' : '';
  $('#pHint').className = 'hintbar';
  $('#panel').style.width = o.w ? o.w + 'px' : '';
  $('#dim').classList.add('show'); $('#panel').classList.add('show');
  clearTimeout(toastT); $('#toast').classList.remove('show');
  const b = $('#pBody'); b.innerHTML = ''; b.scrollTop = 0;
  return b;
}
function closePanel() { $('#dim').classList.remove('show'); $('#panel').classList.remove('show'); PZ = null; }
function puzzle(o, setup) {
  return new Promise(res => {
    const b = panel(o);
    PZ = { res, close: o.close !== false };
    $('#pX').onclick = () => { closePanel(); res(false); };
    setup(b, () => { closePanel(); res(true); });
  });
}
function hint(text, ok) {
  const h = $('#pHint'); h.querySelector('span').textContent = text;
  h.className = 'hintbar show' + (ok ? ' ok' : '');
}
function bump(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
function miss(text, el) { S.miss++; beep('bad'); bump(el, 'shake'); hint(text); }
function good(el) { beep('ok'); bump(el, 'pop'); }

/* ---------- 지도 정의 ---------- */
const SP = { down: 'c0r0', up: 'c1r0', left: 'c0r1', right: 'c1r1' };
const EM = { '!': 'emote_c0r0', '?': 'emote_c1r0', '…': 'emote_c2r0' };
const DOORS = { 1: [22, 't'], 2: [50, 't'], 3: [78, 't'], 4: [22, 'b'], 5: [50, 'b'], 6: [78, 'b'] };
const hubAt = n => { const [x, s] = DOORS[n]; return s === 't' ? { x, y: 33, d: 'down' } : { x, y: 64, d: 'up' }; };

function npc(id, x, y, base, o = {}) {
  return Object.assign({ id, kind: 'npc', x, y, base, turn: !!o.turn, d: o.d || 'down', sp: o.sp, h: o.h, tag: o.tag || (CAST[o.who || id] || {}).n, verb: '말 걸기', solid: true }, o);
}
const MAPS = {};

/* 오프닝: 하은네 골목 */
MAPS.town = {
  name: '하은네 골목 · 새벽 1시 50분', bg: 'town_night', cs: 150,
  walk: [[39, 16, 61, 88], [2, 77, 98, 88], [40, 87, 60, 99]],
  block: [[40, 26, 45, 38], [53, 41, 64, 53]],
  spawn: { x: 50, y: 94, d: 'up' },
  ents: [
    npc('haeun', 27, 84, 'haeun', { turn: true, d: 'right', emote: () => S.f.metHaeun ? '…' : '!', act: async () => {
      if (!S.f.metHaeun) {
        await talk([['haeun', '수사관님... 자고 일어났더니 지갑이 텅 비어 있어요. 0.8 BTC가 전부 사라졌어요.', { f: 0 }],
          ['haeun', '휴대폰은 계속 제가 갖고 있었는데, 어떻게 이럴 수 있죠?', { f: 1 }],
          ['me', '돈이 어디로 갔는지 반드시 찾아내겠습니다.', { f: 0 }]]);
        S.f.metHaeun = 1;
      } else await say('haeun', '선배님이 저기서 기다리세요. 저도 본부로 따라갈게요.', { f: 0 });
    } }),
    npc('mentor', 52, 66, 'mentor', { turn: true, emote: () => S.f.metHaeun ? '!' : '…', act: async () => {
      if (!S.f.metHaeun) return say('mentor', '피해자 이야기부터 듣자. 원룸 앞에 있는 하은 씨에게 가 봐.');
      await talk([['mentor', '신입, 첫 사건이다. 피해 금액은 0.8 BTC.'],
        ['mentor', '겁먹을 필요 없어. 블록체인은 모든 거래가 공개된 장부야. 돈이 지나간 길은 누구나 볼 수 있어.'],
        ['mentor', '장부 확인부터 동결 요청까지 여섯 단계. 본부로 가자.', { f: 1 }]]);
      S.stage = 1; S.t0 = Date.now();
      await go('hub', { x: 46, y: 62, d: 'up' });
    } }),
    npc('worker', 75, 84, null, { sp: 'town2_c1r1', tag: '회사원', emote: () => '…', act: () => talk([['worker', '야근하고 들어가는 길인데 경찰차가 와 있네요. 무슨 일 있어요?'],
      ['worker', '요즘 코인 지갑 털렸다는 이야기, 회사에서도 자주 들려요.']]) })
  ]
};

/* 본부 */
MAPS.hub = {
  name: '사이버수사대 본부', bg: 'hub', cs: 165,
  walk: [[4, 31.5, 96, 69]],
  block: [[4, 34, 34, 63], [60, 34, 68.5, 52], [67.5, 38, 92.5, 56.5], [72, 53, 86.5, 62], [92, 36, 98, 56], [41.5, 40, 50.5, 50]],
  spawn: { x: 46, y: 62, d: 'up' },
  ents: [
    ...[1, 2, 3, 4, 5, 6].map(n => {
      const [x, s] = DOORS[n], t = s === 't';
      return { id: 'door' + n, kind: 'door', x, y: t ? 33.5 : 67.5, lx: x, ly: t ? 28 : 78.5, area: t ? [x - 6, 6, x + 6, 31] : [x - 6, 69, x + 6, 93],
        verb: '들어가기', tag: () => `${n} ${ROOMS[n]} · ${n < S.stage ? '해결' : n === S.stage ? '열림' : '잠김'}`,
        cls: () => n < S.stage ? 'done' : n === S.stage ? 'on' : '',
        act: async () => {
          if (n > S.stage) { beep('bad'); toast('문이 잠겼다 · 앞 단계 먼저'); return; }
          if (n < S.stage) { toast('조사를 마친 방이다'); return; }
          await go('room' + n);
        } };
    }),
    npc('mentor', 38, 60, 'mentor', { turn: true, emote: () => !S.f.hubIntro ? '!' : '?', act: async () => {
      if (!S.f.hubIntro) {
        await talk([['mentor', '여기가 사이버수사대 본부다. 문 여섯 개가 오늘 수사할 여섯 단계야.'],
          ['mentor', '범인 쪽이 장부가 조작됐다고 우기고 있어. 1번 장부 보관실부터 가 보자.', { f: 1 }]]);
        S.f.hubIntro = 1; return;
      }
      const c = await say('mentor', '막히는 곳 있어?', { ch: ['힌트 듣기', '수사 보드 이야기', '닫기'] });
      if (c === 0) await say('mentor', HINTS[S.stage] || HINTS[6]);
      if (c === 1) await say('mentor', `지금까지 단서 ${S.clues.length}개. 오른쪽 위 수첩을 누르면 수사 보드가 열려.`);
    } }),
    npc('haeun', 58, 66, 'haeun', { turn: true, d: 'left', emote: () => S.stage === 2 && !has('phone') ? '!' : '…', act: async () => {
      if (S.stage === 2 && !has('phone')) {
        const c = await say('haeun', '수사관님, 제 휴대폰이 필요하세요?', { f: 0, ch: ['증거 받기 · 휴대폰', '이야기 듣기', '닫기'] });
        if (c === 0) { await say('haeun', '여기요. 어젯밤 문자도 그대로 있어요. 꼭 찾아 주세요.', { f: 1 }); giveItem('phone'); }
        if (c === 1) await say('haeun', '지갑 앱은 제 휴대폰에만 있었어요. 비밀번호도 아무한테 안 알려 줬고요.', { f: 0 });
        return;
      }
      const L = { 1: '장부가 조작됐다니요... 제 0.8 BTC는 분명히 받은 돈이에요.', 2: '휴대폰은 증거 보관실에 맡겨 두셨죠?', 3: '그 문자가 가짜였다니, 아직도 믿기지 않아요.', 4: '돈이 어디로 갔는지 정말 보이는 거예요?', 5: '돈이 다른 코인으로 바뀌었다고요? 그래도 따라갈 수 있어요?', 6: '거래소에 들어가기 전에 막을 수 있을까요?' };
      await say('haeun', L[S.stage] || L[6], { f: S.stage >= 5 ? 2 : 0 });
    } }),
    npc('desk', 46, 50, null, { sp: 'sit_c0r0', h: 175, tag: '상황 접수 담당', solid: false, emote: () => '…', act: () => talk([['desk', '오늘 밤만 지갑 털렸다는 신고가 세 번째예요.'],
      ['desk', '거의 다 지갑 보안센터라면서 복구 문구를 입력하라는 문자였대요.']]) }),
    npc('analyst', 90, 64, null, { sp: 'staff_c1r0', h: 160, tag: '분석팀 직원', emote: () => '?', act: async () => {
      await say('analyst', HINTS[S.stage] || HINTS[6]);
    } })
  ]
};
const HINTS = {
  1: '1번 장부 보관실 기록 담당에게 장부 사본부터 받으세요. 앞 블록 해시와 실제 해시가 다른 곳이 있어요.',
  2: '하은 씨에게 휴대폰을 받아 2번 증거 보관실 증거물 담당에게 맡기세요. 무언가를 입력하라는 문자가 수상해요.',
  3: '3번 거래 분석실 포렌식 분석관이 거래 기록을 갖고 있어요. 거래는 개인키 서명에서 시작해요.',
  4: '4번 블록탐색기실 분석관을 만난 뒤 화면 속으로 들어가세요. 지갑은 거스름돈을 매번 새 주소로 보내요.',
  5: '5번 체인 추적실 자료 담당에게 기록을 받고 추적 지도를 펼치세요. 체인을 바꿔도 시간과 금액은 남아요.',
  6: '6번 국제공조실 검사님께 동결 요청서를 받아 거래소로 가세요. 돈이 지나간 길을 증명하는 단서가 필요해요.'
};

/* 방 공통 */
function room(n, o) {
  return Object.assign({ name: `${n} ${ROOMS[n]}`, bg: o.bg, cs: 165, n,
    exits: [{ area: o.exit, to: 'hub', at: () => hubAt(n) }],
    onEnter: async () => { if (!S.f['in' + n]) { S.f['in' + n] = 1; await o.intro(); } } }, o);
}

MAPS.room1 = room(1, {
  bg: 'room1_ledger', walk: [[11, 41, 89, 90.5], [43, 89, 57, 97]], block: [[26, 44, 74, 77], [30, 85, 40, 100], [60, 85, 70, 100]],
  spawn: { x: 50, y: 86, d: 'up' }, exit: [43, 92, 57, 100],
  intro: () => talk([['mentor', '범인 쪽이 하은은 원래 0.8 BTC가 없었다며 장부 사본을 퍼뜨렸어.', { f: 1 }],
    ['mentor', '사본에서 고쳐진 블록 하나를 찾자. 사본은 기록 담당이 갖고 있어.']]),
  ents: [
    npc('mentor', 81, 70, 'mentor', { turn: true, d: 'left', emote: () => '?', act: () => say('mentor', has('ledger') ? '탁자의 블록을 조사해. 블록마다 앞 블록의 해시가 적혀 있어. 어긋난 곳을 찾으면 돼.' : '기록 담당에게 장부 사본부터 받아 와.') }),
    npc('recorder', 17, 52, null, { sp: 'staff_c1r1', h: 160, tag: '기록 담당', emote: () => has('ledger') ? '…' : '!', act: async () => {
      for (;;) {
        const opts = has('ledger') ? ['해시가 뭐예요?', '닫기'] : ['장부 사본 받기', '해시가 뭐예요?', '닫기'];
        const c = await say('recorder', has('ledger') ? '사본은 탁자에 펼쳐 두었어요.' : '사본 확인하러 오셨죠?', { ch: opts });
        const k = opts[c];
        if (k === '장부 사본 받기') { await say('recorder', '블록 101부터 104까지 사본이에요. 탁자에 펼쳐 둘게요.'); giveItem('ledger'); refresh(); }
        else if (k === '해시가 뭐예요?') await talk([['recorder', '블록 내용으로 계산한 지문 같은 값이에요. 내용이 조금만 바뀌어도 값이 완전히 달라져요.'],
          ['recorder', '그리고 블록마다 바로 앞 블록의 해시를 품고 있어서, 블록들이 사슬처럼 이어져요.']]);
        else return;
      }
    } }),
    ...[37, 46, 55, 64].map((x, i) => ({ id: 'blk' + i, kind: 'deco', x, y: 61, h: 76, sp: () => S.f.s1 && i === 1 ? 'obj_block_tampered' : 'obj_block_normal' })),
    ...[41.5, 50.5, 59.5].map((x, i) => ({ id: 'lnk' + i, kind: 'deco', x, y: 56, h: 34, sp: () => S.f.s1 && i === 1 ? 'obj_chain_links_c1r0' : 'obj_chain_links' })),
    { id: 'table1', kind: 'hot', area: [26, 44, 74, 77], ap: [50, 82], tag: '장부 탁자', lx: 50, ly: 47, verb: '조사하기', gx: 50, gy: 49, glow: () => has('ledger') && !S.f.s1,
      act: async () => {
        if (!has('ledger')) { toast('장부 사본이 없다 · 기록 담당'); return; }
        if (await p1()) { S.f.s1 = 1; refresh(); await clearStage(1); }
      } }
  ]
});

MAPS.room2 = room(2, {
  bg: 'room2_evidence', walk: [[3, 44, 97, 90.5], [43, 89, 57, 97]], block: [[3, 48, 28, 86], [33, 51, 65, 80], [69, 50, 86, 84], [88, 46, 98, 84], [27, 86, 40, 100], [60, 86, 73, 100]],
  spawn: { x: 50, y: 86, d: 'up' }, exit: [43, 92, 57, 100],
  intro: () => talk(has('phone') ? [['mentor', '장부는 진짜였어. 그렇다면 범인은 어떻게 하은의 지갑을 열었을까.', { f: 1 }], ['mentor', '하은의 휴대폰을 증거물 담당에게 맡기고 문자함을 확인하자.']]
    : [['mentor', '장부는 진짜였어. 그렇다면 범인은 어떻게 하은의 지갑을 열었을까.', { f: 1 }], ['mentor', '하은의 휴대폰이 필요해. 본부 복도에 있는 하은에게 받아 와.']]),
  ents: [
    npc('mentor', 20, 89, 'mentor', { turn: true, d: 'right', emote: () => '?', act: () => say('mentor', !has('phone') ? '하은에게 휴대폰부터 받아 와. 본부 복도에 있어.' : !S.f.phoneGiven ? '증거물 담당에게 휴대폰을 맡겨.' : '탁자 위 휴대폰을 조사해. 무언가를 입력하라고 요구하는 문자가 있는지 봐.') }),
    npc('keeper', 67, 47, null, { sp: 'staff2_c0r0', h: 165, tag: '증거물 담당', emote: () => has('phone') && !S.f.phoneGiven ? '!' : '…', act: async () => {
      if (has('phone') && !S.f.phoneGiven) {
        const c = await say('keeper', '피해자 휴대폰인가요?', { ch: ['휴대폰 맡기기', '닫기'] });
        if (c === 0) { await say('keeper', '증거물 번호를 붙였어요. 분석 탁자에 올려 둘게요.'); S.f.phoneGiven = 1; toast('휴대폰을 분석 탁자에 올렸다', 'obj_phone'); refresh(); }
        return;
      }
      if (!has('phone')) return say('keeper', '분석할 휴대폰이 아직 안 들어왔어요. 피해자에게 받아 오세요.');
      await talk([['keeper', '개인 지갑은 시드 구문 12단어가 열쇠예요. 그 단어가 새면 누구든 지갑을 되살릴 수 있어요.']]);
    } }),
    { id: 'phone', kind: 'deco', x: 49, y: 69, h: 62, sp: 'obj_phone', show: () => !!S.f.phoneGiven },
    { id: 'table2', kind: 'hot', area: [33, 51, 65, 80], ap: [49, 84], tag: '분석 탁자', lx: 49, ly: 53, verb: '조사하기', gx: 49, gy: 60, glow: () => !!S.f.phoneGiven && !S.f.s2,
      act: async () => {
        if (!S.f.phoneGiven) { toast(has('phone') ? '증거물 담당에게 먼저 맡기기' : '조사할 증거가 없다'); return; }
        if (await p2()) { S.f.s2 = 1; await clearStage(2); }
      } }
  ]
});

MAPS.room3 = room(3, {
  bg: 'room3_analysis', walk: [[4, 34, 96, 93], [42, 90, 58, 97]],
  block: [[3, 38, 24, 61], [27, 36, 46, 52], [51, 36, 71, 52], [74, 37, 98, 63], [5, 64, 26, 84], [32, 64, 67, 82], [72, 64, 94, 84], [0, 88, 11, 100], [89, 88, 100, 100]],
  spawn: { x: 50, y: 91, d: 'up' }, exit: [42, 95, 58, 100],
  intro: () => talk([['mentor', '범인은 훔친 12단어로 하은의 지갑을 되살려 코인을 보냈어.', { f: 1 }],
    ['mentor', '그 거래가 장부에 올라가기까지의 과정을 되짚자. 거래 기록은 포렌식 분석관에게 있어.']]),
  ents: [
    npc('mentor', 64, 61, 'mentor', { turn: true, d: 'left', emote: () => '?', act: () => say('mentor', has('txlog') ? '탁자에서 거래가 처리되는 순서를 맞춰 봐. 시작은 개인키 서명이야.' : '포렌식 분석관에게 거래 기록부터 받아.') }),
    npc('forensic', 28, 61, null, { sp: 'staff2_c1r0', h: 165, tag: '포렌식 분석관', emote: () => has('txlog') ? '…' : '!', act: async () => {
      for (;;) {
        const opts = has('txlog') ? ['메모리풀이 뭐예요?', '닫기'] : ['거래 기록 받기', '메모리풀이 뭐예요?', '닫기'];
        const c = await say('forensic', has('txlog') ? '기록은 탁자에 펼쳐 두었어요.' : '탈취 거래 기록 뽑아 뒀어요.', { ch: opts });
        const k = opts[c];
        if (k === '거래 기록 받기') { await say('forensic', '12월 9일 새벽 1시 58분 거래예요. 처리 과정 카드도 같이 드릴게요.'); giveItem('txlog'); refresh(); }
        else if (k === '메모리풀이 뭐예요?') await say('forensic', '노드 검증을 통과한 거래가 블록에 담기기 전에 기다리는 대기실이에요. 수수료가 높은 거래를 채굴자가 먼저 담아요.');
        else return;
      }
    } }),
    { id: 'table3', kind: 'hot', area: [32, 64, 67, 84], ap: [50, 61], tag: '거래 흐름 탁자', lx: 50, ly: 66, verb: '조사하기', gx: 50, gy: 72, glow: () => has('txlog') && !S.f.s3,
      act: async () => {
        if (!has('txlog')) { toast('거래 기록이 없다 · 포렌식 분석관'); return; }
        if (await p3()) { S.f.s3 = 1; await clearStage(3); }
      } }
  ]
});

MAPS.room4 = room(4, {
  bg: 'room4_explorer', walk: [[4, 40, 96, 95], [40, 93, 60, 99]],
  block: [[3, 50, 14, 82], [87, 48, 98, 82], [21, 41, 47, 55], [53, 41, 79, 55], [21, 60, 47, 74], [53, 60, 79, 74], [21, 79, 47, 92], [53, 79, 79, 92], [0, 88, 14, 100], [86, 88, 100, 100]],
  spawn: { x: 50, y: 93, d: 'up' }, exit: [40, 97, 60, 100],
  intro: () => talk([['mentor', '여기부터 진짜 추적이다. 블록탐색기는 블록체인의 검색창이야. 주소를 넣으면 그 주소의 거래가 다 보여.', { f: 1 }],
    ['mentor', '비트코인은 받은 덩어리(UTXO)를 쪼개 쓸 수 없어. 그래서 보낼 때마다 남는 돈이 거스름돈(체인지)으로 범인 지갑에 돌아가.'],
    ['mentor', '블록체인 분석관 이야기를 듣고 화면 속 거래 흐름으로 들어가자.']]),
  ents: [
    npc('mentor', 82, 90, 'mentor', { turn: true, d: 'left', emote: () => '?', act: () => say('mentor', S.f.chainTalk ? '위쪽 큰 화면을 조사해. 출력 두 개 중 범인의 거스름돈을 골라 따라가는 거야.' : '블록체인 분석관부터 만나 봐. 왼쪽 위에 있어.') }),
    npc('chain', 17, 46, null, { sp: 'staff2_c0r1', h: 165, tag: '블록체인 분석관', emote: () => S.f.chainTalk ? '…' : '!', act: async () => {
      await talk([['chain', '체인지 주소는 사용자가 정하지 않아요. 지갑이 보낼 때 알아서 새 주소를 만들고, 다시 쓰지 않아요.'],
        ['chain', '그 주소의 개인키는 보낸 사람 지갑에 있어요. 보낸 사람 입장에선 거스름돈도 자기 돈이죠.'],
        ['chain', '체인지를 받는 사람으로 착각하면 돈의 흐름을 엉뚱하게 쫓게 돼요. 처음 나타난 새 주소인지부터 보세요.']]);
      S.f.chainTalk = 1;
    } }),
    { id: 'screen4', kind: 'hot', area: [20, 4, 80, 40], ap: [50, 41.5], tag: '블록탐색기 화면', lx: 50, ly: 38, verb: '조사하기', gx: 50, gy: 20, glow: () => !!S.f.chainTalk,
      act: async () => {
        if (!S.f.chainTalk) { toast('블록체인 분석관과 먼저 대화'); return; }
        await go('fork');
      } }
  ]
});

/* 블록탐색기 거리 (4단계) */
const HOPS = [
  { tx: 'fake-tx 8c1e47…a0', at: '02:14', from: 'fake-1G7k', amt: '0.7990', outs: [
    { a: 'fake-3Shp', v: '0.1500', first: '2년 전', cnt: '1,284건' },
    { a: 'fake-1Qn4', v: '0.6480', change: true }] },
  { tx: 'fake-tx 3f07c2…9d', at: '02:31', from: 'fake-1Qn4', amt: '0.6480', outs: [
    { a: 'fake-1Pc2', v: '0.4470', change: true },
    { a: 'fake-1Mz8', v: '0.2000', first: '11개월 전', cnt: '2,931건' }] },
  { tx: 'fake-tx d92a5b…17', at: '02:47', from: 'fake-1Pc2', amt: '0.4470', outs: [
    { a: 'fake-1Wd3', v: '0.1000', first: '3년 전', cnt: '506건' },
    { a: 'fake-1Tr6', v: '0.3460', change: true }] }
];
const STEPS_B = [[39, 64], [41, 71], [44, 78], [49, 84], [56, 88], [63, 90], [70, 91], [77, 91.5]];
MAPS.fork = {
  name: '4 블록탐색기 거리', bg: 'fork_street', cs: 145,
  walk: [[27, 37, 99, 50], [6, 27, 36, 62], [30, 48, 44, 72], [36, 68, 52, 88], [44, 80, 99, 96]],
  block: [[11, 33, 28, 45], [22, 49, 33, 60]],
  spawn: { x: 15, y: 58, d: 'right' },
  labels: [{ x: 70, y: 31, h: '갈래 A · 상점 거리', s: '오래 쓰인 가게 주소들' }, { x: 80, y: 57, h: '갈래 B · 새집', s: '오늘 처음 생긴 집' }],
  onEnter: async () => { if (!S.f.forkIn) { S.f.forkIn = 1; await talk([['me', '거래 흐름이 거리처럼 펼쳐졌다. 코인 발자국이 표지판 앞에서 두 갈래로 갈라진다.', { f: 1 }]]); } },
  ents: [
    { id: 'portal4', kind: 'obj', x: 15, y: 61, h: 70, sp: 'fx_c2r1', tag: '4 블록탐색기실', verb: '돌아가기', solid: false, act: () => go('room4', { x: 50, y: 43, d: 'down' }) },
    { id: 'cart', kind: 'deco', x: 31, y: 66, h: 74, sp: 'obj_coin_cart' },
    ...[[33, 58], [36, 54], [53, 44], [59, 42.5], [65, 41.5]].map(([x, y], i) => ({ id: 'sa' + i, kind: 'deco', x, y, h: 40, sp: i < 2 ? 'obj_coin_steps' : 'obj_coin_steps_c2r1', step: true, op: i < 2 ? 1 : .45 })),
    ...STEPS_B.map(([x, y], i) => ({ id: 'sb' + i, kind: 'deco', x, y, h: 42, sp: 'obj_coin_steps_c2r1', step: true, show: () => i < [0, 3, 6, 8][S.hops] })),
    { id: 'sign', kind: 'obj', x: 42, y: 49, h: 112, sp: 'obj_signpost', tag: '갈림길 표지판', verb: '조사하기', solid: true, glow: () => !S.f.s4, gx: 42, gy: 37,
      emote: () => !S.f.s4 ? '!' : null, act: async () => { if (!S.f.s4) await p4(); } },
    npc('delivery', 33, 55, null, { sp: 'town_c1r0', h: 135, tag: '택배 기사', emote: () => S.f.tDel ? '…' : '!', act: async () => {
      await say('delivery', '아까 코인 수레가 저 표지판 앞에서 둘로 갈라졌어요. 한쪽은 단골 가게로, 다른 쪽은 처음 보는 새집으로요.');
      const c = await say('delivery', '더 궁금한 거 있어요?', { ch: ['새집 이야기 더 묻기', '대화 끝내기'] });
      if (c === 0) await say('delivery', '새집은 오늘 처음 생긴 주소래요. 그런데 거기 들어간 돈이 바로 다음 거래에 또 쓰였어요.');
      S.f.tDel = 1;
    } }),
    npc('customer', 62, 41.5, null, { sp: 'town_c1r1', h: 135, tag: '가게 손님', emote: () => '?', act: () => say('customer', '이 상점 거리 가게들은 몇 년째 같은 주소로 손님 돈을 받아요. 거래 기록이 수천 건이에요.') }),
    npc('owner', 80, 41.5, null, { sp: 'town2_c0r0', h: 135, tag: '가게 주인', emote: () => '…', act: () => say('owner', '우리 가게 주소로는 하루에도 수십 건씩 돈이 들어와요. 받는 쪽이죠.') }),
    npc('grandpa', 8, 48, null, { sp: 'town_c0r1', h: 135, tag: '산책하는 할아버지', emote: () => '…', act: () => say('grandpa', '저 새집 말이야, 거래할 때마다 새로 지어진다더군. 한 번 쓰고는 다시 안 쓴대.') }),
    npc('hacker', 88, 90, 'hacker', { turn: true, d: 'left', tag: '???', show: () => !S.f.hackerGone, emote: () => '!', act: async () => {
      await talk([['hacker', '여기까지 따라왔어? 블록체인은 익명이야. 주소만 남을 뿐, 날 찾을 순 없어.', { f: 0 }],
        ['hacker', '궁금하면 Gh0st라고만 불러 둬.', { f: 0 }]]);
      giveItem('nick'); S.f.hackerGone = 1; refresh();
      await say('me', '사라졌다. 닉네임만으로는 아무것도 증명할 수 없다.', { f: 1 });
    } })
  ]
};

MAPS.room5 = room(5, {
  bg: 'room5_chain', walk: [[4, 42, 96, 92], [40, 90, 60, 97]], block: [[2, 50, 19, 80], [24, 40, 77, 83], [81, 45, 98, 80], [0, 86, 12, 100], [88, 86, 100, 100]],
  spawn: { x: 50, y: 89, d: 'up' }, exit: [40, 94, 60, 100],
  intro: () => talk([['mentor', '범인은 남은 0.346 BTC를 스테이블코인 USDT로 바꿨어. 1 USDT가 1달러에 맞춰져 있어서 범인들이 돈을 옮길 때 자주 써.', { f: 1 }],
    ['mentor', '그리고 30,300 USDT를 세 번에 나눠 TRON 체인에서 빼서 이더리움 체인으로 갈아탔어. 체인이 바뀌면 주소가 이어지지 않지.'],
    ['mentor', '하지만 시간과 금액은 남는다. 자료 담당에게 기록을 받아서 추적 지도를 펼쳐.']]),
  ents: [
    npc('mentor', 84, 86, 'mentor', { turn: true, d: 'left', emote: () => '?', act: () => say('mentor', has('chainlog') ? '탁자의 추적 지도를 조사해. 출금과 입금을 시간과 금액으로 짝지으면 돼.' : '자료 담당에게 출금·입금 기록부터 받아.') }),
    npc('reader', 13, 86, null, { sp: 'staff_c0r1', h: 160, tag: '자료 담당', emote: () => has('chainlog') ? '…' : '!', act: async () => {
      for (;;) {
        const opts = has('chainlog') ? ['TRON 이야기', '닫기'] : ['기록 받기', 'TRON 이야기', '닫기'];
        const c = await say('reader', has('chainlog') ? '지도에 기록을 올려 두었어요.' : 'TRON 출금 기록과 이더리움 입금 기록 정리해 뒀어요.', { ch: opts });
        const k = opts[c];
        if (k === '기록 받기') { await say('reader', '출금 세 건, 입금 다섯 건이에요. 입금 중에는 상관없는 것도 섞여 있어요.'); giveItem('chainlog'); refresh(); }
        else if (k === 'TRON 이야기') await say('reader', 'TRON은 수수료가 싸고 빨라서 USDT 송금에 많이 쓰여요. 그만큼 범인들도 자주 거쳐 가요.');
        else return;
      }
    } }),
    { id: 'table5', kind: 'hot', area: [24, 40, 77, 83], ap: [50, 87], tag: '추적 지도', lx: 50, ly: 48, verb: '조사하기', gx: 50, gy: 60, glow: () => has('chainlog') && !S.f.s5,
      act: async () => {
        if (!has('chainlog')) { toast('출금·입금 기록이 없다 · 자료 담당'); return; }
        await go('river');
      } }
  ]
});

/* 두 체인의 섬 (5단계) */
MAPS.river = {
  name: '5 두 체인의 섬', bg: 'river_islands', cs: 135,
  walk: [[3, 40, 40, 72], [14, 33, 42, 42], [40, 44, 64, 57], [60, 32, 97, 74]],
  block: [[2, 40, 15, 58], [17, 48, 31, 60], [5, 60, 19, 70], [29, 37, 38, 44], [70, 8, 86, 32], [64, 34, 77, 45], [80, 24, 100, 47], [79, 46, 98, 58], [65, 57, 74, 68], [76, 60, 89, 73], [91, 55, 100, 75]],
  spawn: { x: 25, y: 66, d: 'right' },
  labels: [{ x: 22, y: 33, h: 'TRON 체인', s: '출금 3건' }, { x: 82, y: 23, h: '이더리움 체인', s: '입금 5건' }],
  onEnter: async () => { if (!S.f.riverIn) { S.f.riverIn = 1; await talk([['me', '왼쪽 섬이 TRON, 오른쪽 섬이 이더리움. 다리를 건너간 돈의 짝을 찾아야 한다.', { f: 0 }]]); } },
  ents: [
    { id: 'portal5', kind: 'obj', x: 25, y: 69, h: 66, sp: 'fx_c2r1', tag: '5 체인 추적실', verb: '돌아가기', solid: false, act: () => go('room5', { x: 50, y: 87, d: 'up' }) },
    ...[[44, 52], [50, 51.5], [56, 52]].map(([x, y], i) => ({ id: 'rs' + i, kind: 'deco', x, y, h: 38, sp: 'obj_coin_steps_c2r1', step: true })),
    { id: 'bridge', kind: 'hot', area: [41, 44, 63, 58], ap: [38, 52], tag: '체인 사이 다리', lx: 52, ly: 43, verb: '조사하기', gx: 52, gy: 49, glow: () => !S.f.s5,
      act: async () => { if (S.f.s5) return; if (await p5()) { S.f.s5 = 1; await clearStage(5); } } },
    npc('vendor', 35, 66, null, { sp: 'town2_c1r0', h: 125, tag: '노점 주인', emote: () => '…', act: () => say('vendor', '새벽 세 시 넘어서 USDT를 실은 수레 세 대가 다리를 건너갔어요. 몇 분 간격으로요.') }),
    npc('neighbor', 70, 52, null, { sp: 'town_c0r0', h: 125, tag: '섬 주민', emote: () => '?', act: () => say('neighbor', '건너온 수레는 몇 분 뒤에 이쪽에 도착했어요. 실은 금액은 그대로였고요. 몇 시간 뒤에 온 수레는 다른 사람 거였어요.') })
  ]
};

MAPS.room6 = room(6, {
  bg: 'room6_intl', walk: [[3, 42, 97, 92], [38, 90, 62, 97]],
  block: [[3, 45, 27, 80], [14, 40, 21, 58], [31, 44, 69, 86], [77, 53, 92, 74], [91, 53, 98, 73], [5, 87, 27, 100], [73, 87, 95, 100]],
  spawn: { x: 50, y: 89, d: 'up' }, exit: [38, 94, 62, 100],
  intro: () => talk([['mentor', '모인 30,300 USDT가 거래소 입금 주소로 향하고 있어.', { f: 1 }],
    ['mentor', '블록탐색기는 사실만 보여 줘. 이 주소가 누구 건지는 거래소가 가진 실명 정보(KYC)와 맞춰 봐야 알 수 있어.'],
    ['mentor', '검사님께 동결 요청서를 받아. 그다음 국제공조 화면으로 거래소를 연결하자.']]),
  ents: [
    npc('mentor', 82, 84, 'mentor', { turn: true, d: 'left', emote: () => '?', act: () => say('mentor', has('doc') ? '위쪽 큰 화면을 조사해서 거래소로 가자.' : '왼쪽 아래 검사님께 동결 요청서부터 받아.') }),
    npc('intl', 85, 49, 'intl', { turn: true, emote: () => '…', act: () => talk([['intl', 'Bybit 해킹 때 북한 Lazarus 그룹이 401,000 ETH를 빼내 수천 개 주소로 흩었어요.'],
      ['intl', '그리스는 거래소 사용자 지갑으로 들어오는 같은 흐름을 잡아 바로 동결했어요. 유럽 최초의 실시간 온체인 압류였죠.']]) }),
    npc('pros', 31, 90, null, { sp: 'staff2_c1r1', h: 165, tag: '담당 검사', emote: () => has('doc') ? '…' : '!', act: async () => {
      if (has('doc')) return say('pros', '요청서에는 하은 씨 돈이 그 주소까지 간 길을 증명하는 단서를 붙여야 해요.');
      const c = await say('pros', '거래소 동결 요청서 준비됐어요.', { ch: ['동결 요청서 받기', '닫기'] });
      if (c === 0) { await say('pros', '닉네임 같은 건 증거가 안 돼요. 장부에 남은 거래와 추적 결과로 채우세요.'); giveItem('doc'); refresh(); }
    } }),
    { id: 'screen6', kind: 'hot', area: [22, 5, 78, 43], ap: [25, 43.5], tag: '국제공조 화면', lx: 50, ly: 40, verb: '조사하기', gx: 50, gy: 22, glow: () => has('doc'),
      act: async () => {
        if (!has('doc')) { toast('동결 요청서가 없다 · 담당 검사'); return; }
        await go('exchange');
      } }
  ]
});

/* 거래소 로비 (6단계) */
MAPS.exchange = {
  name: '6 거래소 로비', bg: 'exchange', cs: 150,
  walk: [[4, 43, 96, 72], [33, 72, 67, 93]],
  block: [[3, 48, 25, 72], [74, 48, 97, 72], [31, 47, 69, 67], [33, 68, 37, 86], [43, 68, 57, 88], [63, 68, 67, 86]],
  spawn: { x: 40, y: 91, d: 'up' },
  onEnter: async () => { if (!S.f.exIn) { S.f.exIn = 1; await talk([['radio', '거래소 보안 담당이 기다리고 있어. 입금이 확정되기 전에 요청서를 내!', { f: 1 }]]); } },
  ents: [
    { id: 'portal6', kind: 'obj', x: 30, y: 92, h: 64, sp: 'fx_c2r1', tag: '6 국제공조실', verb: '돌아가기', solid: false, act: () => go('room6', { x: 25, y: 43.5, d: 'down' }) },
    { id: 'gate', kind: 'deco', x: 50, y: 88, h: 150, sp: () => S.f.s6 ? 'obj_gate_closed' : 'obj_gate_open' },
    { id: 'xcart', kind: 'deco', x: 51, y: 97, h: 70, sp: 'obj_coin_cart' },
    { id: 'gtag', kind: 'hot', area: [43, 70, 57, 88], tag: () => S.f.s6 ? '입금 게이트 · 동결' : '입금 게이트 · 열림', lx: 50, ly: 73, cls: () => S.f.s6 ? '' : 'on' },
    npc('exch', 50, 46, 'exchange', { turn: true, ap: [45, 45], tag: '거래소 보안 담당', who: 'exch', emote: () => S.f.s6 ? '…' : '!', act: async () => {
      if (S.f.s6) return say('exch', '동결 완료됐습니다. 계정 실명 정보는 공문으로 보내 드릴게요.');
      const c = await say('exch', '입금 주소 fake-0xE4c9로 큰 금액이 들어오고 있어요. 확정까지 얼마 안 남았어요.', { ch: ['동결 요청서 내기', '닫기'] });
      if (c !== 0) return;
      if (await p6()) {
        S.f.s6 = 1; refresh();
        await talk([['hacker', '...계정이 막혔다고? 주소만으로는 못 잡는다더니!', { f: 1 }],
          ...(S.late ? [['radio', '거래소 회신이 왔다. 30,300 USDT 중 21,500 USDT 동결. 나머지는 확정 직후 빠져나갔어.', { f: 1 }],
            ['radio', '그래도 계정 실명 정보를 받았다. 범인 신원을 특정했어. 다음엔 더 빨리 가자, 신입.']]
            : [['radio', '거래소 회신이 왔다. 30,300 USDT 전액 동결, 계정 실명 정보 확보!', { f: 2 }]])]);
        await clearStage(6);
      }
    } }),
    npc('guard', 64, 91, null, { sp: 'town2_c0r1', h: 140, tag: '경비원', emote: () => '…', act: () => say('guard', S.f.s6 ? '게이트가 닫혔어요. 이제 아무것도 못 지나가요.' : '입금 게이트는 지금도 열려 있어요. 서두르세요.') })
  ]
};

/* ---------- 지도 그리기 ---------- */
const px = v => v * KX, py = v => v * KY;
function build(id) {
  const M = MAPS[id]; CUR = M; S.map = id;
  world.innerHTML = `<img class="bg" src="${A('map_' + M.bg)}" alt="">`;
  (M.labels || []).forEach(l => {
    const d = document.createElement('div'); d.className = 'lbl'; d.style.left = px(l.x) + 'px'; d.style.top = py(l.y) + 'px'; d.style.zIndex = 3000;
    d.innerHTML = `${l.h}<small>${l.s}</small>`; world.appendChild(d);
  });
  M.ents.forEach(e => {
    e.els = {};
    if (e.sp || e.base) {
      const d = document.createElement('div'); d.className = 'ent ' + e.kind; d.dataset.id = e.id;
      d.style.left = px(e.x) + 'px'; d.style.top = py(e.y) + 'px'; d.style.zIndex = e.step ? 5 : Math.round(py(e.y));
      if (e.kind === 'deco') d.style.pointerEvents = 'none';
      if (e.op) d.style.opacity = e.op;
      d.innerHTML = `<img class="sp" alt="" style="height:${e.h || M.cs}px">` + (e.kind === 'npc' || e.kind === 'obj' ? '<div class="tg"></div><img class="em" alt="" style="display:none">' : '');
      world.appendChild(d); e.els.ent = d;
    }
    if (e.area) {
      const [x1, y1, x2, y2] = e.area, h = document.createElement('div'); h.className = 'hot'; h.dataset.id = e.id;
      Object.assign(h.style, { left: px(x1) + 'px', top: py(y1) + 'px', width: px(x2 - x1) + 'px', height: py(y2 - y1) + 'px', zIndex: 1 });
      world.appendChild(h); e.els.hot = h;
    }
    if (e.lx != null) {
      const l = document.createElement('div'); l.className = 'lbl' + (e.kind === 'door' ? ' door' : ' door on'); l.style.left = px(e.lx) + 'px'; l.style.top = py(e.ly) + 'px'; l.style.zIndex = 2500;
      world.appendChild(l); e.els.lbl = l;
    }
    if (e.glow) {
      const g = document.createElement('img'); g.className = 'glow'; g.src = A('fx_c0r0'); g.alt = '';
      g.style.left = px(e.gx) + 'px'; g.style.top = py(e.gy) + 'px'; g.style.zIndex = 2400; world.appendChild(g); e.els.glow = g;
    }
  });
  const me = document.createElement('div'); me.className = 'ent'; me.id = 'me';
  me.innerHTML = `<img class="sp" alt="" style="height:${M.cs}px"><div class="tg">나</div>`;
  world.appendChild(me);
  $('#place').textContent = M.name;
  refresh();
}
const val = v => typeof v === 'function' ? v() : v;
function refresh() {
  if (!CUR) return;
  CUR.ents.forEach(e => {
    const vis = !e.show || e.show(); e.vis = vis;
    const E = e.els || {};
    if (E.ent) {
      E.ent.style.display = vis ? '' : 'none';
      const src = e.base ? e.base + '_' + SP[e.d] : val(e.sp);
      const im = E.ent.querySelector('.sp'); if (im.dataset.s !== src) { im.src = A(src); im.dataset.s = src; }
      const tg = E.ent.querySelector('.tg'); if (tg) tg.textContent = val(e.tag) || '';
      const em = E.ent.querySelector('.em');
      if (em) { const m = e.emote && e.emote(); em.style.display = m ? '' : 'none'; if (m) em.src = A(EM[m]); }
    }
    if (E.hot) E.hot.style.display = vis ? '' : 'none';
    if (E.lbl) { E.lbl.textContent = val(e.tag); E.lbl.className = 'lbl door ' + (e.cls ? e.cls() : 'on') + (e === NEAR ? ' near' : ''); E.lbl.style.display = vis ? '' : 'none'; }
    if (E.glow) E.glow.style.display = vis && e.glow() ? '' : 'none';
  });
  updateHud();
}

/* ---------- HUD ---------- */
const CLUE_IC = ['clue_c0r0', 'clue_c1r0', 'clue_c2r0', 'clue_c0r1', 'clue_c1r1', 'clue_c2r1'];
function updateHud() {
  $('#clues').innerHTML = `단서 ${S.clues.length}/6 ` + CLUE_IC.map((c, i) => `<img src="${A(c)}" alt="" class="${S.clues.includes(i + 1) ? '' : 'off'}">`).join('');
  const m = missionText();
  const mi = $('#mission');
  if (mi.dataset.m !== m) {
    mi.dataset.m = m;
    mi.innerHTML = `<b>미션</b><span class="mt"><br>${m}<br><span class="lg">! 새 이야기 · ? 힌트 · … 잡담</span></span>`;
    miniMission(mi);
  }
  $('#bSnd').classList.toggle('off', S.muted);
}
/* 휴대폰처럼 낮은 화면에서는 미션 카드가 인물을 가리지 않게 잠시 뒤 접고, 누르면 다시 펼침 */
let miT = 0;
function miniMission(mi) {
  mi.classList.remove('mini'); clearTimeout(miT);
  if (innerHeight < 560) miT = setTimeout(() => mi.classList.add('mini'), 4000);
}
$('#mission').addEventListener('click', e => { e.stopPropagation(); const mi = e.currentTarget; if (mi.classList.contains('mini')) miniMission(mi); else mi.classList.add('mini'); });
function missionText() {
  const st = S.stage, mp = S.map;
  if (st === 0) return S.f.metHaeun ? '선배 수사관과 대화' : '하은과 대화';
  if (mp === 'hub') {
    if (!S.f.hubIntro) return '선배 수사관과 대화';
    if (st === 2 && !has('phone')) return '하은에게 휴대폰 받기';
    return `${st}번 문 · ${ROOMS[st]} 조사`;
  }
  switch (st) {
    case 1: return has('ledger') ? '장부 탁자 조사 · 고쳐진 블록 찾기' : '기록 담당에게 장부 사본 받기';
    case 2: return !has('phone') ? '본부 복도의 하은에게 휴대폰 받기' : !S.f.phoneGiven ? '증거물 담당에게 휴대폰 맡기기' : '분석 탁자의 휴대폰 조사';
    case 3: return has('txlog') ? '거래 흐름 탁자 조사 · 처리 순서 맞추기' : '포렌식 분석관에게 거래 기록 받기';
    case 4: return !S.f.chainTalk ? '블록체인 분석관과 대화' : mp !== 'fork' ? '블록탐색기 화면 조사' : `갈림길 표지판 조사 · 거스름돈 추적 ${S.hops}/3`;
    case 5: return !has('chainlog') ? '자료 담당에게 기록 받기' : mp !== 'river' ? '추적 지도 조사' : '체인 사이 다리 조사 · 출금과 입금 짝 찾기';
    case 6: return !has('doc') ? '담당 검사에게 동결 요청서 받기' : mp !== 'exchange' ? '국제공조 화면 조사 · 거래소 연결' : S.f.s6 ? '동결 완료' : '거래소 보안 담당에게 동결 요청';
  }
  return '';
}

/* ---------- 이동·충돌 ---------- */
function inR(x, y, r) { return x >= px(r[0]) && x <= px(r[2]) && y >= py(r[1]) && y <= py(r[3]); }
function free(x, y) {
  const M = CUR;
  if (!M.walk.some(r => inR(x, y, r))) return false;
  if (M.block.some(r => inR(x, y, r))) return false;
  for (const e of M.ents) {
    if (!e.solid || !e.vis || e.kind === 'deco') continue;
    const ex = px(e.x), ey = py(e.y);
    if (Math.abs(x - ex) < 34 && y > ey - 18 && y < ey + 10) return false;
  }
  return true;
}
function apOf(e) {
  if (e.ap) return { x: px(e.ap[0]), y: py(e.ap[1]) };
  if (e.kind === 'door') return { x: px(e.x), y: py(e.y) };
  return { x: px(e.x), y: py(e.y) + 34 };
}
function distTo(e) {
  if (e.area) {
    const [x1, y1, x2, y2] = e.area.map((v, i) => i % 2 ? py(v) : px(v));
    const dx = Math.max(x1 - P.x, 0, P.x - x2), dy = Math.max(y1 - P.y, 0, P.y - y2);
    return Math.hypot(dx, dy) - 50;
  }
  return Math.hypot(P.x - px(e.x), (P.y - py(e.y)) * 1.3) - (e.kind === 'door' ? 30 : 110);
}
function findNear() {
  let best = null, bd = 1e9;
  for (const e of CUR.ents) {
    if (!e.act || !e.vis) continue;
    const d = distTo(e);
    if (d < 20 && d < bd) { bd = d; best = e; }
  }
  return best;
}

/* 눌러서 이동: 격자 길찾기 */
const G = 16;
function clearLine(a, b) {
  const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d / 8);
  for (let i = 1; i <= n; i++) { const t = i / n; if (!free(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false; }
  return true;
}
function findPath(tx, ty) {
  const cw = Math.ceil(MW / G), ch = Math.ceil(MH / G);
  const sx = Math.floor(P.x / G), sy = Math.floor(P.y / G);
  const prev = new Int32Array(cw * ch).fill(-2), q = [sy * cw + sx];
  prev[q[0]] = -1;
  let best = q[0], bd = Math.hypot(sx * G + G / 2 - tx, sy * G + G / 2 - ty);
  for (let qi = 0; qi < q.length; qi++) {
    const c = q[qi], cx = c % cw, cy = (c / cw) | 0;
    const d = Math.hypot(cx * G + G / 2 - tx, cy * G + G / 2 - ty);
    if (d < bd) { bd = d; best = c; }
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + ox, ny = cy + oy;
      if (nx < 0 || ny < 0 || nx >= cw || ny >= ch) continue;
      const k = ny * cw + nx;
      if (prev[k] !== -2 || !free(nx * G + G / 2, ny * G + G / 2)) continue;
      prev[k] = c; q.push(k);
    }
  }
  const pts = [];
  for (let c = best; c !== -1 && prev[c] !== -1; c = prev[c]) pts.unshift({ x: (c % cw) * G + G / 2, y: ((c / cw) | 0) * G + G / 2 });
  if (bd < 24 && free(tx, ty)) pts.push({ x: tx, y: ty });
  const out = []; let from = { x: P.x, y: P.y };
  for (let i = 0; i < pts.length; i++) {
    if (i === pts.length - 1 || !clearLine(from, pts[i + 1])) { out.push(pts[i]); from = pts[i]; }
  }
  return out;
}
function setGoal(x, y, e) {
  const path = findPath(x, y);
  if (!path.length) { if (e && distTo(e) < 60) interact(e); return; }
  S.goal = { path, e }; P.stuck = 0;
}

const keys = {};
const joy = { on: false, x: 0, y: 0, id: null };
function canMove() { return S.screen === 'map' && !S.lock && !S.overlay; }
function step(dt) {
  let vx = 0, vy = 0;
  if (canMove()) {
    if (keys.ArrowLeft || keys.KeyA) vx -= 1;
    if (keys.ArrowRight || keys.KeyD) vx += 1;
    if (keys.ArrowUp || keys.KeyW) vy -= 1;
    if (keys.ArrowDown || keys.KeyS) vy += 1;
    if (joy.on) { vx += joy.x; vy += joy.y; }
    if (vx || vy) S.goal = null;
    else if (S.goal) {
      const g = S.goal;
      if (g.e && distTo(g.e) < 20) { S.goal = null; interact(g.e); }
      else {
        while (g.path.length && Math.hypot(g.path[0].x - P.x, g.path[0].y - P.y) < 9) g.path.shift();
        if (!g.path.length) { S.goal = null; if (g.e && distTo(g.e) < 60) interact(g.e); }
        else { const w = g.path[0], dx = w.x - P.x, dy = w.y - P.y, d = Math.hypot(dx, dy); vx = dx / d; vy = dy / d; }
      }
    }
  }
  const m = Math.hypot(vx, vy);
  if (m > 0.15) {
    const sp = 360 * Math.min(1, m) * (CUR.cs / 165) * dt;
    vx /= m; vy /= m;
    const ox = P.x, oy = P.y;
    if (free(P.x + vx * sp, P.y)) P.x += vx * sp;
    if (free(P.x, P.y + vy * sp)) P.y += vy * sp;
    P.d = Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? 'left' : 'right') : (vy < 0 ? 'up' : 'down');
    const moved = Math.hypot(P.x - ox, P.y - oy);
    P.mv = moved > 0.3;
    if (S.goal) { P.stuck = moved < 0.5 ? P.stuck + dt : 0; if (P.stuck > 0.35) { const e = S.goal.e; S.goal = null; P.stuck = 0; if (e && distTo(e) < 60) interact(e); } }
    if (P.mv) { P.ft += dt; if (P.ft > 0.16) { P.ft = 0; P.fr ^= 1; } }
    checkExit();
  } else { P.mv = false; }
}
function checkExit() {
  if (!CUR.exits || S.lock) return;
  for (const x of CUR.exits) if (inR(P.x, P.y, x.area)) { run(() => go(x.to, x.at())); return; }
}
function draw() {
  const me = $('#me'); if (!me) return;
  const row = { down: 0, up: 1, left: 2, right: 3 }[P.d];
  const src = P.mv ? `pwalk_c${P.fr}r${row}` : 'player_' + SP[P.d];
  const im = me.firstChild; if (im.dataset.s !== src) { im.src = A(src); im.dataset.s = src; }
  me.style.left = P.x + 'px'; me.style.top = P.y + 'px'; me.style.zIndex = Math.round(P.y) + 1;
  cam.x = Math.max(0, Math.min(MW - VW, P.x - VW / 2));
  cam.y = Math.max(0, Math.min(MH - VH, P.y - VH * 0.58));
  world.style.transform = `translate(${-cam.x}px,${-cam.y}px)`;
  const n = canMove() ? findNear() : null;
  if (n !== NEAR) {
    if (NEAR && NEAR.els) { NEAR.els.ent && NEAR.els.ent.classList.remove('near'); NEAR.els.lbl && NEAR.els.lbl.classList.remove('near'); }
    NEAR = n;
    if (n) { n.els.ent && n.els.ent.classList.add('near'); n.els.lbl && n.els.lbl.classList.add('near'); }
  }
  $('#actT').textContent = n ? n.verb : '조사';
  $('#act').classList.toggle('idle', !n);
}
let last = 0;
function loop(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
  if (S.screen === 'map' && CUR) { step(dt); draw(); }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

/* ---------- 상호작용 ---------- */
async function run(fn) {
  if (S.lock) return;
  S.lock = true; S.goal = null; keysClear();
  try { await fn(); } catch (err) { console.error(err); }
  finally { hideDlg(); S.lock = false; refresh(); }
}
function interact(e) {
  if (!e || !e.act) return;
  run(async () => {
    const ex = px(e.x), ey = py(e.y);
    if (e.kind === 'npc') {
      const dx = ex - P.x, dy = ey - P.y;
      P.d = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
      if (e.turn) { e.d = Math.abs(dx) > Math.abs(dy) * 0.8 ? (dx < 0 ? 'right' : 'left') : 'down'; refresh(); }
    }
    P.mv = false; draw();
    await e.act();
  });
}
function keysClear() { for (const k in keys) keys[k] = false; joy.on = false; joy.x = joy.y = 0; const i = $('#joy i'); if (i) i.style.transform = ''; }

/* ---------- 지도 이동 ---------- */
async function fade(on) { $('#fade').classList.toggle('on', on); await wait(360); }
async function go(id, at) {
  await fade(true);
  S.screen = 'map'; showScr(null);
  build(id);
  const sp = at || CUR.spawn;
  P.x = px(sp.x); P.y = py(sp.y); P.d = sp.d || 'down'; P.mv = false; S.goal = null;
  if (!free(P.x, P.y)) console.warn('spawn not free', id, sp);
  draw();
  await fade(false);
  if (CUR.onEnter) await CUR.onEnter();
}

/* ---------- 단계 해결 ---------- */
async function clearStage(n) {
  const C = CLEAR[n];
  if (!S.clues.includes(n)) S.clues.push(n);
  if (n === 6) C.d = S.late ? '30,300 USDT 중 21,500 USDT 동결, 계정 실명 정보 확보' : '30,300 USDT 전액 동결, 계정 실명 정보 확보';
  S.stage = n + 1; updateHud(); beep('win');
  await new Promise(res => {
    const b = panel({ title: '단서 획득', icon: 'ui_c1r0', wk: `강좌 ${C.week}주차`, close: false, w: 980 });
    b.innerHTML = `<div class="clear"><img src="${A(C.icon)}" alt=""><div><span class="tag">단서 ${S.clues.length}/6 · 수사 보드에 추가</span><h3>${C.t}</h3><p>${C.d}</p>
      <div class="course"><small>이 기법은 강좌 ${C.week}주차 · ${C.topic}</small><p>${C.learn}</p></div>
      <div class="row mt"><button class="btn" id="cGo">${n < 6 ? '본부로 돌아가기' : '사건 마무리'}</button></div></div></div>`;
    const g = $('#cGo'); g.focus(); g.onclick = () => { closePanel(); res(); };
  });
  if (n < 6) {
    await go('hub', hubAt(n));
    await say('mentor', n === 1 ? '좋아, 장부는 진짜다. 다음은 2번 증거 보관실. 하은의 휴대폰부터 받아.' : `잘했어. 다음은 ${n + 1}번 ${ROOMS[n + 1]}이다.`, { f: 2 });
  } else await ending();
}

/* ---------- 퍼즐 1: 조작된 장부 (1주차) ---------- */
const HC = { '0A2F': '#e3e6ec', '7F3A': '#d6e6fb', 'B42C': '#d4f0e3', 'E019': '#fbdcc6', '91C7': '#f7edc2', '2D6B': '#ead9f2' };
function p1() {
  return puzzle({ title: '장부 사본 · 블록 #101~#104', icon: 'obj_block_normal', wk: '강좌 1주차' }, (b, done) => {
    const B = [
      { n: 101, tx: '민준 → 서연 0.20 BTC', prev: '0A2F', me: '7F3A' },
      { n: 102, tx: '서연 → 민준 0.80 BTC', prev: '7F3A', me: 'E019' },
      { n: 103, tx: '민준 → 지호 0.05 BTC', prev: 'B42C', me: '91C7' },
      { n: 104, tx: '지호 → 서연 0.01 BTC', prev: '91C7', me: '2D6B' }];
    const chip = h => `<span class="hash" style="background:${HC[h]}">${h}</span>`;
    b.innerHTML = `<div class="goal"><span class="k">임무</span><span>블록마다 앞 블록의 해시가 적혀 있다. 해시가 어긋난 곳을 보고 고쳐진 블록 선택</span></div>
      <div class="chain">${B.map((x, i) => `${i ? `<div class="link" data-l="${i}"><img src="${A('obj_chain_links')}" alt=""><span>연결</span></div>` : ''}
        <button class="block" data-b="${x.n}"><div class="hd"><img src="${A('obj_block_normal')}" alt=""><b>블록 #${x.n}</b></div><div class="tx">${x.tx}</div>
        <div class="hr"><span>앞 블록 해시</span>${chip(x.prev)}</div><div class="hr"><span>이 블록 해시</span>${chip(x.me)}</div></button>`).join('')}</div>`;
    let ok = false;
    $$('.block', b).forEach(el => el.onclick = async () => {
      if (ok) return;
      const n = +el.dataset.b;
      if (n === 102) {
        ok = true; good(el); el.classList.add('hit'); el.querySelector('img').src = A('obj_block_tampered');
        $$('.link', b).forEach(l => { const bad = l.dataset.l === '2'; l.classList.add(bad ? 'bad' : 'ok'); l.querySelector('span').textContent = bad ? '끊김' : '연결 확인'; if (bad) l.querySelector('img').src = A('obj_chain_links_c1r0'); });
        $('.tx', el).innerHTML = '<s>서연 → 민준 0.80 BTC</s><br>원본: 서연 → 하은 0.80 BTC';
        hint('찾았다. 연결이 끊긴 곳은 #102와 #103 사이.', true);
        await wait(600);
        await talk([['mentor', '찾았다. #102의 거래 내용을 바꾸자 해시가 B42C에서 E019로 바뀌었어. 그런데 #103은 여전히 B42C를 가리키고 있지.'],
          ['mentor', '블록마다 앞 블록의 해시가 들어 있어서, 한 곳만 고쳐도 바로 뒤 연결이 끊어져. 같은 장부를 수많은 노드가 나눠 갖고 있으니 몰래 고칠 수도 없고.'],
          ['mentor', '블록이 6개 더 쌓이면(6컨펌) 사실상 바꿀 수 없는 기록이 된다. 원본에는 하은이 받은 0.8 BTC가 그대로 있어.', { f: 2 }]]);
        done();
      } else if (n === 103) miss('#103은 앞 블록 해시를 원래 값 그대로 갖고 있어. 해시가 바뀐 건 그 앞 블록이야.', el);
      else miss('위아래 블록의 해시 색을 비교해 봐. 앞 블록 해시와 실제 해시가 다른 곳이 있어.', el);
    });
  });
}

/* ---------- 퍼즐 2: 새어 나간 12단어 (2주차) ---------- */
function p2() {
  return puzzle({ title: '하은의 휴대폰 · 문자함', icon: 'obj_phone', wk: '강좌 2주차' }, (b, done) => {
    const M = [
      { k: 'mom', ic: '엄', c: '#e58a6b', who: '엄마', at: '오후 6:12', txt: '오늘 저녁 먹고 들어와?' },
      { k: 'box', ic: '택', c: '#8a93a3', who: '택배 알림', at: '오후 7:03', txt: '주문하신 상품이 문 앞에 배송 완료되었습니다.' },
      { k: 'cls', ic: '과', c: '#5a8fd6', who: '학과 공지방', at: '오후 8:40', txt: '기말 과제는 금요일 자정까지 제출' },
      { k: 'bank', ic: '은', c: '#3c9a78', who: 'OO은행', at: '오후 9:15', txt: '[인증번호 482913] 타인에게 절대 알려 주지 마세요.' },
      { k: 'phish', ic: '!', c: '#26324d', who: '[국외발신] 지갑보안센터', at: '오후 11:58', txt: '비정상 접속 감지. 지갑 보호를 위해 복구 문구 12단어를 입력하세요 ▶ walIet-safe.top' }];
    const H = { mom: '일상 문자야. 지갑과 관련된 문자를 찾아.', box: '일상 문자야. 지갑과 관련된 문자를 찾아.', cls: '일상 문자야. 지갑과 관련된 문자를 찾아.', bank: '인증번호를 남에게 알려 주지 말라는 정상 안내야. 무언가를 입력하라고 요구하는 문자를 찾아.' };
    b.innerHTML = `<div class="s2"><div class="phone"><div class="pscr"><div class="bar"><span>1:43</span><span>5G 72%</span></div><div class="ah">메시지</div>
      ${M.map(m => `<button class="msg" data-m="${m.k}"><span class="ic" style="background:${m.c}">${m.ic}</span><span class="bd"><span class="tp"><b>${m.who}</b><span>${m.at}</span></span><span class="t">${m.txt}</span></span></button>`).join('')}
      </div></div><div class="side"><div class="goal"><span class="k">임무</span><span>지갑을 열어 준 문자 하나 선택</span></div><div id="q2"></div></div></div>`;
    let found = false;
    $$('.msg', b).forEach(el => el.onclick = async () => {
      if (found) return;
      if (el.dataset.m === 'phish') {
        found = true; good(el); el.classList.add('hit');
        await talk([['mentor', '이거다. 주소를 잘 봐. wallet이 아니라 walIet, 소문자 l 대신 대문자 I를 썼어.'],
          ['haeun', '진짜 보안센터인 줄 알고... 12단어를 다 입력했어요.', { f: 1 }],
          ['mentor', '마지막으로 하나 확인하자. 12단어가 범인 손에 들어가면 어떻게 되지?']]);
        quiz();
      } else miss(H[el.dataset.m], el);
    });
    function quiz() {
      const O = [
        { k: 'a', t: '지갑의 모든 개인키와 주소를 그대로 되살릴 수 있다', ok: true },
        { k: 'b', t: '지갑 이름만 알려진 것이라 큰 문제는 없다', h: '시드 구문은 이름이 아니라 개인키가 만들어지는 출발점이야.' },
        { k: 'c', t: '고객센터에 신고하면 비밀번호처럼 바로 바꿔 준다', h: '하은 지갑은 개인 지갑(비수탁형)이야. 대신 복구해 주는 곳이 없어.' }];
      const q = $('#q2', b);
      q.innerHTML = `<p class="q">12단어(시드 구문)가 범인 손에 들어가면?</p><div class="opts">${shuffle(O).map(o => `<button class="opt" data-o="${o.k}">${o.t}</button>`).join('')}</div>`;
      let ok = false;
      $$('.opt', q).forEach(el => el.onclick = async () => {
        if (ok) return;
        const o = O.find(x => x.k === el.dataset.o);
        if (o.ok) {
          ok = true; good(el); el.classList.add('right'); hint('정답. 시드 구문 하나로 지갑 전체가 복원된다.', true);
          await talk([['mentor', '맞아. 시드 구문 하나에서 개인키와 주소가 줄줄이 만들어져(HD 지갑). 시드를 아는 사람은 누구나 지갑의 주인이 된다는 뜻이야.'],
            ['mentor', '거래소에 맡기는 지갑(수탁형)은 비밀번호를 잃어도 고객지원으로 찾을 수 있지만, 개인 지갑은 모든 책임이 본인에게 있어.']]);
          done();
        } else miss(o.h, el);
      });
    }
  });
}

/* ---------- 퍼즐 3: 탈취 거래 해부 (4주차) ---------- */
function p3() {
  return puzzle({ title: '탈취 거래가 장부에 오르기까지', icon: 'clue_c2r0', wk: '강좌 4주차' }, (b, done) => {
    const ST = [
      { t: '개인키로 서명', d: '훔친 시드로 되살린 키로 거래에 서명', h: '거래는 개인키 서명에서 시작해. 범인은 훔친 시드로 개인키를 되살렸지.' },
      { t: '네트워크에 전파', d: '서명한 거래를 주변 노드에 보냄', h: '서명한 거래는 먼저 네트워크로 퍼져 나가.' },
      { t: '노드가 검증', d: '서명이 맞는지, 쓰지 않은 돈(UTXO)인지 확인', h: '퍼진 거래를 노드마다 검증해. 서명과 UTXO를 확인하지.' },
      { t: '메모리풀에서 대기', d: '검증을 통과한 거래의 대기실', h: '검증을 통과한 거래는 블록에 담기기 전 대기실에서 기다려.' },
      { t: '채굴자가 블록에 담기', d: '후보 블록을 만들고 작업증명 풀기', h: '채굴자가 대기 중인 거래를 골라 후보 블록에 담아.' },
      { t: '블록 전파·확정', d: '노드들이 블록을 검증해 원장에 반영', h: '마지막은 블록이 퍼지고 노드들이 원장에 반영하는 단계야.' }];
    let k = 0;
    b.innerHTML = `<div class="goal"><span class="k">임무</span><span>아래 카드를 일어난 순서대로 선택</span></div>
      <div class="slots">${ST.map((s, i) => `<div class="slot" data-s="${i}"><span class="n">${i + 1}</span><span>?</span></div>`).join('')}</div>
      <div class="pool">${shuffle(ST.map((s, i) => ({ ...s, i }))).map(s => `<button class="stp" data-i="${s.i}"><b>${s.t}</b><span>${s.d}</span></button>`).join('')}</div>`;
    $$('.stp', b).forEach(el => el.onclick = async () => {
      const i = +el.dataset.i;
      if (k >= ST.length) return;
      if (i === k) {
        good(el); el.classList.add('used');
        const sl = $(`.slot[data-s="${k}"]`, b); sl.classList.add('fill'); sl.lastElementChild.textContent = ST[k].t; bump(sl, 'pop');
        k++;
        if (k === ST.length) {
          hint('순서 완성. 서명 → 전파 → 검증 → 메모리풀 → 블록 → 확정', true);
          await wait(500);
          await talk([['mentor', '정확해. 서명 → 전파 → 검증 → 메모리풀 → 블록 → 확정. 이 흐름 덕분에 중앙 관리자 없이도 모두 같은 장부를 갖게 돼.'],
            ['mentor', '이제 블록탐색기로 그 거래를 열어 보자.']]);
          fee();
        }
      } else miss(ST[k].h, el);
    });
    function fee() {
      $('#pTitle').textContent = '탈취 거래 열람'; $('#pHint').className = 'hintbar';
      b.innerHTML = `<div class="x2"><div class="xp"><div class="xh"><span>블록탐색기</span><span class="srch">fake-tx 51b0a9…e2</span></div><div class="xb">
        <div class="kv"><span>시각</span><b class="num">12. 9. 01:58</b></div><div class="kv"><span>상태</span><b>확정 (6컨펌 이상)</b></div>
        <div class="io"><span class="lb">입력 (보낸 쪽)</span><div class="addr in"><span class="a">fake-1Hae</span><span class="v num">0.8000 BTC</span></div>
        <div class="arw">▼</div><span class="lb">출력 (받은 쪽)</span><div class="addr in"><span class="a">fake-1G7k</span><span class="v num">0.7990 BTC</span></div></div></div></div>
        <div><p class="q">이 거래의 수수료는?</p><p style="color:var(--sub);font-size:18px;margin-bottom:12px">입력 합에서 출력 합을 뺀 값</p>
        <div class="opts">${shuffle(['0.0010', '0.0000', '0.7990']).map(v => `<button class="opt num" data-v="${v}">${v} BTC</button>`).join('')}</div></div></div>`;
      let ok = false;
      $$('.opt', b).forEach(el => el.onclick = async () => {
        if (ok) return;
        if (el.dataset.v === '0.0010') {
          ok = true; good(el); el.classList.add('right'); hint('정답. 0.8000 - 0.7990 = 0.0010 BTC', true);
          await talk([['mentor', '0.8000 - 0.7990 = 0.0010 BTC. 이게 채굴자에게 가는 수수료야. 수수료가 높은 거래일수록 채굴자가 먼저 블록에 담아.'],
            ['mentor', '입력은 하은이 받아 두었던 돈(UTXO)이고, 출력은 범인 주소에 새 UTXO로 생겼다. 범인 첫 주소는 fake-1G7k.', { f: 1 }]]);
          done();
        } else if (el.dataset.v === '0.0000') miss('수수료가 없으면 출력이 입력과 같아야 해. 두 숫자를 다시 빼 봐.', el);
        else miss('0.7990은 범인이 받은 금액이야. 입력에서 출력을 빼면 돼.', el);
      });
    }
  });
}

/* ---------- 퍼즐 4: 블록탐색기 추적 (5주차) ---------- */
async function p4() {
  if (S.hops < 3) {
    const h = S.hops;
    const ok = await puzzle({ title: `거스름돈 추적 ${h + 1} / 3`, icon: 'obj_signpost', wk: '강좌 5주차' }, (b, done) => {
      const H = HOPS[h];
      const trail = ['fake-1G7k', ...HOPS.slice(0, h).map(x => x.outs.find(o => o.change).a)];
      b.innerHTML = `<div class="trail">${trail.map((t, i) => `${i ? '<i>→</i>' : ''}<span class="t ${i === trail.length - 1 ? 'me' : ''}">${t}</span>`).join('')}<i>→ ?</i></div>
        <div class="goal"><span class="k">임무</span><span>출력 주소를 눌러 정보를 보고, 범인의 거스름돈 주소 추적</span></div>
        <div class="x2"><div class="xp"><div class="xh"><span>블록탐색기</span><span class="srch">${H.tx}</span></div><div class="xb">
          <div class="kv"><span>시각</span><b class="num">12. 9. ${H.at}</b></div><div class="kv"><span>수수료</span><b class="num">0.0010 BTC</b></div>
          <div class="io"><span class="lb">입력</span><div class="addr in"><span class="a">${H.from}</span><span class="v num">${H.amt} BTC</span></div>
          <div class="arw">▼</div><span class="lb">출력 2개</span>
          ${H.outs.map((o, i) => `<button class="addr" data-o="${i}"><span class="a">${o.a}</span><span class="v num">${o.v} BTC</span><span class="go">정보</span></button>`).join('')}</div></div></div>
          <div id="inf"><div class="info" style="color:var(--sub);font-size:18px;padding:22px">출력 주소 선택 시 주소 정보 표시</div></div></div>`;
      let cur = null;
      $$('.addr[data-o]', b).forEach(el => el.onclick = () => {
        const o = H.outs[+el.dataset.o]; cur = { o, el };
        $$('.addr[data-o]', b).forEach(x => x.classList.toggle('ok', x === el));
        $('#inf', b).innerHTML = `<p class="q mono">${o.a}</p><div class="info">
          <div class="r"><span>처음 쓰인 때</span><b>${o.change ? '바로 이 거래 (새 주소)' : o.first}</b></div>
          <div class="r"><span>거래 기록</span><b class="num">${o.change ? '1건' : o.cnt}</b></div>
          <div class="r"><span>받은 금액</span><b class="num">${o.v} BTC</b></div></div>
          <div class="row mt"><button class="btn" id="trk">이 주소 추적</button></div>`;
        $('#trk', b).onclick = () => {
          if (cur.o.change) { good(cur.el); done(); }
          else miss(`그 주소는 ${cur.o.first}부터 ${cur.o.cnt}이나 쓰인 곳이야. 받는 쪽일 가능성이 커. 지갑은 거스름돈을 매번 새 주소로 보내.`, cur.el);
        };
      });
    });
    if (!ok) return;
    const a = HOPS[h].outs.find(o => o.change).a;
    S.hops++; refresh(); beep('item');
    toast(`거스름돈 확인 · ${a}로 이동`, 'obj_coin_steps_c2r1');
    if (S.hops < 3) { await say('me', `발자국이 새집 쪽으로 이어진다. 다음 거래도 표지판에서 확인.`, { f: 2 }); return; }
    await wait(400);
  }
  await talk([['radio', '세 번 모두 거스름돈을 잡았다. 마지막 거스름돈 fake-1Tr6에 0.346 BTC가 남았어.', { f: 2 }],
    ['radio', '이제 범인 지갑이 관리하는 주소를 한데 묶자. 이걸 지갑 클러스터링이라고 해.']]);
  const ok2 = await puzzle({ title: '범인 주소 묶기', icon: 'clue_c0r1', wk: '강좌 5주차' }, (b, done) => {
    const AD = ['fake-1G7k', 'fake-1Qn4', 'fake-1Pc2', 'fake-1Tr6'];
    const all = shuffle([...AD, 'fake-3Shp', 'fake-1Mz8', 'fake-1Wd3']);
    b.innerHTML = `<div class="goal"><span class="k">임무</span><span>범인 지갑이 관리하는 주소를 모두 고른 뒤 묶기</span></div>
      <div class="trail"><span class="t">fake-1G7k</span><i>→</i><span class="t">fake-1Qn4</span><i>→</i><span class="t">fake-1Pc2</span><i>→</i><span class="t me">fake-1Tr6</span></div>
      <div class="picks">${all.map(a => `<button class="pick" data-a="${a}">${a}</button>`).join('')}</div>
      <div class="row mt"><button class="btn" id="bind" disabled>묶기 (0개 선택)</button></div>`;
    const sel = new Set();
    $$('.pick', b).forEach(el => el.onclick = () => {
      const a = el.dataset.a; sel.has(a) ? sel.delete(a) : sel.add(a); el.classList.toggle('on'); beep('tap');
      const bb = $('#bind', b); bb.disabled = !sel.size; bb.textContent = `묶기 (${sel.size}개 선택)`;
    });
    let ok = false;
    $('#bind', b).onclick = async e => {
      if (ok) return;
      const right = sel.size === AD.length && AD.every(a => sel.has(a));
      if (!right) {
        const wrong = [...sel].filter(a => !AD.includes(a));
        return miss(wrong.length ? `${wrong[0]}는 범인이 돈을 보낸 받는 쪽 주소야. 출발 주소와 거스름돈 주소만 묶어.` : '하나가 빠졌어. 출발 주소 1개와 거스름돈 주소 3개.', e.currentTarget);
      }
      ok = true; good(e.currentTarget); hint('네 주소를 한 지갑으로 묶었다.', true);
      await talk([['radio', '완벽해. 주소는 거래할수록 늘어나지만, 이렇게 묶으면 한 주인의 지갑으로 보여.', { f: 2 }],
        ['radio', '만약 거스름돈을 받는 사람으로 착각했다면 엉뚱한 사람을 쫓았을 거야. 체인지 구분이 추적의 출발점이지.'],
        ['radio', '다만 블록탐색기에는 주소만 있고 주인 이름은 없어. 이름은 마지막에 확인한다.']]);
      done();
    };
  });
  if (ok2) { S.f.s4 = 1; await clearStage(4); }
}

/* ---------- 퍼즐 5: 쪼개진 돈 다시 모으기 (3·6주차) ---------- */
function p5() {
  return puzzle({ title: '체인 갈아타기 추적', icon: 'clue_c1r1', wk: '강좌 3·6주차' }, (b, done) => {
    const L = [{ id: 'a', t: '03:22', v: 12000 }, { id: 'b', t: '03:25', v: 9500 }, { id: 'c', t: '03:31', v: 8800 }];
    const R = shuffle([{ id: 'r1', t: '03:25', v: 12000, m: 'a' }, { id: 'r2', t: '03:26', v: 9000 }, { id: 'r3', t: '03:28', v: 9500, m: 'b' }, { id: 'r4', t: '03:34', v: 8800, m: 'c' }, { id: 'r5', t: '05:40', v: 12000 }]).sort((x, y) => x.t.localeCompare(y.t));
    const card = (x, side) => `<button class="tc" data-${side}="${x.id}"><span class="tm num">12. 9. ${x.t}</span><span class="am num">${x.v.toLocaleString()} <small style="font-size:15px;color:var(--sub)">USDT</small></span><span class="bd" hidden></span></button>`;
    b.innerHTML = `<div class="goal"><span class="k">임무</span><span>왼쪽 출금 하나를 고르고, 짝이 되는 오른쪽 입금 선택. 세 쌍 완성</span></div>
      <div class="cols"><div class="col"><h4>TRON 출금</h4>${L.map(x => card(x, 'l')).join('')}</div><div class="col"><h4>이더리움 입금</h4>${R.map(x => card(x, 'r')).join('')}</div></div>`;
    let cur = null, n = 0;
    $$('[data-l]', b).forEach(el => el.onclick = () => {
      if (el.dataset.done) return;
      $$('[data-l]', b).forEach(x => x.classList.remove('sel')); el.classList.add('sel'); cur = el.dataset.l; beep('tap');
    });
    $$('[data-r]', b).forEach(el => el.onclick = async () => {
      if (el.dataset.done) return;
      if (!cur) { hint('왼쪽 출금부터 하나 선택'); return; }
      const r = R.find(x => x.id === el.dataset.r), l = L.find(x => x.id === cur);
      if (r.m === cur) {
        n++; const le = $(`[data-l="${cur}"]`, b);
        [le, el].forEach(x => { x.classList.remove('sel'); x.classList.add('m' + n); x.dataset.done = 1; const bd = x.querySelector('.bd'); bd.hidden = false; bd.textContent = '짝 ' + n; });
        good(el); cur = null;
        if (n === 3) {
          hint('세 쌍 완성. 모두 출금 3분 뒤 같은 금액 입금.', true);
          await wait(500);
          await talk([['mentor', '세 쌍 모두 출금 3분 뒤에 같은 금액이 들어왔어. 체인을 갈아타도 시간 차와 금액이 지문처럼 남지.', { f: 2 }],
            ['mentor', '실제로 서울경찰청이 국제 해킹조직을 추적할 때 쓴 방법이 이 시간·금액 상관분석이야.'],
            ['mentor', '세 덩어리가 이더리움 주소 하나로 다시 모였다. 그런데... 이 주소가 지금 거래소 쪽으로 움직이고 있어!', { f: 1 }]]);
          done();
        }
      } else if (r.v === l.v) miss('금액은 같지만 시간이 너무 멀어. 출금 몇 분 뒤에 들어온 입금을 찾아.', el);
      else miss('금액이 달라. 출금과 똑같은 금액이 들어온 곳을 찾아.', el);
    });
  });
}

/* ---------- 퍼즐 6: 거래소 입금 직전 (6주차) ---------- */
let tick;
function p6() {
  return puzzle({ title: '동결 요청서', icon: 'obj_freeze_doc', wk: '강좌 6주차', close: false }, (b, done) => {
    const LIMIT = 45; let left = LIMIT;
    const need = ['탈취 거래', '추적 경로와 주소 묶음', '체인 이동 짝'];
    const H = { '원본 장부 확인': '장부가 진짜라는 건 이미 확인했어. 지금은 돈이 지나간 길이 필요해.', '침입 경로': '침입 방법은 범인을 기소할 때 쓰자. 지금은 돈이 지나간 길이 필요해.', '범인 닉네임': '닉네임은 증거가 안 돼. 장부에 남은 거래가 필요해.' };
    const cards = shuffle([...[1, 2, 3, 4, 5].map(i => ({ t: CLEAR[i].t, d: CLEAR[i].d, ic: CLEAR[i].icon })),
      { t: '범인 닉네임', d: S.f.hackerGone ? '거리에서 들은 이름 Gh0st' : '메신저 닉네임 Gh0st가 수상함', ic: 'face_hacker_c0r0' }]);
    const got = [];
    b.innerHTML = `<div class="tmr" id="tm"><span class="clk" id="clk">${fmt(left)}</span><div class="bar"><i id="tb" style="width:100%"></i></div><span style="color:var(--sub);font-size:17px">입금 확정까지</span></div>
      <div class="x2"><div class="form"><div class="fh"><span>동결 요청서</span><span>수신: OO거래소</span></div>
        <p>대상: 입금 주소 fake-0xE4c9 · 30,300 USDT · 계정 실명 확인 요청</p>
        ${need.map((_, i) => `<div class="fslot" data-f="${i}">증거 ${i + 1}</div>`).join('')}
        <div class="row mt"><button class="btn" id="send" disabled>동결 요청 보내기</button></div></div>
      <div><div class="goal"><span class="k">임무</span><span>돈이 지나간 길을 증명하는 단서 3개 선택</span></div>
        <div class="ev" style="grid-template-columns:1fr 1fr">${cards.map((c, i) => `<button class="evc" data-c="${i}"><img src="${A(c.ic)}" alt=""><span><b>${c.t}</b><span>${c.d}</span></span></button>`).join('')}</div></div></div>`;
    tick = setInterval(() => {
      left--; $('#clk', b).textContent = fmt(Math.max(left, 0)); $('#tb', b).style.width = Math.max(left, 0) / LIMIT * 100 + '%';
      if (left <= 10) $('#tm', b).classList.add('warn');
      if (left === 0) { clearInterval(tick); S.late = true; hint('입금이 확정됐다. 일부가 빠져나가기 전에 서둘러!'); }
    }, 1000);
    $$('.evc', b).forEach(el => el.onclick = () => {
      const c = cards[+el.dataset.c];
      if (need.includes(c.t)) {
        const s = $(`.fslot[data-f="${got.length}"]`, b); got.push(c.t);
        s.classList.add('fill'); s.textContent = '✓ ' + c.t; el.classList.add('used'); good(s);
        if (got.length === 3) { $('#send', b).disabled = false; $('#send', b).focus(); }
      } else miss(H[c.t], el);
    });
    $('#send', b).onclick = () => { clearInterval(tick); S.tEnd = Date.now(); beep('win'); done(); };
  });
}

/* ---------- 수사 보드·설정 ---------- */
function openBoard() {
  if (S.screen !== 'map' || S.lock || S.overlay) return;
  S.overlay = true; keysClear();
  const b = panel({ title: `수사 보드 · 단서 ${S.clues.length}/6`, icon: 'ui_c1r0', w: 1180 });
  b.innerHTML = `<div class="bwrap"><div class="board"><div class="grid">${[1, 2, 3, 4, 5, 6].map(i => {
    const on = S.clues.includes(i), C = CLEAR[i];
    return `<div class="bc ${on ? '' : 'off'}"><img src="${A(C.icon)}" alt="">${on ? C.t : `${i} ${C.room}`}</div>`; }).join('')}</div></div>
    <div class="bside"><div class="bdetail">${S.clues.length ? S.clues.map(i => `<p><b>${CLEAR[i].t}</b> · ${CLEAR[i].d}</p>`).join('') : '아직 모은 단서가 없다.'}</div>
    ${S.items.length ? `<div class="items"><b style="font-size:17px">소지품</b>${S.items.map(k => `<span class="it"><img src="${A(ITEMS[k].img)}" alt="">${ITEMS[k].n}</span>`).join('')}</div>` : ''}</div></div>`;
  $('#pX').onclick = closeOverlay; $('#pX').focus();
}
function openPause() {
  if (S.screen !== 'map' || S.lock || S.overlay) return;
  S.overlay = true; keysClear();
  const b = panel({ title: '일시 정지', icon: 'ui_c1r1', w: 560 });
  b.innerHTML = `<div class="row" style="flex-direction:column;align-items:stretch"><button class="btn" id="zGo">계속하기</button><button class="btn ghost" id="zSnd">${S.muted ? '소리 켜기' : '소리 끄기'}</button><button class="btn gray" id="zRe">처음부터</button></div>`;
  $('#zGo').onclick = closeOverlay; $('#zGo').focus();
  $('#zSnd').onclick = () => { toggleSnd(); $('#zSnd').textContent = S.muted ? '소리 켜기' : '소리 끄기'; };
  $('#zRe').onclick = () => location.reload();
  $('#pX').onclick = closeOverlay;
}
function closeOverlay() { closePanel(); S.overlay = false; }
function toggleSnd() { S.muted = !S.muted; updateHud(); if (!S.muted) beep('tap'); }
$('#bBoard').onclick = openBoard;
$('#bSet').onclick = openPause;
$('#bSnd').onclick = toggleSnd;

/* ---------- 표지·장면·엔딩 ---------- */
function showScr(id) { $$('.scr').forEach(s => s.classList.toggle('show', s.id === id)); }
let CUTN = null;
async function cut(img, lines) {
  S.screen = 'cut'; $('#cutImg').src = A(img);
  await fade(true); showScr('cut'); await fade(false);
  for (const [k, t] of lines) {
    $('#cutK').textContent = k; $('#cutT').textContent = t;
    await new Promise(r => { CUTN = r; });
  }
}
$('#cut').addEventListener('click', () => { if (CUTN) { const r = CUTN; CUTN = null; beep('tap'); r(); } });

async function ending() {
  await cut('cut_ending', [['거래소 회신', S.late ? '30,300 USDT 중 21,500 USDT 동결 · 계정 실명 정보 확보' : '30,300 USDT 전액 동결 · 계정 실명 정보 확보'],
    ['한서진 선배', '블록체인은 범인에게도 투명했던 거야. 첫 사건 해결, 수고했다.'],
    ['하은', '정말 감사합니다. 다시는 12단어를 아무 데나 입력하지 않을게요.']]);
  S.screen = 'end';
  const sec = Math.round(((S.tEnd || Date.now()) - S.t0) / 1000);
  const score = 100 - S.miss * 5 - (S.late ? 25 : 0);
  const g = score >= 90 ? 'S' : score >= 70 ? 'A' : 'B';
  const frozen = S.late ? '21,500' : '30,300';
  const W = [[1, 1], [2, 2], [3, 4], [4, 5], [5, '3·6'], [6, 6]];
  const TT = { 1: '조작된 장부', 2: '새어 나간 12단어', 3: '탈취 거래 해부', 4: '블록탐색기 추적', 5: '쪼개진 돈 다시 모으기', 6: '거래소 입금 직전' };
  const LL = { 1: '블록이 해시로 이어지는 원리와 위조가 어려운 이유', 2: '키·시드·주소의 구조와 지갑 보안', 3: '거래의 생성·검증·전파와 수수료', 4: 'UTXO, 체인지 주소, 지갑 클러스터링', 5: '스테이블코인과 체인 갈아타기 추적', 6: '온체인 분석과 거래소 정보로 이어지는 압류' };
  const e = $('#end');
  e.style.background = `#10131c url(${A('cut_ending')}) center/cover`;
  e.innerHTML = `<div class="wrap">
    <div class="top"><div class="grade">${g}</div><div><span class="stamp">사건 종결</span><p class="sub" style="margin-top:10px">수사 등급 ${g} · 사라진 0.8 BTC 추적 완료</p>
      <div class="stats"><div><small>걸린 시간</small><b class="num">${fmt(sec)}</b></div><div><small>실수</small><b>${S.miss}회</b></div><div><small>동결 금액</small><b class="num">${frozen} USDT</b></div></div></div></div>
    <h3>오늘 쓴 수사 기법</h3><p class="sub">모두 강좌 「${COURSE_NAME}」에서 실제 화면과 사례로 배우는 내용</p>
    <div class="wks">${W.map(([n, w]) => `<div class="wkc"><img src="${A(CLEAR[n].icon)}" alt=""><div><small>이 기법은 강좌 ${w}주차</small><b>${TT[n]}</b><p>${LL[n]}</p></div></div>`).join('')}</div>
    <h3>실제 사건 파일</h3><p class="sub">전체 사례와 추적 화면은 강좌 6주차</p>
    <div class="cases"><div class="case"><img src="${A('case_email')}" alt=""><div><b>이메일 사기 자금 531만 달러 회수</b><p>대표 이메일을 흉내 낸 사기로 640만 달러가 빠져나갔다. 입금 6분 만에 USDT로 바뀌어 10개 넘는 지갑으로 흩어졌지만, 거래소 실명 정보로 이어 미국 최초의 블록체인 기반 민사 몰수 판례가 됐다.</p></div></div>
      <div class="case"><img src="${A('case_hack')}" alt=""><div><b>Bybit 해킹 자금의 실시간 동결</b><p>북한 Lazarus 그룹이 401,000 ETH를 빼내 수천 개 주소로 흩었다. 그리스는 거래소 사용자 지갑에서 같은 흐름을 잡아 유럽 최초의 실시간 온체인 압류를 집행했다.</p></div></div></div>
    <div class="row mt" style="justify-content:center;margin-top:24px"><a class="btn" id="eCourse" href="${COURSE_URL}" target="_blank" rel="noopener">강좌 「${COURSE_NAME}」 보기</a>
      <button class="btn ghost" id="eCopy">결과 복사</button><button class="btn gray" id="eAgain">다시 수사하기</button></div>
    <p class="foot">등장하는 인물·주소·거래는 모두 가상입니다. K-MOOC 「${COURSE_NAME}」 내용 기반</p></div>`;
  await fade(true); showScr('end'); e.scrollTop = 0; await fade(false);
  $('#eCourse').focus({ preventScroll: true });
  $('#eCopy').onclick = () => {
    const t = `블록 탐정: 사라진 0.8 BTC를 쫓아라\n수사 등급 ${g} · ${fmt(sec)} · 실수 ${S.miss}회 · ${frozen} USDT 동결\n${location.href}`;
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('결과 복사 완료'), () => toast('복사하지 못했습니다'));
  };
  $('#eAgain').onclick = () => location.reload();
}

async function start() {
  if (S.screen !== 'title') return;
  S.screen = 'cut'; beep('tap');
  await cut('cut_opening', [['새벽 1시 42분 · 신고 접수', '자고 일어났더니 지갑이 텅 비어 있어요. 0.8 BTC가 전부 사라졌어요.'],
    ['하은 · 피해 신고인', '휴대폰은 계속 제가 갖고 있었는데... 집 앞으로 와 주실 수 있나요?']]);
  await run(() => go('town'));
}
$('#bStart').onclick = start;

/* ---------- 입력 ---------- */
const MOVE = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS'];
window.addEventListener('keydown', e => {
  const c = e.code;
  const isAct = c === 'Space' || c === 'Enter' || c === 'KeyE' || c === 'NumpadEnter';
  if (S.screen === 'title') { if (isAct) { e.preventDefault(); start(); } return; }
  if (S.screen === 'cut') { if (isAct) { e.preventDefault(); if (CUTN) { const r = CUTN; CUTN = null; r(); } } return; }
  if (D) {
    if (D.n && (c === 'ArrowLeft' || c === 'ArrowUp' || c === 'KeyA' || c === 'KeyW')) { D.sel = (D.sel + D.n - 1) % D.n; markSel(); e.preventDefault(); return; }
    if (D.n && (c === 'ArrowRight' || c === 'ArrowDown' || c === 'KeyD' || c === 'KeyS')) { D.sel = (D.sel + 1) % D.n; markSel(); e.preventDefault(); return; }
    if (D.n && /^Digit[1-9]$/.test(c) && +c.slice(5) <= D.n) { e.preventDefault(); finish(+c.slice(5) - 1); return; }
    if (D.n && c === 'Escape') { e.preventDefault(); finish(D.n - 1); return; }
    if (isAct) { e.preventDefault(); if (!e.repeat) finish(D.n ? D.sel : undefined); }
    return;
  }
  if (c === 'Escape') { if (S.overlay) closeOverlay(); else if (PZ && PZ.close && $('#panel').classList.contains('show')) $('#pX').click(); else if (S.screen === 'map' && !S.lock) openPause(); return; }
  if (S.screen !== 'map') return;
  if (MOVE.includes(c)) { if (canMove()) { keys[c] = true; e.preventDefault(); } return; }
  if (c === 'KeyB' || c === 'Tab' && false) { openBoard(); return; }
  if (isAct && canMove()) {
    if (document.activeElement && document.activeElement.tagName === 'BUTTON' && document.activeElement.id !== 'act') document.activeElement.blur();
    e.preventDefault(); if (!e.repeat && NEAR) interact(NEAR);
  }
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
window.addEventListener('blur', keysClear);

$('#act').addEventListener('click', e => { e.stopPropagation(); if (D && D.n === 0) { finish(); return; } if (canMove() && NEAR) interact(NEAR); });

/* 조이스틱 */
const J = $('#joy');
function joyMove(e) {
  const r = J.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2);
  const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; }
  joy.x = Math.abs(dx) < .18 ? 0 : dx; joy.y = Math.abs(dy) < .18 ? 0 : dy;
  $('#joy i').style.transform = `translate(${dx * 52}px,${dy * 52}px)`;
}
J.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (!canMove()) return; joy.on = true; joy.id = e.pointerId; J.setPointerCapture(e.pointerId); joyMove(e); });
J.addEventListener('pointermove', e => { if (joy.on && e.pointerId === joy.id) joyMove(e); });
const joyEnd = e => { if (e.pointerId === joy.id) { joy.on = false; joy.x = joy.y = 0; $('#joy i').style.transform = ''; } };
J.addEventListener('pointerup', joyEnd); J.addEventListener('pointercancel', joyEnd);

/* 눌러서 이동 */
world.addEventListener('pointerdown', e => {
  if (!canMove()) return;
  const r = stage.getBoundingClientRect();
  const wx = (e.clientX - r.left) / SC + cam.x, wy = (e.clientY - r.top) / SC + cam.y;
  const t = e.target.closest('[data-id]');
  const ent = t && CUR.ents.find(x => x.id === t.dataset.id && x.act && x.vis);
  if (ent) { if (distTo(ent) < 20) { interact(ent); return; } const a = apOf(ent); setGoal(a.x, a.y, ent); }
  else setGoal(wx, wy);
});

/* ---------- 시험용 연결 (게임 진행에는 영향 없음) ---------- */
window.__rpg = {
  S, P,
  get near() { return NEAR ? NEAR.id : null; },
  get dialog() { return D ? { n: D.n, text: $('#dText').textContent } : null; },
  goto(id) { const e = CUR.ents.find(x => x.id === id); if (!e) return false; const a = apOf(e); P.x = a.x; P.y = a.y; S.goal = null; draw(); return free(P.x, P.y); },
  ents() { return CUR ? CUR.ents.filter(e => e.vis).map(e => e.id) : []; },
  free: (x, y) => free(px(x), py(y))
};

updateHud();
showScr('title');
$('#bStart').focus();
