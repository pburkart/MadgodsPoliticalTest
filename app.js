// Utility function for element selection
function $(id) {
  return document.getElementById(id);
}
let questionsData = null;
let answers = [];
let qIndex = 0;
let points = []; // custom points for create chart

async function loadData() {
  const res = await fetch('questions.json');
  questionsData = await res.json();
  document.getElementById('app-name').textContent = questionsData.test_name || "Madgod's Political Test";
  // keep the landing description static in HTML (do not expose raw metadata to users)
  answers = Array(questionsData.questions.length).fill(0);
}

function show(section) {
  ['big-hero', 'quiz', 'results', 'create'].forEach((s) => {
    const el = document.getElementById(s);
    if (el) el.classList.add('hidden');
  });
  const target = document.getElementById(section);
  if (target) target.classList.remove('hidden');
}


// Overlay text fade helpers
function showOverlayText(text, cb, duration=1800) {
  const overlay = document.getElementById('quiz-overlay');
  const textEl = document.getElementById('quiz-overlay-text');
  overlay.classList.remove('hidden');
  textEl.textContent = text;
  setTimeout(()=>{
    textEl.classList.add('visible');
    setTimeout(()=>{
      textEl.classList.remove('visible');
      setTimeout(()=>{
        overlay.classList.add('hidden');
        if(cb) cb();
      }, 600);
    }, duration);
  }, 60);
}

function showOverlayTextSequence(texts, cb) {
  const overlay = document.getElementById('quiz-overlay');
  const textEl = document.getElementById('quiz-overlay-text');
  overlay.classList.remove('hidden');
  let i = 0;
  function next() {
    if(i >= texts.length) {
      overlay.classList.add('hidden');
      if(cb) cb();
      return;
    }
    textEl.textContent = texts[i];
    setTimeout(()=>{
      textEl.classList.add('visible');
      // Section: 2s, Category: 4s
      const duration = (i === 0 && texts.length > 1) ? 2000 : 4000;
      setTimeout(()=>{
        textEl.classList.remove('visible');
        setTimeout(()=>{
          i++;
          next();
        }, 600);
      }, duration);
    }, 60);
  }
  next();
}

function getSectionForQuestion(qIdx) {
  const axis = questionsData.questions[qIdx].axis;
  return axis === 'economic' ? 'Economic Section' : 'Social Section';
}

function getCategoryForQuestion(qIdx) {
  return questionsData.questions[qIdx].category;
}

function attachListeners(){
  $('start-btn').addEventListener('click', ()=>{
    show('quiz');
    qIndex=0;
    // Fade in section, then category, then show question
    showOverlayTextSequence([
      getSectionForQuestion(qIndex),
      getCategoryForQuestion(qIndex)
    ], ()=>{
      // Shrink to header
      const catHeader = document.getElementById('quiz-category-header');
      catHeader.textContent = getCategoryForQuestion(qIndex);
      renderQuestion();
    });
  });
  // header nav links
  const navStart = $('nav-start');
  if(navStart) navStart.addEventListener('click', (e)=>{e.preventDefault(); show('quiz'); qIndex=0; renderQuestion();});
  $('goto-create').addEventListener('click', ()=>{show('create'); drawCreateChart();});
  const navCreate = $('nav-create');
  if(navCreate) navCreate.addEventListener('click', (e)=>{e.preventDefault(); show('create'); drawCreateChart();});
  document.querySelectorAll('.answers .ans').forEach(b=>{
    b.addEventListener('click', ()=>{
      answers[qIndex]=Number(b.dataset.val);
      document.querySelectorAll('.answers .ans').forEach(x=>x.classList.remove('selected','just-answered','flip'));
      b.classList.add('just-answered');
      // Check if next question is a new category or section
      setTimeout(()=>{
        let nextIdx = qIndex+1;
        let showCatIntro = false, showSection = false;
        if(nextIdx < questionsData.questions.length){
          // New section?
          if(questionsData.questions[qIndex].axis !== questionsData.questions[nextIdx].axis){
            showSection = true;
          } else if(questionsData.questions[qIndex].category !== questionsData.questions[nextIdx].category){
            showCatIntro = true;
          }
        }
        if(nextIdx < questionsData.questions.length){
          qIndex++;
          if(showSection){
            // Fade in section (2s), then category (4s), then show question
            showOverlayTextSequence([
              getSectionForQuestion(qIndex),
              getCategoryForQuestion(qIndex)
            ], ()=>{
              // Shrink to header
              const catHeader = document.getElementById('quiz-category-header');
              catHeader.textContent = getCategoryForQuestion(qIndex);
              renderQuestion();
            });
          } else if(showCatIntro){
            showOverlayText(getCategoryForQuestion(qIndex), ()=>{
              // Shrink to header
              const catHeader = document.getElementById('quiz-category-header');
              catHeader.textContent = getCategoryForQuestion(qIndex);
              renderQuestion();
            }, 4000);
          } else {
            renderQuestion();
          }
        } else {
          finishTest();
        }
      }, 500);
    });
  });
  $('next-btn').addEventListener('click', ()=>{
    if(qIndex < questionsData.questions.length-1){ qIndex++; renderQuestion(); } else { finishTest(); }
  });
  $('prev-btn').addEventListener('click', ()=>{ if(qIndex>0){ qIndex--; renderQuestion(); }});
  $('retake-btn').addEventListener('click', ()=>{answers = Array(questionsData.questions.length).fill(0); qIndex=0; show('quiz'); renderQuestion();});
  $('to-create-btn').addEventListener('click', ()=>{show('create'); drawCreateChart();});
  // create form
  $('custom-form').addEventListener('submit', (e)=>{e.preventDefault(); addCustomPoint();});
  $('clear-points').addEventListener('click', ()=>{points=[]; updatePointsList(); drawCreateChart();});
  $('back-home').addEventListener('click', ()=>{show('big-hero');});
}

function finishTest(){
  // compute scores
  let econSum=0, socSum=0;
  questionsData.questions.forEach((q,i)=>{
    const val = answers[i] || 0; // -2..2
    const adj = val * (q.direction||1);
    if(q.axis === 'economic') econSum += adj;
    if(q.axis === 'social') socSum += adj;
  });
  const econ = +(econSum/10).toFixed(1);
  const soc = +(socSum/10).toFixed(1);
  // Update URL with results
  const params = new URLSearchParams(window.location.search);
  params.set('economic', econ);
  params.set('social', soc);
  window.history.replaceState({}, '', `${window.location.pathname}?${params}`);
  showResultPage(econ, soc);
}

function showResultPage(econ, soc) {
  $('econ-score').textContent = econ;
  $('soc-score').textContent = soc;
  show('results');
  drawCompass(econ, soc, points.concat([{name:'You', econ, soc, color:'#111'}]));
}

/* Drawing utilities */
function makeCompassSVG(svgEl){
  const w = 500, h = 500;
  const cx = w / 2, cy = h / 2;
  const unit = w / 20; // 20 units from -10 to +10
  // clear
  while(svgEl.firstChild) svgEl.removeChild(svgEl.firstChild);
  // colored quadrants: top-left (authoritarian-left) red, top-right (authoritarian-right) blue, bottom-left (libertarian-left) green, bottom-right (libertarian-right) purple
  const ns='http://www.w3.org/2000/svg';
  const rects = [
    {x:0,y:0,w:cx,h:cy,fill:'rgba(255,60,60,0.45)'},
    {x:cx,y:0,w:cx,h:cy,fill:'rgba(80,140,255,0.45)'},
    {x:0,y:cy,w:cx,h:cy,fill:'rgba(0,220,120,0.45)'},
    {x:cx,y:cy,w:cx,h:cy,fill:'rgba(190,100,255,0.45)'}
  ];
  rects.forEach(r=>{const el=document.createElementNS(ns,'rect');el.setAttribute('x',r.x);el.setAttribute('y',r.y);el.setAttribute('width',r.w);el.setAttribute('height',r.h);el.setAttribute('fill',r.fill);svgEl.appendChild(el);});
  // Draw grid lines (20x20 for 10 per quadrant)
  const gridCount = 20;
  for (let i = 1; i < gridCount; i++) {
    // Vertical lines
    const vLine = document.createElementNS(ns, 'line');
    vLine.setAttribute('x1', i * (w / gridCount));
    vLine.setAttribute('y1', 0);
    vLine.setAttribute('x2', i * (w / gridCount));
    vLine.setAttribute('y2', h);
    vLine.setAttribute('stroke', '#2a3140');
    vLine.setAttribute('stroke-width', '1');
    vLine.setAttribute('stroke-opacity', '0.35');
    svgEl.appendChild(vLine);
    // Horizontal lines
    const hLine = document.createElementNS(ns, 'line');
    hLine.setAttribute('x1', 0);
    hLine.setAttribute('y1', i * (h / gridCount));
    hLine.setAttribute('x2', w);
    hLine.setAttribute('y2', i * (h / gridCount));
    hLine.setAttribute('stroke', '#2a3140');
    hLine.setAttribute('stroke-width', '1');
    hLine.setAttribute('stroke-opacity', '0.35');
    svgEl.appendChild(hLine);
  }
  // axes
  const ax1=document.createElementNS(ns,'line');ax1.setAttribute('x1',0);ax1.setAttribute('y1',cy);ax1.setAttribute('x2',w);ax1.setAttribute('y2',cy);ax1.setAttribute('stroke','#111');ax1.setAttribute('stroke-opacity','0.4');svgEl.appendChild(ax1);
  const ax2=document.createElementNS(ns,'line');ax2.setAttribute('x1',cx);ax2.setAttribute('y1',0);ax2.setAttribute('x2',cx);ax2.setAttribute('y2',h);ax2.setAttribute('stroke','#111');ax2.setAttribute('stroke-opacity','0.4');svgEl.appendChild(ax2);
  return {cx,cy,unit};
}

function drawCompass(econ,soc,plotPoints){
  const svg = $('compass');
  const { cx, cy, unit } = makeCompassSVG(svg);
  const ns='http://www.w3.org/2000/svg';
  // draw user dot and label
  plotPoints.forEach((p, i)=>{
    const x = cx + (p.econ * unit);
    const y = cy - (p.soc * unit);
    const g = document.createElementNS(ns,'g');
    // Draw dot for each point
    const circle = document.createElementNS(ns,'circle');
    circle.setAttribute('cx',x);circle.setAttribute('cy',y);circle.setAttribute('r',8);
    circle.setAttribute('fill',p.color||palette(i));
    circle.setAttribute('stroke','#fff');
    circle.setAttribute('stroke-width','1.5');
    g.appendChild(circle);
    // Draw label
    const label = document.createElementNS(ns,'text');
    label.setAttribute('x',x+12);
    label.setAttribute('y',y+6);
    label.setAttribute('font-size','12');
    label.setAttribute('fill','#111');
    label.textContent = p.name || '';
    g.appendChild(label);
    svg.appendChild(g);
  });
}

function palette(i){const arr=['#ff6b6b','#6b8bff','#3cb371','#9370db','#ffb86b','#4dd0e1'];return arr[i%arr.length];}

/* Create chart draw */
function drawCreateChart(){
  const svg = $('create-compass');
  const { cx, cy, unit } = makeCompassSVG(svg);
  const ns='http://www.w3.org/2000/svg';
  // draw user dot and label for each point
  points.forEach((p,i)=>{
    const x = cx + (p.econ * unit);
    const y = cy - (p.soc * unit);
    const g = document.createElementNS(ns,'g');
    // Draw dot for each point
    const circle = document.createElementNS(ns,'circle');
    circle.setAttribute('cx',x);circle.setAttribute('cy',y);circle.setAttribute('r',7);
    circle.setAttribute('fill',p.color||palette(i));
    circle.setAttribute('stroke','#fff');
    circle.setAttribute('stroke-width','1');
    g.appendChild(circle);
    // Draw label
    const label = document.createElementNS(ns,'text');
    label.setAttribute('x',x+10);
    label.setAttribute('y',y+5);
    label.setAttribute('font-size','12');
    label.setAttribute('fill','#111');
    label.textContent = p.name || '';
    g.appendChild(label);
    svg.appendChild(g);
  });
}

function updatePointsList(){
  const el = $('points-list'); el.innerHTML='';
  points.forEach(p=>{const d=document.createElement('div');d.className='point-chip';d.textContent = `${p.name}: (${p.econ}, ${p.soc})`;el.appendChild(d)});
}

function addCustomPoint(){
  const name = $('pt-name').value.trim();
  const econ = Number($('pt-econ').value);
  const soc = Number($('pt-soc').value);
  if(!name) return;
  points.push({name,econ,soc,color:palette(points.length)});
  updatePointsList();
  drawCreateChart();
  $('custom-form').reset();
}

window.addEventListener('load', async ()=>{
  await loadData();
  attachListeners();
  // Check for results in URL
  const params = new URLSearchParams(window.location.search);
  const econ = parseFloat(params.get('economic'));
  const soc = parseFloat(params.get('social'));
  if (!isNaN(econ) && !isNaN(soc)) {
    showResultPage(econ, soc);
  }
});


// Renders the current question and updates the UI
function renderQuestion() {
  if (!questionsData) return;
  const q = questionsData.questions[qIndex];
  $("q-index").textContent = `Question ${qIndex + 1} / ${questionsData.questions.length}`;
  $("q-text").textContent = q.text;
  // Highlight selected answer
  document.querySelectorAll('.answers .ans').forEach((b) => {
    b.classList.remove('selected', 'just-answered', 'flip');
    if (Number(b.dataset.val) === answers[qIndex]) {
      b.classList.add('selected');
    }
  });
  // Update category header
  const catHeader = document.getElementById('quiz-category-header');
  catHeader.textContent = getCategoryForQuestion(qIndex);
}
