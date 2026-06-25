let comparativeValue = 0;
let netAssetsValue = 0;
let finalChart = null;

function fmt(n) {
    return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(n);
}

function val(id) {
    return parseFloat(document.getElementById(id).value) || 0;
}

// Navigation
function goToStep(step) {
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    document.getElementById('panel-' + step).classList.add('active');
    document.querySelectorAll('.step').forEach(s => s.classList.remove('active'));
    document.querySelector(`.step[data-step="${step}"]`).classList.add('active');

    if (step === 'result') {
        calculateComparative();
        calcNetAssets();
        calculateFinal();
    }
}

document.querySelectorAll('.step').forEach(btn => {
    btn.addEventListener('click', () => goToStep(btn.dataset.step));
});

// Derived metrics
function updateDerivedMetrics() {
    const revenue = val('revenue');
    const ebitda = val('ebitda');
    const netProfit = val('netProfit');
    const assets = val('totalAssets');
    const liabilities = val('totalLiabilities');

    const ebitdaMargin = revenue ? ((ebitda / revenue) * 100).toFixed(1) : '—';
    const netMargin = revenue ? ((netProfit / revenue) * 100).toFixed(1) : '—';
    const debtAssets = assets ? ((liabilities / assets) * 100).toFixed(1) : '—';

    document.getElementById('derivedMetrics').innerHTML = `
        <div class="metric-card">
            <span class="metric-card__label">${t('metric_ebitda_margin')}</span>
            <span class="metric-card__value">${ebitdaMargin}%</span>
        </div>
        <div class="metric-card">
            <span class="metric-card__label">${t('metric_net_margin')}</span>
            <span class="metric-card__value">${netMargin}%</span>
        </div>
        <div class="metric-card">
            <span class="metric-card__label">${t('metric_debt_assets')}</span>
            <span class="metric-card__value">${debtAssets}%</span>
        </div>`;
}

document.querySelectorAll('#revenue, #ebitda, #netProfit, #totalAssets, #totalLiabilities').forEach(el => {
    el.addEventListener('input', updateDerivedMetrics);
});

// Analogs
let analogCount = 0;

function addAnalog(name, evEbitda, pe, ps, pbv) {
    analogCount++;
    const row = document.createElement('tr');
    row.innerHTML = `
        <td><input type="text" placeholder="${t('th_analog_name')} ${analogCount}" value="${name || ''}"></td>
        <td><input type="number" step="0.1" placeholder="0" value="${evEbitda || ''}"></td>
        <td><input type="number" step="0.1" placeholder="0" value="${pe || ''}"></td>
        <td><input type="number" step="0.1" placeholder="0" value="${ps || ''}"></td>
        <td><input type="number" step="0.1" placeholder="0" value="${pbv || ''}"></td>
        <td><button class="btn-remove" onclick="this.closest('tr').remove()">✕</button></td>`;
    document.getElementById('analogsBody').appendChild(row);
}

// Initialize with 3 empty rows
addAnalog(); addAnalog(); addAnalog();

// Weights
function syncWeights() {
    const ids = ['wEVEBITDA', 'wPE', 'wPS', 'wPBV'];
    let total = 0;
    ids.forEach(id => {
        const v = parseInt(document.getElementById(id).value);
        document.getElementById(id + '_val').textContent = v + '%';
        total += v;
    });
    const el = document.getElementById('weightTotal');
    el.textContent = `${t('weight_total')}: ${total}%`;
    el.className = 'weight-total' + (total !== 100 ? ' error' : '');
}

// Comparative calculation
function calculateComparative() {
    const rows = document.querySelectorAll('#analogsBody tr');
    if (rows.length === 0) return;

    const multiples = { evEbitda: [], pe: [], ps: [], pbv: [] };

    rows.forEach(row => {
        const inputs = row.querySelectorAll('input[type="number"]');
        if (inputs[0].value) multiples.evEbitda.push(parseFloat(inputs[0].value));
        if (inputs[1].value) multiples.pe.push(parseFloat(inputs[1].value));
        if (inputs[2].value) multiples.ps.push(parseFloat(inputs[2].value));
        if (inputs[3].value) multiples.pbv.push(parseFloat(inputs[3].value));
    });

    const avg = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

    const avgEV = avg(multiples.evEbitda);
    const avgPE = avg(multiples.pe);
    const avgPS = avg(multiples.ps);
    const avgPBV = avg(multiples.pbv);

    const ebitda = val('ebitda');
    const netProfit = val('netProfit');
    const revenue = val('revenue');
    const bookValue = val('bookValue');

    const wEV = parseInt(document.getElementById('wEVEBITDA').value) / 100;
    const wPE = parseInt(document.getElementById('wPE').value) / 100;
    const wPS = parseInt(document.getElementById('wPS').value) / 100;
    const wPBV = parseInt(document.getElementById('wPBV').value) / 100;

    const valEV = avgEV * ebitda;
    const valPE = avgPE * netProfit;
    const valPS = avgPS * revenue;
    const valPBV = avgPBV * bookValue;

    const discount = parseInt(document.getElementById('illiquidityDiscount').value) / 100;

    const weighted = (valEV * wEV + valPE * wPE + valPS * wPS + valPBV * wPBV);
    comparativeValue = weighted * (1 - discount);

    const container = document.getElementById('comparativeResult');
    container.innerHTML = `
        <h4>${t('result_comparative')}</h4>
        <div class="big-value">${fmt(comparativeValue)} ${t('thousand')}</div>
        <div style="margin-top:16px">
            <div class="detail-row"><span>EV/EBITDA (avg: ${avgEV.toFixed(1)}x) × ${fmt(ebitda)}</span><span>${fmt(valEV)} ${t('thousand')}</span></div>
            <div class="detail-row"><span>P/E (avg: ${avgPE.toFixed(1)}x) × ${fmt(netProfit)}</span><span>${fmt(valPE)} ${t('thousand')}</span></div>
            <div class="detail-row"><span>P/S (avg: ${avgPS.toFixed(1)}x) × ${fmt(revenue)}</span><span>${fmt(valPS)} ${t('thousand')}</span></div>
            <div class="detail-row"><span>P/BV (avg: ${avgPBV.toFixed(1)}x) × ${fmt(bookValue)}</span><span>${fmt(valPBV)} ${t('thousand')}</span></div>
            <div class="detail-row" style="color:#6c5ce7;font-weight:600"><span>${t('title_discount')}: ${(discount * 100).toFixed(0)}%</span><span>−${fmt(weighted * discount)}</span></div>
        </div>`;
}

// Net assets calculation
function calcNetAssets() {
    const assets = val('assetFixed') + val('assetInventory') + val('assetReceivables') +
                   val('assetCash') + val('assetInvestments') + val('assetOther');
    const liabilities = val('liabLong') + val('liabShort') + val('liabPayables') + val('liabOther');
    netAssetsValue = assets - liabilities;

    const container = document.getElementById('netAssetsResult');
    container.innerHTML = `
        <h4>${t('result_net_assets')}</h4>
        <div class="big-value">${fmt(netAssetsValue)} ${t('thousand')}</div>
        <div style="margin-top:16px">
            <div class="detail-row"><span>${t('result_total_assets')}</span><span>${fmt(assets)} ${t('thousand')}</span></div>
            <div class="detail-row"><span>${t('result_total_liab')}</span><span>−${fmt(liabilities)} ${t('thousand')}</span></div>
        </div>`;
}

// Final weights
function updateFinalWeights() {
    const wC = parseInt(document.getElementById('methodComparative').value);
    const wA = parseInt(document.getElementById('methodAssets').value);
    document.getElementById('methodComparative_val').textContent = wC + '%';
    document.getElementById('methodAssets_val').textContent = wA + '%';
    calculateFinal();
}

// Final calculation
function calculateFinal() {
    const wC = parseInt(document.getElementById('methodComparative').value) / 100;
    const wA = parseInt(document.getElementById('methodAssets').value) / 100;
    const rangePct = val('rangePercent') / 100;

    const final = comparativeValue * wC + netAssetsValue * wA;
    const low = final * (1 - rangePct);
    const high = final * (1 + rangePct);

    document.getElementById('finalResult').innerHTML = `
        <div class="label">${t('result_final')}</div>
        <div class="value">${fmt(final)} ${t('thousand')}</div>
        <div class="range">${t('result_range')}: ${fmt(low)} — ${fmt(high)} ${t('thousand')}</div>`;

    document.getElementById('comparisonTable').innerHTML = `
        <table>
            <thead><tr><th>${t('tbl_method')}</th><th>${t('tbl_value')}</th><th>${t('tbl_weight')}</th></tr></thead>
            <tbody>
                <tr><td>${t('tbl_comparative')}</td><td>${fmt(comparativeValue)}</td><td>${(wC * 100).toFixed(0)}%</td></tr>
                <tr><td>${t('tbl_net_assets')}</td><td>${fmt(netAssetsValue)}</td><td>${(wA * 100).toFixed(0)}%</td></tr>
                <tr style="font-weight:700;color:#6c5ce7"><td>${t('tbl_weighted')}</td><td>${fmt(final)}</td><td>—</td></tr>
            </tbody>
        </table>`;

    renderFinalChart(comparativeValue, netAssetsValue, final);
}

function renderFinalChart(comp, net, final) {
    const ctx = document.getElementById('finalChart').getContext('2d');
    if (finalChart) finalChart.destroy();
    finalChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: [t('tbl_comparative'), t('tbl_net_assets'), t('tbl_weighted')],
            datasets: [{
                data: [comp, net, final],
                backgroundColor: ['rgba(108,92,231,0.7)', 'rgba(0,230,118,0.7)', 'rgba(255,215,64,0.8)'],
                borderRadius: 8,
            }]
        },
        options: {
            responsive: true,
            plugins: { legend: { display: false } },
            scales: {
                x: { ticks: { color: '#888' }, grid: { color: '#2a2a5a' } },
                y: { ticks: { color: '#888', callback: v => fmt(v) }, grid: { color: '#2a2a5a' } }
            }
        }
    });
}

// PDF generation
function generatePDF() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'mm', 'a4');

    const companyName = document.getElementById('companyName').value || 'Компания';
    const today = new Date().toLocaleDateString('ru-RU');

    // Cover
    doc.setFillColor(12, 12, 29);
    doc.rect(0, 0, 210, 297, 'F');

    doc.setTextColor(108, 92, 231);
    doc.setFontSize(28);
    doc.text(t('pdf_title'), 105, 80, { align: 'center' });

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.text(companyName, 105, 110, { align: 'center' });

    doc.setTextColor(150, 150, 150);
    doc.setFontSize(12);
    doc.text(`${t('pdf_date')}: ${today}`, 105, 130, { align: 'center' });
    doc.text(t('pdf_prepared'), 105, 140, { align: 'center' });

    // Page 2 - Summary
    doc.addPage();
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, 210, 297, 'F');

    doc.setTextColor(50, 50, 50);
    doc.setFontSize(18);
    doc.text(t('pdf_summary'), 20, 30);

    doc.setFontSize(11);
    doc.setTextColor(80, 80, 80);

    const wC = parseInt(document.getElementById('methodComparative').value);
    const wA = parseInt(document.getElementById('methodAssets').value);
    const rangePct = val('rangePercent');
    const final = comparativeValue * (wC / 100) + netAssetsValue * (wA / 100);
    const low = final * (1 - rangePct / 100);
    const high = final * (1 + rangePct / 100);

    const summaryData = [
        [t('tbl_comparative'), `${fmt(comparativeValue)} ${t('thousand')}`, `${wC}%`],
        [t('tbl_net_assets'), `${fmt(netAssetsValue)} ${t('thousand')}`, `${wA}%`],
        [t('tbl_weighted'), `${fmt(final)} ${t('thousand')}`, '—'],
    ];

    doc.autoTable({
        startY: 40,
        head: [[t('tbl_method'), t('tbl_value'), t('tbl_weight')]],
        body: summaryData,
        styles: { fontSize: 10, cellPadding: 4 },
        headStyles: { fillColor: [108, 92, 231], textColor: 255 },
    });

    let y = doc.lastAutoTable.finalY + 15;
    doc.setFontSize(12);
    doc.setTextColor(108, 92, 231);
    doc.text(`${t('result_range')}: ${fmt(low)} — ${fmt(high)} ${t('thousand')}`, 20, y);

    // Financials
    y += 20;
    doc.setTextColor(50, 50, 50);
    doc.setFontSize(16);
    doc.text(t('pdf_financials'), 20, y);

    const finData = [
        [t('lbl_revenue'), `${fmt(val('revenue'))} ${t('thousand')}`],
        ['EBITDA', `${fmt(val('ebitda'))} ${t('thousand')}`],
        [t('lbl_net_profit'), `${fmt(val('netProfit'))} ${t('thousand')}`],
        [t('lbl_book_value'), `${fmt(val('bookValue'))} ${t('thousand')}`],
        [t('lbl_total_assets'), `${fmt(val('totalAssets'))} ${t('thousand')}`],
        [t('lbl_total_liabilities'), `${fmt(val('totalLiabilities'))} ${t('thousand')}`],
    ];

    doc.autoTable({
        startY: y + 5,
        body: finData,
        styles: { fontSize: 10, cellPadding: 4 },
        alternateRowStyles: { fillColor: [245, 245, 250] },
    });

    // Disclaimer
    doc.addPage();
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, 210, 297, 'F');

    doc.setTextColor(50, 50, 50);
    doc.setFontSize(16);
    doc.text(t('pdf_conclusion'), 20, 30);

    doc.setFontSize(11);
    doc.setTextColor(80, 80, 80);
    const conclusionText = `${t('result_final')}: ${fmt(final)} ${t('thousand')} (${t('result_range')}: ${fmt(low)} — ${fmt(high)} ${t('thousand')})`;
    doc.text(conclusionText, 20, 45, { maxWidth: 170 });

    doc.setFontSize(9);
    doc.setTextColor(150, 150, 150);
    doc.text(t('pdf_disclaimer'), 20, 270, { maxWidth: 170 });

    doc.save(`BusinessVal_${companyName.replace(/\s+/g, '_')}_${today}.pdf`);
}

// Init
updateDerivedMetrics();
syncWeights();
