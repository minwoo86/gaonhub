{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
$$('img[data-i]').forEach(i => i.src = ICONS[i.dataset.i]);

/* 3D 무대: 화면 한가운데에 온 단계가 장면 번호가 된다 */
{
  const stage = $('.stage'), steps = $$('.step'), rail = $('.rail'), view = $('.view');
  rail.innerHTML = steps.slice(1).map(s => `<a href="#${s.id}" aria-label="${s.dataset.name}"><span>${s.dataset.name}</span><img src="${ICONS[s.dataset.app]}" alt=""></a>`).join('');
  const land = Land.init({ canvas: $('canvas'), labels: $$('.tag'), onFail: svg => { $('canvas').remove(); $('.flat').innerHTML = svg; } });
  let mid = [];
  const measure = () => { mid = steps.map(s => { const r = s.getBoundingClientRect(); return r.top + scrollY + r.height / 2; }); land?.resize(); scroll(); };
  const scroll = () => {
    const y = scrollY + innerHeight / 2, n = mid.length - 1; let k = 0; while (k < n && mid[k + 1] < y) k++;
    const p = k < n ? k + (y - mid[k]) / (mid[k + 1] - mid[k]) : n + (y - mid[n]) / innerHeight;
    land?.setProgress(p);
    const now = Math.round(p), out = stage.getBoundingClientRect().bottom < innerHeight * .75;
    rail.classList.toggle('on', p > .55 && !out); $('.stage>header').classList.toggle('stuck', out || (p > .55 && innerWidth > 859));
    [...rail.children].forEach((a, i) => i + 1 === Math.min(now, n) ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current'));
  };
  /* 단계로 이동할 때는 그 단계의 가운데로 */
  const go = (id, smooth) => { const i = steps.findIndex(s => s.id === id); if (i < 1) return false; scrollTo({ top: mid[i] - innerHeight / 2, behavior: smooth && !calm ? 'smooth' : 'auto' }); return true; };
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; e.preventDefault(); const id = a.hash.slice(1), smooth = calm ? 'auto' : 'smooth';
    if (go(id, true)) return; const t = document.getElementById(id); if (t && id !== 'top') t.scrollIntoView({ behavior: smooth }); else scrollTo({ top: 0, behavior: smooth }); });
  /* 열 때는 늘 맨 위: 브라우저가 지난 위치나 주소의 #으로 내려가지 않게, 사용자가 움직이기 전까지 붙잡는다 */
  try { history.scrollRestoration = 'manual'; } catch { }
  let hold = true; const top0 = () => { if (hold && scrollY) scrollTo({ top: 0, behavior: 'instant' }); }, free = () => { hold = false; };
  addEventListener('scroll', top0); ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(t => addEventListener(t, free, { passive: true, once: true, capture: true }));
  document.addEventListener('click', free, { capture: true, once: true });
  addEventListener('load', () => { top0(); setTimeout(free, 1500); }); top0();
  addEventListener('scroll', scroll, { passive: true }); addEventListener('resize', measure);
  const watch = new IntersectionObserver(e => land?.visible(e[0].isIntersecting)); watch.observe(view);
  document.fonts.ready.then(measure); measure(); window.__land = land;
}

/* 허브 창 */
const APPS = [
  ['quad', 'QuadExplorer Pro', '문서/탐색', '4분할 탐색기 · 문서/도면 미리보기 · 라벨'], ['photo', 'Photo Report Studio', '문서/탐색', '현장 사진 GPS 정리 · 한글·엑셀·PDF 대지'],
  ['access', 'Access 조회·편집기', '데이터/DB', 'Access DB 고속 조회 · SQL · 엑셀 변환'], ['vault', 'KeyVault', '보안/유틸', '오프라인 암호화 비밀번호 금고 · 크롬 연동'],
  ['cad', 'MW CAD', 'GIS/CAD', '초고속 DWG/DXF 도면 뷰어 · 측량·편집'], ['pdf', 'PDF 전용 스튜디오', '문서/탐색', '오프라인 PDF 편집 · 스캔 OCR · 변환·압축'],
  ['lidar', 'LiDAR Studio', 'GIS/CAD', '3D LAS/LAZ 점군 · 횡단면 추출 · 지상분류'], ['gis', 'GIS Toolbox', 'GIS/CAD', 'SHP 인코딩 복구 · 한국 좌표계 변환 · QA'],
  ['sheet', 'Sheet Pro', '데이터/DB', '대용량 CSV·엑셀·DBF 뷰어 · 비교·정제'], ['qa', 'Delivery QA', '문서/탐색', '납품 성과품 자동 검수 · 커스텀 규칙 · 리포트'],
  ['auto', '공간정보 자동화', 'GIS/CAD', 'QGIS 플러그인 · UIS·측량·지오코딩·지적 55종 자동화'],
  ['gachuk', '가축사육제한 검색', 'GIS/CAD', 'QGIS 플러그인 · 필지별 사육 제한 검색'], ['sewer', '하수도 DB자동화', 'GIS/CAD', 'QGIS 플러그인 · 하수도 시설물 DB자동화']
];
const NAME = Object.fromEntries(APPS.map(a => [a[0], a[1]]));
{
  const win = $('.win'), state = { photo: 'update', lidar: 'none', cad: 'run' }, prog = {}; let cat = '전체', tt;
  const LABEL = { none: ['설치 안 됨', '받기'], update: ['새 버전 있음', '업데이트'], ok: ['설치됨', '열기'], run: ['실행 중', '열기'] };
  const cats = ['전체', ...new Set(APPS.map(a => a[2]))], st = k => state[k] || 'ok';
  const toast = s => { const t = $('.toast'); t.textContent = s; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2200); };
  const card = ([k, n, c, d]) => { const s = st(k), [a, b] = LABEL[s], g = prog[k];
    return `<div class="card ${s === 'run' ? 'run' : ''}" data-k="${k}"><img src="${ICONS[k]}" alt=""><div><b>${n}</b><br><em>${c}</em></div><p>${d}</p><div class="f ${s === 'update' || s === 'none' ? 'up' : ''}">${g ? `<div class="pg"><i style="width:${g[0]}%"></i><u style="${g[0] > 55 ? 'color:#fff' : ''}">${g[1]}</u></div>` : `<span>${a}</span><button type="button" aria-label="${n} ${b}">${b}</button>`}</div></div>`; };
  const draw = () => { const l = APPS.filter(a => cat === '전체' || a[2] === cat); $('.cards').innerHTML = l.map(card).join(''); $('.bar strong').textContent = cat === '전체' ? '홈' : cat; $('.bar span').textContent = `${l.length}개`; };
  const one = k => { const o = $(`.card[data-k=${k}]`); if (o) o.outerHTML = card(APPS.find(a => a[0] === k)); };
  $('.cats').innerHTML = cats.map((c, i) => `<button type="button" aria-pressed="${!i}">${c}<i>${i ? APPS.filter(a => a[2] === c).length : APPS.length}</i></button>`).join('');
  $('.cats').onclick = e => { const b = e.target.closest('button'); if (!b) return; cat = cats[[...b.parentNode.children].indexOf(b)]; $$('.cats button').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); };
  const act = k => { const s = st(k); if (prog[k]) return;
    if (s === 'ok' || s === 'run') { state[k] = 'run'; one(k); toast(k === 'vault' ? 'KeyVault를 열었습니다' : k === 'gachuk' ? '가축사육제한 검색을 열었습니다' : `${NAME[k]}에 자동 로그인했습니다`); return; }
    const t0 = performance.now(), run = () => { const t = (performance.now() - t0) / 2600 * 100;
      if (t >= 100) { delete prog[k]; state[k] = 'ok'; one(k); toast(`${NAME[k]} ${s === 'none' ? '설치' : '업데이트'}를 마쳤습니다`); return; }
      prog[k] = [t, t < 60 ? '내려받는 중' : t < 78 ? '파일 확인 중 (SHA-256)' : s === 'update' ? '이전 버전 보관 중' : '설치하는 중']; one(k); setTimeout(run, 60); }; run(); };
  $('.cards').onclick = e => { if (e.target.closest('button')) act(e.target.closest('.card').dataset.k); };
  $('#mode').onclick = () => win.dataset.dark = 1 - win.dataset.dark;
  const pal = $('.pal'), q = $('#palq');
  const find = () => { const v = q.value.trim().toLowerCase(), l = APPS.filter(a => (a[1] + a[3]).toLowerCase().includes(v)).slice(0, 5); $('.res').innerHTML = l.map(a => `<button type="button" data-k="${a[0]}"><img src="${ICONS[a[0]]}" alt="">${a[1]}</button>`).join('') || '<p>맞는 프로그램이 없습니다.</p>'; };
  const open = () => { pal.hidden = false; q.value = ''; find(); q.focus({ preventScroll: true }); }, shut = () => { pal.hidden = true; $('#quick').focus({ preventScroll: true }); };
  $('#quick').onclick = open; q.oninput = find;
  pal.onclick = e => { const b = e.target.closest('[data-k]'); if (b) { shut(); act(b.dataset.k); } else if (e.target === pal) shut(); };
  win.addEventListener('keydown', e => { if (e.key === 'Escape' && !pal.hidden) shut(); if (e.key === 'Enter' && e.target === q) { const b = $('.res button'); if (b) { e.preventDefault(); shut(); act(b.dataset.k); } } });
  addEventListener('keydown', e => { const r = win.getBoundingClientRect(); if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && r.top < innerHeight * .7 && r.bottom > innerHeight * .3) { e.preventDefault(); open(); } });
  draw();
}

/* 프로그램 찾기 메뉴 */
{
  const go = $('#find'), box = $('#menu'), TO = { quad: 'quad', photo: 's4', access: 's5', vault: 'vault', cad: 's3', pdf: 's6', lidar: 'flow', gis: 's2', sheet: 's5', qa: 's7', auto: 'auto', gachuk: 'field', sewer: 'sewer' };
  $('.apps', box).innerHTML = APPS.map(a => `<a href="#${TO[a[0]]}"><img src="${ICONS[a[0]]}" alt="">${a[1]}</a>`).join('');
  const set = v => { box.hidden = !v; go.setAttribute('aria-expanded', v); };
  go.onclick = () => set(box.hidden);
  document.addEventListener('click', e => { if (!box.hidden && (e.target.closest('#menu a') || !e.target.closest('#menu,#find'))) set(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) { set(false); go.focus(); } });
}

/* 실제 화면 */
{
  const S = [['hub', '프로그램 13개를 한 창에서 열고 업데이트합니다'], ['quad', '폴더 네 개를 나란히 놓고, 한글 문서도 열지 않고 옆에서 미리 봅니다'], ['access', 'Access 파일의 표를 열어 찾고 거릅니다'], ['vault', '사이트별 아이디와 비밀번호를 암호화해 보관합니다'], ['cad', '항공사진과 연속지적도를 배경에 깔고 그 위에서 도면을 편집합니다<small>항공사진: 브이월드(국토교통부)</small>'], ['pdf', '쪽을 돌리고, 빼고, 순서를 바꿉니다'], ['lidar', '점군을 3D로 돌려 보며 표고를 색으로 구분합니다'], ['gis', 'SHP의 지도와 속성표를 나란히 봅니다'], ['photo', '현장 사진을 촬영 시각 순으로 모아 사진대지를 만듭니다'], ['sheet', '열마다 합계와 빈 칸, 중복을 바로 셉니다'], ['qa', '납품 폴더를 검사해 점수와 고칠 곳을 알려 줍니다'], ['auto', '도구 55종을 목록에서 고르고, DBF도 바로 편집합니다'], ['gachuk', '시군별 제한구역을 불러와, 고른 필지가 얼마나 겹치는지 계산합니다'], ['sewer', '시설물별 탭에서 입력 레이어를 고르고, 만든 결과를 확인해 SHP로 받습니다']], N = k => NAME[k] || 'Gaon Hub';
  const box = $('.picks'), img = $('.shots img'), link = $('.shots figure a'), cap = $('.shots figcaption');
  box.innerHTML = S.map(s => `<button type="button"><img src="${ICONS[s[0]]}" alt="">${N(s[0])}</button>`).join('');
  const set = i => { const [k, t] = S[i]; [...box.children].forEach((b, n) => b.setAttribute('aria-pressed', n === i)); img.src = link.href = `shots/${k}.webp`; img.alt = `${N(k)} 실제 화면: ${t.split('<')[0]}`; cap.innerHTML = `<b>${N(k)}</b> ${t}`; const side = () => { link.scrollLeft = k === 'gachuk' || k === 'sewer' ? 9999 : 0; }; side(); img.onload = side; };
  box.onclick = e => { const b = e.target.closest('button'); if (b) { set([...box.children].indexOf(b)); box.scrollTo({ left: b.offsetLeft - box.offsetLeft - (box.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }); } }; img.loading = 'lazy'; set(0);
}

/* 메일 주소 복사 */
$('#copymail').onclick = async () => { const m = 'cmw226@gaon-gis.com'; let ok = true; try { await navigator.clipboard.writeText(m); } catch { ok = false; } $('#copied').textContent = ok ? `${m} 주소를 복사했습니다.` : `복사하지 못했습니다. ${m} 로 보내 주세요.`; };

/* 4분할 탐색기: 칸마다 [왼쪽, 위, 너비, 높이] % */
{
  const L = [['4분할', [0, 0, 50, 50], [50, 0, 50, 50], [0, 50, 50, 50], [50, 50, 50, 50]], ['좌우 2분할', [0, 0, 50, 100], [50, 0, 50, 100]], ['상하 2분할', [0, 0, 100, 50], [0, 50, 100, 50]], ['왼쪽 1 오른쪽 2', [0, 0, 50, 100], [50, 0, 50, 50], [50, 50, 50, 50]], ['위 2 아래 1', [0, 0, 50, 50], [50, 0, 50, 50], [0, 50, 100, 50]], ['1분할', [0, 0, 100, 100]]];
  const F = [['01. 측량 원본', ['점군_01.las', '1.2 GB'], ['점군_02.las', '1.1 GB'], ['기준점.csv', '4 KB'], ['검사점.csv', '2 KB'], ['비행기록.pdf', '3.1 MB']], ['02. 도면', ['평면도.dwg', '8.4 MB'], ['횡단면도.dxf', '5.0 MB'], ['필지.shp', '2.7 MB'], ['필지.prj', '1 KB']], ['03. 현장 사진', ['001_전경.jpg', '4.2 MB'], ['002_교량.jpg', '3.9 MB'], ['003_제방.jpg', '4.4 MB'], ['사진대지.hwpx', '21 MB']], ['04. 납품', ['보고서.pdf', '18 MB'], ['토지조서.xlsx', '640 KB'], ['검수결과.xlsx', '88 KB']]];
  $('.lays').innerHTML = L.map(([n, ...b], i) => `<button type="button" aria-label="${n}" title="${n}" aria-pressed="${!i}"><svg viewBox="0 0 100 78" preserveAspectRatio="none">${b.map(r => `<rect x="${r[0] + 3}" y="${r[1] * .78 + 3}" width="${r[2] - 6}" height="${r[3] * .78 - 6}" rx="5" fill="currentColor"/>`).join('')}</svg></button>`).join('');
  $('.exp').innerHTML = F.map(([n, ...f]) => `<div><section><h4>${n}</h4>${f.map(x => `<p><span>${x[0]}</span><i>${x[1]}</i></p>`).join('')}</section></div>`).join('');
  const set = i => { const b = L[i].slice(1); $$('.exp>div').forEach((d, k) => { const r = b[k] || [k % 2 ? 100 : 0, 100, 50, 50]; d.style.cssText = `left:${r[0]}%;top:${r[1]}%;width:${r[2]}%;height:${r[3]}%;opacity:${b[k] ? 1 : 0}`; }); $$('.lays button').forEach((x, k) => x.setAttribute('aria-pressed', k === i)); };
  $('.lays').onclick = e => { const b = e.target.closest('button'); if (b) set([...b.parentNode.children].indexOf(b)); }; set(0);
}

/* 성과품 자동분류 (Delivery QA): 폴더 이름은 예시 */
{
  const F = [['평면도.dwg', 0], ['보고서.pdf', 1], ['001_전경.jpg', 2], ['필지.shp', 0], ['토지조서.xlsx', 1], ['필지.dbf', 0], ['횡단면도.dxf', 0], ['002_교량.jpg', 2], ['사진대지.hwpx', 1], ['필지.shx', 0], ['점군_01.las', 0], ['위치도.png', 2]];
  const box = $('.pile'), say = $('#sort .say'), go = $('#sortgo'); let done = false;
  box.innerHTML = ['도면·GIS', '문서', '사진'].map((t, k) => `<h4 style="left:${k * 100 / 3}%">${t}</h4>`).join('') + F.map(f => `<span>${f[0]}</span>`).join('');
  const lay = () => {
    const n = [0, 0, 0]; box.classList.toggle('done', done);
    $$('span', box).forEach((e, i) => { const c = F[i][1]; e.style.cssText = done ? `left:${c * 100 / 3 + .8}%;top:${48 + n[c]++ * 38}px;transform:none` : `left:${(i % 3) * 32.5 + 1 + Math.sin(i * 5) * 1}%;top:${10 + (i / 3 | 0) * 66 + Math.cos(i * 3) * 9}px;transform:rotate(${(Math.sin(i * 7.7) * 7).toFixed(1)}deg)`; });
    go.textContent = done ? '다시 섞기' : '자동 분류'; say.textContent = done ? `파일 ${F.length}개를 세 갈래로 나눴습니다.` : `섞여 있는 파일 ${F.length}개`;
  };
  go.onclick = () => { done = !done; lay(); }; lay();
}

/* 공간정보 자동화: 분야별 [이름, 도구 수, 그림 설명, 도구 이름들, 그림] */
{
  const T = (x, y, t, c = '', i = 0) => `<text x="${x}" y="${y}" class="${c}" style="--i:${i}">${t}</text>`, dot = (x, y, i, c = 'pop') => `<circle cx="${x}" cy="${y}" r="9" class="hot ${c}" style="--i:${i}"/>`;
  const poly = (p, c, i = 0) => `<polygon points="${p}" class="${c}" style="--i:${i}"/>`, line = (p, c, i = 0) => `<polyline points="${p}" pathLength="1" class="${c}" style="--i:${i}"/>`;
  const grid = (x, y, w, rows, c0 = 0) => rows.map((r, k) => `<g class="${k ? 'fd' : ''}" style="--i:${k + c0}"><rect x="${x}" y="${y + k * 44}" width="${w}" height="40" rx="7" class="${k ? 'row' : 'cap0'}"/>${r.map((t, n) => T(x + 14 + n * w / r.length, y + 26 + k * 44, t, k ? '' : 'inv')).join('')}</g>`).join('');
  const LOT = ['40,40 170,30 180,150 50,160', '170,30 300,24 306,140 180,150', '300,24 400,20 404,132 306,140', '50,160 180,150 190,270 60,280', '180,150 306,140 312,258 190,270', '306,140 404,132 408,250 312,258', '60,280 190,270 196,350 66,356', '190,270 312,258 316,344 196,350', '312,258 408,250 410,338 316,344'];
  const D = [
    ['변환', 7, '선에서 점을 뽑아 새 레이어로 만듭니다.', ['라인→포인트', '폴리곤→포인트', '좌표 일괄지정', '좌표 일괄변환', '도로명건물 한글변환', 'UIS대장 한글변환', '라디안↔각도'],
      () => { const P = [[50, 300], [140, 210], [230, 250], [330, 130], [440, 180], [590, 70]]; return line(P.join(' '), 'way draw') + P.map((p, i) => dot(p[0], p[1], i * 1.5 + 3)).join(''); }],
    ['편집', 10, '비어 있는 필드를 여러 레이어에 한꺼번에 채웁니다.', ['필드 일괄추가', '필드 일괄삭제', '필드 일괄변경', '필드 길이 일괄변경', '필드 구조 복사', '필드값 분할', '필드값 합병', '필드값 중복 찾기'],
      () => [0, 1, 2].map(k => { const x = 30 + k * 200; return `<rect x="${x}" y="40" width="180" height="300" rx="12" class="row"/><rect x="${x}" y="40" width="180" height="46" rx="12" class="cap0"/>` + T(x + 16, 70, ['도로.shp', '건물.shp', '필지.shp'][k], 'inv') + [0, 1, 2, 3, 4].map(n => `<rect x="${x + 16}" y="${106 + n * 46}" width="62" height="26" rx="5" class="cell"/><rect x="${x + 92}" y="${106 + n * 46}" width="72" height="26" rx="5" class="hot grow" style="--i:${k * 3 + n}"/>`).join(''); }).join('')],
    ['저장', 7, '레이어 하나를 ID별 파일로 나눠 저장합니다.', ['ID별 분리저장', 'N개씩 분할저장', '데이터 백업저장', '동일 레이어 병합저장', '레이어 일괄저장', '정렬 후 저장', '인코딩 변경저장'],
      () => `<rect x="30" y="100" width="190" height="180" rx="14" class="row"/>` + [0, 1, 2, 3, 4, 5, 6, 7, 8].map(n => `<rect x="${52 + n % 3 * 52}" y="${122 + (n / 3 | 0) * 48}" width="42" height="38" rx="6" class="f${n % 3}"/>`).join('') + [0, 1, 2].map(k => line(`220,190 300,190 300,${72 + k * 118} 372,${72 + k * 118}`, 'way thin draw', k) + `<g class="fd" style="--i:${k * 2 + 4}"><rect x="378" y="${26 + k * 118}" width="232" height="92" rx="14" class="row"/>` + [0, 1, 2].map(n => `<rect x="${396 + n * 32}" y="${56 + k * 118}" width="26" height="30" rx="5" class="f${k}"/>`).join('') + T(502, 78 + k * 118, `ID_${k + 1}.shp`) + '</g>').join('')],
    ['공간분석', 5, '도로 양쪽으로 거리별 버퍼를 한 번에 그립니다.', ['멀티버퍼', '도형 오류 검사·수정', '면적·길이 계산', '일괄클립', '중복 객체 찾기'],
      () => { const p = '110,270 230,200 360,230 530,110'; return [150, 100, 50].map((w, i) => `<polyline points="${p}" class="buf fd" style="stroke-width:${w};--i:${6 - i * 3}"/>`).join('') + line(p, 'way') + [['50 m', 25], ['100 m', 50], ['150 m', 75]].map((t, i) => T(382, 236 + t[1] - 6, t[0], 'sm fd', i * 3 + 2)).join(''); }],
    ['UIS', 16, '관로마다 관리번호와 연장을 만들어 붙입니다.', ['FTR_IDN값 생성', '관로 연장 집계', '관로 방향 바꾸기', '지시선 관로 맞춤', '지시선 방향 정리', 'Z값 삭제', '성과점검 TXT 생성', '지하시설물도 메타데이터'],
      () => line('40,300 210,250 380,270 600,190', 'pipe draw') + line('210,250 250,90', 'pipe draw', 3) + [[40, 300], [210, 250], [380, 270], [600, 190], [250, 90]].map((p, i) => dot(p[0], p[1], i + 3)).join('') + [[60, 170, 125, 275, '0000000001', '연장 177.2'], [318, 120, 300, 260, '0000000002', '연장 171.2'], [440, 300, 490, 230, '0000000003', '연장 234.1']].map((q, i) => `<g class="fd" style="--i:${i * 2 + 7}"><line x1="${q[0] + 70}" y1="${q[1] + (q[1] > q[3] ? 0 : 54)}" x2="${q[2]}" y2="${q[3]}" class="lead"/><rect x="${q[0]}" y="${q[1]}" width="150" height="56" rx="9" class="cap0"/>${T(q[0] + 13, q[1] + 24, q[4], 'inv sm')}${T(q[0] + 13, q[1] + 45, q[5], 'inv sm')}</g>`).join('')],
    ['측량', 4, '측량 좌표를 읽어 지도에 점으로 올립니다.', ['측량성과 불러오기', 'DXF_SHP 일괄생성', '선-점 연결 검사', '라인 끝점→시설물 스냅'],
      () => { const P = [[370, 290], [420, 160], [500, 220], [560, 90], [600, 260]]; return grid(24, 50, 300, [['점', 'X', 'Y'], ...P.map((p, i) => ['P' + (i + 1), (200 + p[1] / 10).toFixed(1), (180 + p[0] / 10).toFixed(1)])]) + P.map((p, i) => dot(p[0], p[1], i * 2 + 4, 'drop') + T(p[0] - 8, p[1] - 18, 'P' + (i + 1), 'sm fd', i * 2 + 5)).join(''); }],
    ['지오코딩', 3, '주소 목록을 지도 위 위치로 바꿉니다.', ['단일 지오코딩', '다중 지오코딩', '좌표입력 지오코딩'],
      () => [70, 160, 250, 330].map(y => line(`350,${y} 620,${y - 34}`, 'road')).join('') + [410, 500, 580].map(x => line(`${x},30 ${x + 14},350`, 'road')).join('') + grid(24, 70, 290, [['주소'], ['중앙로 12'], ['시청길 5'], ['강변로 88'], ['산성길 31']]) + [[440, 130], [540, 90], [470, 260], [592, 300]].map((p, i) => `<g class="drop" style="--i:${i * 2 + 4}"><path d="M${p[0]} ${p[1]}c-34-38-24-68 0-68s34 30 0 68Z" class="hot"/><circle cx="${p[0]}" cy="${p[1] - 44}" r="8" class="hole"/></g>`).join('')],
    ['지적', 3, '사업 구역에 들어가는 필지를 찾아 조서로 정리합니다.', ['편입 필지 조서', 'PNU 분해·조합', 'PNU↔지번주소'],
      () => LOT.map((p, i) => poly(p, 'lot' + ([3, 4, 5, 6].includes(i) ? ' take' : ''), i)).join('') + [[108, 98], [238, 88], [352, 82], [82, 188], [268, 178], [378, 156], [150, 325], [252, 308], [362, 300]].map((p, i) => T(p[0] - 12, p[1], 101 + i, 'sm')).join('') + line('85,325 130,235 250,210 385,180', 'zone draw') + grid(440, 70, 180, [['지번', '편입'], ['104', '일부'], ['105', '일부'], ['106', '일부'], ['107', '일부']], 5)]
  ];
  const tabs = $('.tabs'), art = $('.show svg'); let cur = 0;
  tabs.innerHTML = D.map(d => `<button type="button" aria-pressed="false"><b>${d[0]}</b><i style="width:${d[1] / 16 * 100}%"></i><em>${d[1]}</em></button>`).join('');
  const set = i => { cur = i; const d = D[i], rest = d[1] - d[3].length; [...tabs.children].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); art.innerHTML = d[4](); art.setAttribute('aria-label', d[2]); $('.cap').textContent = d[2]; $('.tools h3').textContent = `${d[0]} 도구 ${d[1]}종`; $('.tools ul').innerHTML = d[3].map(t => `<li>${t}</li>`).join('') + (rest ? `<li class="etc">그 밖에 ${rest}종</li>` : ''); };
  tabs.onclick = e => { const b = e.target.closest('button'); if (b) set([...tabs.children].indexOf(b)); }; set(7);
  const seen = new IntersectionObserver(e => { if (e[0].isIntersecting) { set(cur); seen.disconnect(); } }, { threshold: .5 }); seen.observe(art);
}

/* 가축사육제한: 필지와 제한구역이 겹치는 면적을 실제로 계산하는 예시 지도 (1px = 1m) */
{
  const art = $('#field .parc svg'), HOME = [560, 70], Z = [['돼지', 500, 0], ['닭·오리·메추리', 250, 1], ['소', 100, 2]], USE = ['전', '답', '임야', '목장용지'];
  const pt = (i, j) => [i * 80 + (i % 8 ? Math.sin(i * 4.1 + j * 2.3) * 13 : 0), j * 80 + (j % 5 ? Math.cos(i * 2.7 + j * 3.9) * 12 : 0)], lots = [];
  for (let j = 0; j < 5; j++) for (let i = 0; i < 8; i++) lots.push([pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)]);
  const inside = (p, x, y) => p.reduce((s, a, k) => { const b = p[(k + 3) % 4]; return (a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0] ? !s : s; }, false);
  const size = p => Math.abs(p.reduce((s, a, k) => { const b = p[(k + 1) % 4]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
  const share = (p, rad) => { const xs = p.map(q => q[0]), ys = p.map(q => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0; let n = 0, m = 0; for (let u = .5; u < 40; u++) for (let v = .5; v < 40; v++) { const x = x0 + w * u / 40, y = y0 + h * v / 40; if (inside(p, x, y)) { n++; if (Math.hypot(x - HOME[0], y - HOME[1]) <= rad) m++; } } return m / n; };
  art.innerHTML = lots.map((p, i) => `<polygon data-n="${i}" points="${p.join(' ')}"/>`).join('') + Z.map(z => `<circle cx="${HOME[0]}" cy="${HOME[1]}" r="${z[1]}" class="z${z[2]}"/>`).join('') + `<path class="home" d="M${HOME[0] - 15} ${HOME[1] + 13}v-16l15-13 15 13v16Z"/>` + `<text x="66" y="235">돼지 500m</text><text x="318" y="190">닭 250m</text><text x="462" y="150">소 100m</text>`;
  const pick = n => {
    const p = lots[n], area = size(p); $$('polygon', art).forEach((e, i) => e.classList.toggle('me', i === n)); cur = n;
    $('.lawbar b').textContent = `${101 + n}번지 · ${USE[n * 7 % 4]} · ${Math.round(area).toLocaleString()}㎡`;
    $('.law').innerHTML = [Z[2], Z[1], Z[0]].map(z => { const s = share(p, z[1]); return `<div><b>${z[0]}</b><span><i style="width:${s * 100}%"></i></span><em>${s ? `${Math.round(area * s).toLocaleString()}㎡ 겹침` : '겹치지 않음'}</em></div>`; }).join('');
  };
  let cur = 0; const TOUR = [13, 5, 24, 18, 35];
  art.onclick = e => { const n = e.target.dataset?.n; if (n !== undefined) pick(+n); };
  $('#nextlot').onclick = () => pick(TOUR[(TOUR.indexOf(cur) + 1) % TOUR.length]); pick(13);
}

/* 하수도 DB자동화: 시설물 7종 */
{
  const art = $$('#field .parc svg')[1], dots = (l, f) => l.map(f).join(''), M = [[70, 290], [230, 262], [390, 236], [560, 206], [390, 90]], S = [[120, 326], [180, 226], [290, 298], [340, 200], [470, 268], [500, 172]];
  const K = [
    ['하수관거', 'SWL_PIPE_LM', '70,290 230,262 390,236 604,198|390,236 390,90'.split('|').map(p => `<polyline points="${p}"/>`).join(''), [['관리번호', '10001'], ['연장', '162.4'], ['행정동', '중앙동']]],
    ['하수맨홀', 'SWL_MANH_PS', dots(M, p => `<circle cx="${p[0]}" cy="${p[1]}" r="13"/>`), [['관리번호', '20001'], ['시설물 코드', 'SB101'], ['도엽번호', '예시 0512']]],
    ['하수연결관', 'SWL_CONN_LS', dots(S, (p, i) => `<line x1="${p[0]}" y1="${p[1]}" x2="${p[0] + 8}" y2="${290 - (p[0] - 62) * .172}"/>`), [['관리번호', '30001'], ['행정동', '중앙동'], ['설치일자', '2026-12-01']]],
    ['물받이', 'SWL_SPOT_PS', dots(S, p => `<rect x="${p[0] - 11}" y="${p[1] - 11}" width="22" height="22" rx="4"/>`), [['관리번호', '40001'], ['행정동', '중앙동'], ['설치일자', '2026-12-01']]],
    ['토구', 'SWL_SPEW_PS', '<path d="M590 172 632 193 598 226Z"/>', [['관리번호', '50001'], ['행정동', '중앙동'], ['도엽번호', '예시 0514']]],
    ['측구', 'SWL_SIDE_PS', '<path d="M60 338 560 254"/>', [['관리번호', '60001'], ['행정동', '중앙동'], ['설치일자', '2026-12-01']]],
    ['관거 심도', 'SWL_DEPT_PS', dots([[150, 276, '1.8'], [310, 249, '2.1'], [475, 221, '2.4']], p => `<g><circle cx="${p[0]}" cy="${p[1]}" r="6"/><text x="${p[0] - 20}" y="${p[1] - 16}">${p[2]}m</text></g>`), [['관리번호', '70001'], ['심도', '1.8'], ['행정동', '중앙동']]]
  ];
  art.innerHTML = '<path class="rd" d="M0 316 640 206M390 250V0"/>' + [[24, 150, 130, 74], [180, 110, 140, 78], [450, 40, 150, 90], [180, 330, 150, 60], [400, 300, 170, 74]].map(b => `<rect class="bd" x="${b[0]}" y="${b[1]}" width="${b[2]}" height="${b[3]}" rx="4"/>`).join('') + [0, 5, 2, 1, 3, 4, 6].map(k => `<g class="k k${k}" data-k="${k}">${K[k][2]}</g>`).join('');
  $('.kinds').innerHTML = K.map(k => `<button type="button">${k[0]}</button>`).join('');
  const set = i => { $$('.kinds button').forEach((b, k) => b.setAttribute('aria-pressed', k === i)); $$('.k', art).forEach(g => g.classList.toggle('on', +g.dataset.k === i)); $('.dbt').innerHTML = `<b>${K[i][1]}</b><dl>${K[i][3].map(v => `<div><dt>${v[0]}</dt><dd>${v[1]}</dd></div>`).join('')}</dl>`; };
  $('.kinds').onclick = e => { const b = e.target.closest('button'); if (b) set([...b.parentNode.children].indexOf(b)); }; set(1);
}

/* 자동 로그인 */
{
  const web = $('.web'), id = $('.uid'), pw = $('.pw'), bub = $('.bub'), wait = ms => new Promise(r => setTimeout(r, calm ? 0 : ms)); let run = 0;
  const show = (name, host) => { $('.url span').textContent = host; $('.form b').textContent = name; };
  window.autoLogin = async (name, user) => {
    const me = ++run, ok = () => me === run; web.dataset.s = 0; id.textContent = pw.textContent = ''; show(name, '예시 사이트'); bub.textContent = '크롬으로 사이트를 여는 중'; await wait(700); if (!ok()) return;
    web.dataset.s = 1; for (const c of user) { id.textContent += c; await wait(55); if (!ok()) return; }
    web.dataset.s = 2; for (let k = 0; k < 10; k++) { pw.textContent += '•'; await wait(45); if (!ok()) return; }
    web.dataset.s = 3; bub.textContent = 'KeyVault 자동 로그인 진행 중...'; await wait(1000); if (!ok()) return;
    web.dataset.s = 4; bub.textContent = '';
  };
  show('현장 관리 시스템', '예시 사이트'); $('#logingo').onclick = () => autoLogin('현장 관리 시스템', 'office');
}

/* 금고: 초성 검색 */
{
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', K = [['네이버', 'sample01'], ['나라장터', 'office'], ['국토정보플랫폼', 'survey'], ['노트 앱', 'memo'], ['농협 인터넷뱅킹', 'bank'], ['이메일', 'mail']], cho = s => [...s].map(c => { const n = c.charCodeAt(0) - 0xAC00; return n >= 0 && n < 11172 ? CHO[n / 588 | 0] : c.toLowerCase(); }).join('');
  let live = null, timer;
  const draw = () => { const v = $('#vq').value.trim().toLowerCase(), jamo = [...v].some(c => CHO.includes(c));
    const hit = K.map(([n, id]) => [n, id, v ? (jamo ? cho(n) : n.toLowerCase()).indexOf(v) : 0]).filter(k => k[2] >= 0).slice(0, 4);
    $('.keys').innerHTML = hit.map(([n, id, i]) => { const z = i + v.length, left = live?.n === n ? Math.max(0, live.end - Date.now()) : 0; return `<div><span><b>${esc(n.slice(0, i))}${v ? `<mark>${esc(n.slice(i, z))}</mark>` : ''}${esc(n.slice(z))}</b><small>${id} · ••••••••</small></span><button type="button" data-n="${n}" class="${left ? 'left' : ''}" style="--p:${left / 250}%">${left ? `${Math.ceil(left / 1000)}초 남음` : live?.done === n ? '지웠습니다' : '복사'}</button></div>`; }).join('') || '<div><span><b>찾은 계정이 없습니다</b><small>ㄴㄹ, ㄱㅌ, ㄴㅎ을 쳐 보세요</small></span></div>'; };
  $('#vq').oninput = draw;
  $('.keys').onclick = e => { const n = e.target.dataset?.n; if (!n) return; live = { n, end: Date.now() + 25000 }; clearInterval(timer); timer = setInterval(() => { if (Date.now() >= live.end) { live = { done: n }; clearInterval(timer); } draw(); }, 250); draw(); };
  draw();
}

/* 파일 형식 ↔ 프로그램 */
{
  const M = {
    'LAS · LAZ': { lidar: '열기 · 저장' }, 'DWG': { cad: '열기 · 저장', quad: '미리보기', qa: '손상 검사' }, 'DXF': { cad: '열기 · 저장', lidar: '겹치기 · 저장', gis: '열기 · 저장', quad: '미리보기', qa: '손상 검사' },
    'SHP': { cad: '열기 · 저장', gis: '열기 · 저장', auto: '일괄 처리', quad: '미리보기', qa: '손상 검사' }, 'KML · GeoJSON': { gis: '열기 · 저장' }, 'XLSX': { sheet: '열기 · 저장', gis: '열기 · 저장', access: '내보내기', lidar: '내보내기', cad: '내보내기', photo: '사진대지', quad: '미리보기', qa: '손상 · 개인정보' },
    'CSV': { sheet: '열기 · 저장', gis: '열기 · 저장', access: '내보내기', lidar: '좌표 · 저장', auto: '지오코딩', quad: '편집', qa: '개인정보' }, 'DBF': { sheet: '열기 · 저장', auto: '편집 · 저장', quad: '미리보기', qa: '손상 · 개인정보' }, 'MDB · ACCDB': { access: '조회 · 편집' },
    'PDF': { pdf: '편집 · 변환', cad: '내보내기', photo: '사진대지', quad: '미리보기', qa: '손상 · 개인정보' }, 'JPG · PNG': { photo: '사진대지', pdf: 'PDF 변환', quad: '회전 · 크기', qa: '손상 검사' }, 'HWPX': { photo: '사진대지', quad: '미리보기', qa: '손상 · 개인정보' }
  };
  const fm = Object.keys(M), ap = ['lidar', 'cad', 'gis', 'auto', 'sheet', 'access', 'photo', 'pdf', 'quad', 'qa'], svg = $('.map svg'); let sel = ['f', 'SHP'];
  $('.fm').innerHTML = fm.map(f => `<button type="button" data-f="${f}">${f}<em></em></button>`).join(''); $('.ap').innerHTML = ap.map(a => `<button type="button" data-a="${a}"><img src="${ICONS[a]}" alt=""><b>${NAME[a]}</b><em></em></button>`).join('');
  const link = fm.flatMap(f => Object.keys(M[f]).map(a => [f, a])); svg.innerHTML = link.map(() => '<path/>').join(''); const line = [...svg.children];
  const hit = (f, a) => sel[0] === 'f' ? sel[1] === f : sel[1] === a;
  const mark = () => {
    $$('.fm button').forEach(b => { const f = b.dataset.f, me = sel[1] === f, on = sel[0] === 'a' && M[f][sel[1]]; b.setAttribute('aria-pressed', me); b.className = me ? '' : on ? 'on' : sel[0] === 'a' ? 'off' : ''; $('em', b).textContent = on || ''; });
    $$('.ap button').forEach(b => { const a = b.dataset.a, me = sel[1] === a, on = sel[0] === 'f' && M[sel[1]][a]; b.setAttribute('aria-pressed', me); b.className = me ? '' : on ? 'on' : sel[0] === 'f' ? 'off' : ''; $('em', b).textContent = on || ''; });
    link.forEach(([f, a], i) => { line[i].setAttribute('class', hit(f, a) ? 'on' : ''); if (hit(f, a)) svg.append(line[i]); });
  };
  const wire = () => { const s = svg.getBoundingClientRect(), y = e => { const r = e.getBoundingClientRect(); return r.top + r.height / 2 - s.top; }; link.forEach(([f, a], i) => { const p = y($(`[data-f="${f}"]`)), q = y($(`[data-a="${a}"]`)), w = s.width; line[i].setAttribute('d', `M0 ${p}C${w * .5} ${p} ${w * .5} ${q} ${w} ${q}`); }); };
  $('.map').onclick = e => { const b = e.target.closest('button'); if (!b) return; sel = b.dataset.f ? ['f', b.dataset.f] : ['a', b.dataset.a]; mark(); wire(); };
  const ro = new ResizeObserver(wire); ro.observe($('.map')); mark(); wire();
}

/* 시작 시간 (초): 줄이기 전, 줄인 뒤 */
{
  const T = [['photo', 3.15, 1.15], ['access', 3.14, 1.12], ['cad', 3.02, 2.74], ['quad', 2.90, 1.65], ['lidar', 2.82, 1.60], ['gis', 2.46, 1.24], ['sheet', 2.32, 1.24], ['pdf', 2.27, 1.26], ['qa', 2.22, 1.25]], race = $('.race');
  race.innerHTML = T.map(([k, a, b]) => `<div title="${NAME[k]}: ${a}초에서 ${b}초로"><strong><img src="${ICONS[k]}" alt="">${NAME[k]}</strong><div>${[a, b].map((v, i) => `<p><i class="b${i}" style="width:${v / 3.15 * 86}%;--d:${v}s"></i>${v.toFixed(2)}초</p>`).join('')}</div></div>`).join('');
  $('#again').onclick = () => { race.classList.remove('go'); void race.offsetWidth; race.classList.add('go'); };
}

/* 안전한 저장 */
{
  const box = $('.save'), say = $('.save>p'); let ts = [];
  $('#safe').addEventListener('click', e => { const r = e.target.dataset?.run; if (!r) return; ts.forEach(clearTimeout); box.classList.toggle('bad', r === 'bad');
    const plan = r === 'ok' ? [['idle', '', 0], ['write', '임시 파일에 새 내용을 다 쓸 때까지 원래 파일은 건드리지 않습니다.', 80], ['swap', '다 쓴 뒤에 한 번에 자리를 바꿉니다. 저장이 끝났습니다.', 1700]] : [['idle', '', 0], ['write', '임시 파일에 새 내용을 쓰는 중입니다.', 80], ['stop', '디스크가 가득 차서 멈췄습니다.', 1150], ['kept', '쓰다 만 임시 파일만 지웁니다. 원래 파일은 그대로 남았습니다.', 2500]];
    ts = plan.map(([s, t, ms]) => setTimeout(() => { box.dataset.s = s; if (t) say.textContent = t; }, ms)); });
}
}
