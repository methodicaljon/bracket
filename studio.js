// Scenarios use only employment pay. No hypothetical values enter saved plans.
window.createStudio = function (tax, money, pct) {
  const el = id => document.getElementById(id);
  const slider = el('shift'), mode = el('experiment'), target = el('target');
  let annual, region, base, divisor = 12;

  function forecast() {
    const amount = +slider.value;
    const net = gross => tax.calc(gross, region).net;
    const unit = divisor === 12 ? 'month' : 'year';
    const result = el('forecast');
    if (mode.value === 'target') {
      const goal = Number(target.value.replace(/,/g, '')) * 12;
      if (!(goal > 0 && Number.isFinite(goal))) {
        result.textContent = 'Enter a positive monthly amount.';
        return;
      }
      // Solve for a nearby whole-dollar salary, allowing for rounding and tax cliffs.
      let low = 0, high = 10000000;
      if (net(high) < goal) {
        result.textContent = 'Beyond the $10 million salary range.';
        return;
      }
      while (high - low > 1) {
        const mid = Math.floor((high + low) / 2);
        if (net(mid) >= goal) high = mid;
        else low = mid;
      }
      result.innerHTML = 'Aim for about <b>' + money(high) + '/year</b> before tax (' + money(net(high)/12) + ' net per month).';
      return;
    }
    const raise = mode.value === 'raise';
    const salary = annual * (raise ? 1 + amount / 100 : amount / 5);
    const delta = (net(salary) - base.net) / divisor;
    slider.nextElementSibling.textContent = raise ? '+' + amount + '%' : amount + '/5 days';
    result.innerHTML = 'At ' + money(salary) + '/year, take home <b>' + money(Math.abs(delta)) +
      (delta < 0 ? ' less' : ' more') + ' per ' + unit + '</b>.' + (raise ? '' : ' Assumes proportional pay.');
  }

  function breakdown() {
    const rows = [
      ['Take-home pay', base.net, '#079674'],
      ['Federal tax', base.incomeTax - base.provTotal, '#627aea'],
      [tax.isUS(region) ? 'State & local tax' : 'Provincial tax', base.provTotal, '#ffb55a'],
      ['Payroll deductions', base.payrollTotal, '#b293ed']
    ];
    if (base.refund) rows.push(['Refundable credits', -base.refund, '#9ca6a5']);
    const total = annual + (base.refund || 0);
    let start = 0;
    const stops = rows.filter(row => row[1] > 0).map(([,value,color]) => {
      const from = start;
      start += value / total * 360;
      const gap = Math.min(2, (start-from)/4);
      return color+' '+from+'deg '+(start-gap)+'deg, var(--paper) '+(start-gap)+'deg '+start+'deg';
    });
    el('split').innerHTML = '<div class="wheel" style="background:conic-gradient('+stops.join(',')+')"><div><strong>'+
      pct(base.net / annual,1)+'</strong>You keep</div></div><div class="sums">'+
      rows.map(([label,value,color]) => '<div><span style="--dot:'+color+'">'+label+'</span><b>'+money(value/divisor)+'</b></div>').join('')+
      '<div><span>Gross pay</span><b>'+money(annual/divisor)+'</b></div></div>';
    forecast();
  }

  el('period').addEventListener('click', event => {
    if (!event.target.dataset.div) return;
    divisor = +event.target.dataset.div;
    for (const button of el('period').children) button.setAttribute('aria-pressed', button === event.target);
    breakdown();
  });
  mode.onchange = () => {
    const raise = mode.value === 'raise';
    el('adjust').hidden = mode.value === 'target';
    el('target-row').hidden = !el('adjust').hidden;
    slider.min = raise ? 0 : 1;
    slider.max = raise ? 50 : 5;
    slider.value = raise ? 10 : 4;
    slider.setAttribute('aria-label', raise ? 'Raise percentage' : 'Days worked out of five');
    forecast();
  };
  slider.oninput = target.oninput = forecast;
  return (state, us) => {
    annual = state.gross;
    region = state.prov;
    base = tax.calc(annual, region);
    el('quick-net').innerHTML = 'Monthly take-home <b>' + money(base.net/12) + ' ↓</b>';
    el('currency').textContent = us ? 'USD' : 'CAD';
    breakdown();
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
