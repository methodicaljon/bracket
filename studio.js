// A static, layered mesh. Render once at high resolution and move the layer in CSS.
function drawRibbon(canvas) {
  const c = canvas.getContext('2d');
  if (!c) return;
  c.scale(canvas.width/660, canvas.height/340);
  c.globalCompositeOperation = 'lighter';
  function ribbon(path, palette, n, thickness) {
    const gradient = c.createLinearGradient(125, 265, 695, 135);
    palette.forEach((v,i) => gradient.addColorStop(i/(palette.length-1),v));
    c.strokeStyle = gradient;
    for (let j = 0; j <= n; j++) {
      const t = j/n;
      c.globalAlpha = .07 + .48 * Math.pow(Math.abs(2*t-1), 2) + (j%5===0?.075:0);
      c.lineWidth = thickness*(.68+.35*Math.cos(t*9));
      c.beginPath();
      path(t);
      c.stroke();
    }
  }
  ribbon(t=>{
    c.moveTo(-40,250+90*t);
    c.bezierCurveTo(260,450-185*t,310,82+250*t,502,144+45*t);
    c.bezierCurveTo(600,177-5*t,660,230-280*t,740,-60+60*t);
  },['#071e49','#0b66ed','#109eff','#55deff','#abfff5'],135,.81);
  ribbon(t=>{
    c.moveTo(-2,358+100*t);
    c.bezierCurveTo(295,344-160*t,344,318+100*t,500,77+180*t);
    c.bezierCurveTo(557,-12+239*t,652,50+59*t,730,80-143*t);
  },['#062a7a','#1578ff','#19bcff','#82f5ff','#55ffe7'],109,1.16);
  ribbon(t=>{
    c.moveTo(14,363+125*t);
    c.bezierCurveTo(220,326-27*t,300,179+65*t,457,238+143*t);
    c.bezierCurveTo(610,295+72*t,653,134-13*t,746,85+140*t);
  },['#042c77','#126aff','#57dfff','#218dff','#0051da'],120,.9);
}

window.createStudio = function(tax, cities, census, money, money2, pct, filings, examplePay, commit) {
  const el = id => document.getElementById(id);
  const editor = el('editor'), inspector = el('inspector');
  const pay = el('w-income'), age = el('w-age'), nation = el('w-nation');
  const region = el('w-prov'), city = el('w-city'), filing = el('w-filing');
  const amount = n => n.toLocaleString('en-US',{maximumFractionDigits:2});
  const read = (s) => {
    const a = s.trim();
    if (!/^\$?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?k?$/i.test(a)) return NaN;
    return Number(a.replace(/[$,k]/gi,'')) * (/k$/i.test(a)?1000:1);
  };
  let state, base, divisor = 12, concealed = false, signature, saved = [];
  const unit = () => ({1:'year',12:'month',26:'two weeks'})[divisor];
  const showAmount = n => concealed ? '••••' : money2(n/divisor);
  const fmt = n => concealed ? '••••' : money(n);
  const net = gross => tax.calc(gross,state.prov).net;
  const openSheet = title => {
    el('scenario-title').textContent = title;
    el('inspector-body').oninput = null;
    el('inspector-body').replaceChildren();
    inspector.showModal();
    inspector.scrollTop = 0;
  };
  document.querySelectorAll('[data-dismiss]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  for (const dlg of [inspector,editor]) {
    dlg.addEventListener('click',event=>{
      if (event.target !== dlg) return;
      const box = dlg.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dlg.close();
    });
  }
  // Limit dismiss gestures to the sheet header so sliders and scrolling stay native.
  for (const header of document.querySelectorAll('.sheet-title')) {
    const dlg=header.closest('dialog');
    let start;
    header.onpointerdown=e=>{
      if (e.target.closest('button') || !e.isPrimary || !matchMedia('(max-width:550px)').matches) return;
      start=e.clientY;
      header.setPointerCapture(e.pointerId);
    };
    header.onpointermove=e=>{
      if (start!=null && e.isPrimary) dlg.style.translate='0 '+Math.max(0,e.clientY-start)+'px';
    };
    header.onlostpointercapture=e=>{
      if (start==null) return;
      const drop=parseFloat(dlg.style.translate.split(' ')[1])||0;
      dlg.style.translate='';
      if (drop>90) dlg.close();
      start=null;
    };
  }
  function page(compare) {
    el('overview').hidden = el('period').hidden = compare;
    el('compare').hidden = !compare;
    if (compare && concealed) el('privacy').click();
    el('page-title').textContent = compare ? 'Compare pay' : 'Pay overview';
    el(compare?'home-page':'compare-page').removeAttribute('aria-current');
    el(compare?'compare-page':'home-page').setAttribute('aria-current','page');
    window.scrollTo(0,0);
  }
  el('home-page').onclick = () => page(false);
  el('compare-page').onclick = () => page(true);

  // The editor previews against its own household. Nothing is saved until submit.
  function updateCities(selected) {
    const choices = cities.inRegion(region.value).map(c=>new Option(c.name,c.id));
    city.replaceChildren(...choices,new Option('Other',''));
    if (selected !== undefined) city.value = selected;
  }
  function updateRegions(selected) {
    const us = nation.value === 'US';
    el('region-label').textContent = us ? 'State' : 'Province or territory';
    el('w-household').hidden = !us;
    el('edit-currency').textContent = us ? 'USD' : 'CAD';
    const codes = us ? tax.STATE_ORDER : tax.PROV_ORDER;
    region.replaceChildren(...codes.map(p=>new Option(tax.regionName(p),p)));
    region.value = selected || (us?'NY':'ON');
    el('region-note').hidden = us === tax.isUS(state.prov);
  }
  function preview() {
    const us = nation.value === 'US';
    const married = filing.value === 'married' && us;
    el('w-couple').hidden = !married;
    const kids = Number(el('w-kids').value);
    const spouse = read(el('w-spouse').value || '0');
    const years = age.value ? +age.value : null;
    const median = years >= 15 && years <= 110 && census.rank(years,region.value,null);
    const fallback = median ? median.median : examplePay;
    pay.placeholder = amount(fallback);
    const entered = !!pay.value.trim();
    const gross = entered ? read(pay.value) : fallback;
    const stubs = entered && state.incomeSource === 'stubs' && gross === state.gross;
    const error = !(gross>0 && gross<=100000000) ? 'Enter annual pay between $0.01 and $100 million.' :
      age.value && (!/^\d{2,3}$/.test(age.value) || years < 15 || years > 110) ? 'Enter an age from 15 to 110.' :
      us && (!Number.isInteger(kids) || kids<0 || kids>12) ? 'Enter 0 to 12 children.' :
      married && !(spouse >= 0 && spouse<=100000000) ? 'Check your spouse’s annual pay.' : '';
    el('w-error').hidden = !error;
    el('w-error').textContent = error;
    el('w-income-note').textContent = entered ? (stubs ? 'From your pay stubs.' : '') :
      (median ? 'Using median income for your age.' : 'Using an example salary. Enter your pay for a personal estimate.');
    if (error) {
      el('preview-pay').textContent = '';
      return;
    }
    const data = {gross: Math.round(gross*100)/100, prov: region.value, city: city.value, age: years, filing: filing.value,
      kids: us ? kids : state.kids, spouse: married ? spouse : state.spouse,
      incomeSource: stubs ? 'stubs' : entered ? 'manual' : 'census'};
    const calc = tax.calc(data.gross,data.prov,{...data,age:years||0});
    el('preview-pay').textContent = money2(calc.net/divisor)+' take-home per '+unit();
    return data;
  }
  function edit() {
    nation.value = tax.isUS(state.prov)?'US':'CA';
    updateRegions(state.prov);
    updateCities(state.city);
    filing.replaceChildren(...filings.map(([code,label])=>new Option(label,code)));
    filing.value = state.filing;
    age.value = state.age || '';
    pay.value = state.incomeSource === 'census' ? '' : amount(state.gross);
    el('w-kids').value = state.kids || '';
    el('w-spouse').value = state.spouse ? amount(state.spouse) : '';
    preview();
    editor.showModal();
    editor.scrollTop=0;
  }
  document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=edit);
  nation.onchange = ()=>{updateRegions();updateCities();preview()};
  region.onchange = ()=>{updateCities();preview()};
  el('editor-form').oninput = preview;
  el('editor-form').onsubmit = e=>{
    e.preventDefault();
    const next = preview();
    if (next) {
      editor.close();
      if (concealed) el('privacy').click();
      commit(next);
    }
  };

  function render() {
    const us = tax.isUS(state.prov);
    const gross = state.gross;
    const cityName = cities.city(state.city)?.name;
    el('city-caption').textContent = cityName ? cityName+', '+state.prov : tax.regionName(state.prov);
    el('salary-caption').textContent = fmt(gross)+' / year';
    el('currency').textContent = us ? 'USD' : 'CAD';
    el('example-label').hidden = state.incomeSource !== 'census';
    el('example-label').textContent = state.age ? 'Median pay' : 'Example';
    el('rank-prompt').hidden = state.age && state.incomeSource !== 'census' || state.bView !== 'rank';
    const [whole,cents] = showAmount(base.net).split('.');
    el('net').innerHTML = whole+(cents ? '<small>.'+cents+'</small>' : '');
    el('net').classList.toggle('long',whole.length>8);
    el('net').classList.toggle('wide',whole.length>11);
    el('keep-line').innerHTML = 'You keep <b>'+pct(base.net/gross,1)+'</b> of your gross pay';
    const rows = [
      ['Take-home pay',base.net,'var(--pay-blue)'],
      ['Federal tax',base.incomeTax-base.provTotal,'var(--tax-blue)'],
      [us?'State & local tax':'Provincial tax',base.provTotal,'#ffad81'],
      ['Payroll deductions',base.payrollTotal,'#62dbc1']
    ];
    if (base.refund) rows.push(['Refundable credits',-base.refund,'#b4b6bd']);
    const bars = rows.filter(r=>r[1]>0).map(([,v,color])=>
      '<i style="flex:'+v+';background:'+color+'"></i>').join('');
    el('split').innerHTML = '<div class="allocation" aria-hidden="true">'+bars+'</div><div class="sums">'+
      rows.map(([label,v,color])=>'<div><span style="--dot:'+color+'">'+label+'</span><b>'+showAmount(v)+'</b></div>').join('')+
      '<div><span>Gross pay</span><b>'+showAmount(gross)+'</b></div></div>';
    showSaved();
  }
  el('period').onclick = e=>{
    if (!e.target.dataset.div) return;
    divisor = Number(e.target.dataset.div);
    for (const button of el('period').children) button.setAttribute('aria-pressed',button===e.target);
    render();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      el('net').animate([{opacity:.35,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:235});
  };
  el('privacy').onclick = ()=>{
    concealed = !concealed;
    el('privacy').setAttribute('aria-pressed',concealed);
    el('privacy').setAttribute('aria-label',concealed?'Show amounts':'Hide amounts on overview');
    render();
  };
  el('pay-info').onclick = ()=>{
    openSheet('Behind the estimate');
    const us = tax.isUS(state.prov);
    el('inspector-body').innerHTML = '<p>Bracket estimates your 2026 employment pay in '+el('currency').textContent+
      '. Monthly pay is annual pay divided by 12. Biweekly pay uses 26 pay periods.</p>'+
      '<h3>Income tax</h3><p>Estimated federal and '+(us?'state and applicable local':'provincial or territorial')+
      ' income taxes use your selected location.'+(us?' Joint filers see their share of the household tax. Refundable credits increase take-home pay.':'')+
      '</p><h3>Payroll deductions</h3><p>'+(us?'Social Security, Medicare and applicable state programs.':'CPP or QPP, EI and applicable Québec parental insurance.')+
      ' Employer benefits, voluntary deductions and side income are excluded.</p>'+
      '<p>Use these estimates for planning. Individual deposits and tax returns may differ.</p>'+
      '<button class="btn primary block">See tax bracket</button>';
    el('inspector-body').querySelector('button').onclick=()=>{
      inspector.close();page(true);el('w-view').querySelector('[data-view="tax"]').click();
    };
  };

  // Keep up to four comparisons in memory for the current salary and household.
  const titles = {raise:'Get a raise',target:'Hit a target',week:'Work fewer days',offer:'Switch jobs'};
  const defaults = mode=>({raise:[10],week:[4],target:[Math.max(100,Math.ceil(base.net/1200)*100+500)],
    offer:[Math.round(state.gross*1.15),0,0]})[mode];
  function compute(mode,values) {
    const [x,commute,benefits] = values;
    if (!Number.isFinite(x) || x<=0 || x>100000000) return;
    let gross = state.gross, cost = 0, label, note;
    if (mode==='raise') {
      gross *= 1+x/100;
      label = x+'% raise';
    } else if (mode==='week') {
      gross *= x/5;
      label = x+'-day week';
      note = 'Assumes pay scales from a five-day week.';
    } else if (mode==='target') {
      let lo=0,hi=10000000;
      if(net(hi)<x*12) return;
      while(hi-lo>1) {
        const mid=Math.floor((hi+lo)/2);
        if(net(mid)>=x*12) hi=mid;
        else lo=mid;
      }
      gross=hi;
      label=money(x)+'/mo goal';
      note='Approximate annual salary needed for your monthly target.';
    } else {
      if (!(commute>=0 && benefits>=0 && benefits<=1000000 && commute<=1000000 && x<=100000000)) return;
      gross=x;
      cost=12*(commute+benefits);
      label=money(x)+' job offer';
      note='Uses the same location and filing status. Added costs come out of take-home pay.';
    }
    const total=net(gross)-cost;
    return {mode,values,gross,total,cost,label,note,delta:total-base.net};
  }
  function signed(value) {
    return (value>0?'+':'') + money2(value/divisor);
  }
  function showSaved() {
    const panel=el('pinned');
    el('open-saved').hidden = !saved.length;
    el('open-saved').querySelector('span').textContent = '('+saved.length+')';
    panel.hidden=!saved.length;
    panel.innerHTML=saved.map((r,i)=>
      '<div><button data-reopen="'+i+'"><img width="42" height="42" src="artwork/'+r.mode+'.png" alt=""><span>'+
      (concealed ? titles[r.mode] : r.label)+'<small>'+showAmount(r.total)+' per '+unit()+(r.cost?' after costs':'')+
      '</small></span><b class="'+(r.delta<0?'neg':'pos')+'">'+(concealed?'••••':signed(r.delta))+'</b></button>'+
      '<button aria-label="Remove scenario '+(i+1)+'" data-remove="'+i+'">×</button></div>').join('')+
      '<p>Compared with current pay. Pins reset when you change details or reload.</p>';
  }
  el('open-saved').onclick = ()=>el('pinned').scrollIntoView({block:'center'});
  el('pinned').onclick = e=>{
    const btn=e.target.closest('button');
    if (!btn) return;
    if (btn.hasAttribute('data-remove')) { saved.splice(+btn.dataset.remove,1);showSaved(); }
    else {
      const row=saved[btn.dataset.reopen];
      scenario(row.mode,row.values,row);
    }
  };
  function scenario(mode, values=defaults(mode), existing) {
    openSheet(titles[mode]);
    const range=mode==='raise'||mode==='week';
    const raise=mode==='raise';
    const labels=mode==='offer'?['Annual salary offered','Extra commuting per month','Extra benefits cost per month']:['Monthly take-home target'];
    const body=el('inspector-body');
    body.innerHTML='<div class="projection"><div><span id="change-label"></span><strong id="gain"></strong></div>'+
      '<img width="86" height="86" alt="" src="artwork/'+mode+'.png"></div>'+
      (range ? '<div class="slider-title"><label for="shift">'+(raise?'Salary increase':'Workdays per week')+'</label><output for="shift"></output></div>'+
        '<input type="range" id="shift" min="1" max="'+(raise?50:5)+'" step="1" value="'+values[0]+'">' :
        labels.map((label,i)=>'<div class="field"><label for="change-'+i+'">'+label+'</label><div class="money-input sm"><span>$</span>'+
          '<input type="text" id="change-'+i+'" value="'+amount(values[i])+'" inputmode="decimal" maxlength="15"></div></div>').join(''))+
      '<div id="forecast" aria-live="polite"></div><button id="pin" class="btn primary block"></button>';
    const pin=el('pin');
    let current;
    function refresh() {
      const v=Array.from(body.querySelectorAll('input'),i=>read(i.value || '0'));
      current=compute(mode,v);
      if(range) {
        el('shift').style.setProperty('--fill',(v[0]-1)/(raise?49:4)*100+'%');
        body.querySelector('output').textContent = raise?'+'+v[0]+'%':v[0]+' / 5';
      }
      const target = mode==='target';
      const duplicate = saved.some(r=>r!==existing && r.mode===mode && String(r.values)===String(v));
      pin.disabled=!current || duplicate || (!existing && saved.length>=4);
      pin.textContent=duplicate?'Already pinned':existing?'Update comparison':saved.length>=4?'Remove a pin to add another':'Pin to overview';
      el('change-label').textContent = target?'Annual salary needed':'Change per '+unit();
      if (!current) {
        el('gain').textContent = '—';
        el('forecast').textContent = 'Check your amounts. Use a positive salary or a reachable monthly target.';
        return;
      }
      const r=current;
      el('gain').textContent=target?money(r.gross):signed(r.delta);
      el('gain').className=target?'':r.delta<0?'neg':'pos';
      function line(label,value) {return '<div><span>'+label+'</span><b>'+value+'</b></div>'}
      el('forecast').innerHTML=line(target?'Monthly take-home':'Annual salary',target?money2(r.total/12):money(r.gross))+
        line('Current / '+unit(),money2(base.net/divisor))+
        (r.cost?line('Added costs / '+unit(),money2(r.cost/divisor)):'')+
        line((r.cost?'After costs':'New take-home')+' / '+unit(),money2(r.total/divisor))+
        '<p>'+(r.note||'Only the pay above each tax threshold is taxed at the higher rate.')+'</p>';
    }
    body.oninput=refresh;
    pin.onclick=()=>{
      if (!current || pin.disabled) return;
      if(existing) saved[saved.indexOf(existing)]=current;
      else saved.push(current);
      showSaved();
      inspector.close();
      el('pinned').scrollIntoView({block:'nearest'});
    };
    refresh();
  }
  document.querySelectorAll('[data-mode]').forEach(btn=>btn.onclick=()=>scenario(btn.dataset.mode));
  drawRibbon(el('ribbon'));
  return next=>{
    state = next;
    const key=JSON.stringify([state.gross,state.prov,state.city,state.filing,state.age,state.spouse,state.kids]);
    if (key!==signature) saved=[];
    signature=key;
    base=tax.calc(state.gross,state.prov);
    render();
  };
};

window.cashTest = function (plan, money) {
  const el = id => document.getElementById(id);
  function update() {
    const loss = +el('shock').value;
    const bill = Math.max(0, +el('bill').value);
    const reserve = Math.max(0, +el('reserve').value);
    const balance = plan.fcf - bill - plan.takeHome * loss / 100;
    const duration = reserve > 0 && balance < 0 ?
      ' Your reserve covers about ' + (reserve / -balance).toFixed(1) + ' months of that gap.' : '';
    el('loss').textContent = loss + '%';
    el('impact').innerHTML = '<p><b>' + money(Math.abs(balance)) +
      (balance < 0 ? ' short' : ' left') + ' each month.</b>' + duration + '</p>' +
      (plan.hourlyNet > 0 ? '<p>That bill costs ' + (bill / plan.hourlyNet).toFixed(1) + ' hours of work at your current estimated net wage.</p>' : '');
  }
  el('stress').oninput = update;
  update();
};
