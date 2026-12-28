/**
 * Public Pongal Pot Locations Page Controller
 * Renders the 1..237 architectural seating arrangement matching the temple layout diagram.
 */
(function (global) {
  'use strict';

  const { escapeHtml, resolveUrl } = global.PongalPortal.config;
  const { getLang, pickBi, t, applyTranslations } = global.PongalPortal.i18n;
  const { fetchTxtFile } = global.PongalPortal.store;
  const { renderPublicNavbar, renderPublicFooter, showToast } = global.PongalPortal.ui;

  let settingsData = null;
  let potData = null;
  let selectedPotNum = null;
  let potLookup = new Map();

  function buildPotLookup(rows) {
    const map = new Map();
    (rows || []).forEach((r) => {
      (r.left || []).forEach((num, idx) => {
        map.set(num, { row: r.row, wing: 'left', indexInWing: idx + 1 });
      });
      (r.right || []).forEach((num, idx) => {
        map.set(num, { row: r.row, wing: 'right', indexInWing: idx + 1 });
      });
    });
    return map;
  }

  function updateSelectedPotInfo(num) {
    const infoMount = document.getElementById('selectedPotInfoMount');
    if (!infoMount) return;
    if (!num) {
      infoMount.innerHTML = '';
      return;
    }
    const lang = getLang();
    const meta = potLookup.get(num);
    const rowLabel = meta ? meta.row : '-';
    const wingLabel = meta
      ? (meta.wing === 'left'
          ? (lang === 'ta' ? 'இடது பகுதி' : 'Left Section')
          : (lang === 'ta' ? 'வலது பகுதி' : 'Right Section'))
      : '';

    infoMount.innerHTML = `
      <div class="alert alert-warning bg-opacity-25 border-warning-subtle d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <strong class="fs-6"><i class="bi bi-geo-alt-fill text-danger me-1"></i>${lang === 'ta' ? `பானை எண் #${num}` : `Pongal Pot #${num}`}</strong>
          ${meta ? `<span class="ms-2 text-muted small">${lang === 'ta' ? `வரிசை ${rowLabel} (${wingLabel})` : `Row ${rowLabel} (${wingLabel})`}</span>` : ''}
        </div>
        <button type="button" class="btn btn-sm btn-outline-secondary py-0" id="clearPotSelectionBtn">${lang === 'ta' ? 'அழி' : 'Clear'}</button>
      </div>
    `;
    document.getElementById('clearPotSelectionBtn').addEventListener('click', () => {
      selectedPotNum = null;
      const inp = document.getElementById('potFinderInput');
      if (inp) inp.value = '';
      renderCinemaGrid();
    });
  }

  function renderCinemaGrid() {
    if (!potData) return;
    const lang = getLang();
    const layout = potData.layout || {};
    const leftCols = Number(layout.leftCols) || 10;
    const rows = layout.rows || [];
    const stageText = pickBi(layout.stageLabel) || (lang === 'ta' ? 'கலையரங்கம்' : 'Kalaiyarangam (Stage)');
    const templeText = pickBi(layout.templeLabel) || (lang === 'ta' ? 'முத்தாரம்மன் திருக்கோயில்' : 'Mutharamman Thirukkovil');
    const templeSpan = layout.templeSpan || { startRow: 8, endRow: 11, startColAfterRight: 3 };

    const cellsHtml = [];

    // Row 1 of CSS grid: Stage ("கலையரங்கம்") centered over the aisle
    cellsHtml.push(`
      <div class="pot-stage-box" style="grid-row: 1; grid-column: 8 / 16;">
        <i class="bi bi-stars text-warning-emphasis me-1"></i>${escapeHtml(stageText)}
      </div>
    `);

    // Rows 2..17 of CSS grid: Pots 1..237
    rows.forEach((r) => {
      const gridRow = r.row + 1;
      const leftArr = r.left || [];
      const leftStartCol = leftCols - leftArr.length + 1;
      leftArr.forEach((num, idx) => {
        const col = leftStartCol + idx;
        const isSel = selectedPotNum === num ? 'active highlighted' : '';
        cellsHtml.push(
          `<button type="button" class="pot-seat ${isSel}" style="grid-row: ${gridRow}; grid-column: ${col};" data-pot-num="${num}" title="Pot #${num} (Row ${r.row})">${num}</button>`
        );
      });

      const rightArr = r.right || [];
      const rightStartCol = leftCols + 2; // col 11 is aisle
      rightArr.forEach((num, idx) => {
        const col = rightStartCol + idx;
        const isSel = selectedPotNum === num ? 'active highlighted' : '';
        cellsHtml.push(
          `<button type="button" class="pot-seat ${isSel}" style="grid-row: ${gridRow}; grid-column: ${col};" data-pot-num="${num}" title="Pot #${num} (Row ${r.row})">${num}</button>`
        );
      });
    });

    // Temple merged block ("முத்தாரம்மன் திருக்கோயில்") spanning rows 8..11 on right wing
    const tRowStart = (templeSpan.startRow || 8) + 1;
    const tRowEnd = (templeSpan.endRow || 11) + 2;
    const tColStart = leftCols + 2 + (templeSpan.startColAfterRight || 3);
    cellsHtml.push(`
      <div class="pot-temple-box" style="grid-row: ${tRowStart} / ${tRowEnd}; grid-column: ${tColStart} / -1;">
        <img src="${resolveUrl('assets/images/agm_front1.jpg')}" alt="Mutharamman Thirukkovil" class="pot-temple-box-bg" decoding="async">
        <span class="pot-temple-box-label">${escapeHtml(templeText)}</span>
      </div>
    `);

    const gridMount = document.getElementById('potCinemaGridMount');
    if (gridMount) {
      gridMount.innerHTML = `<div class="pot-arch-grid">${cellsHtml.join('')}</div>`;
      gridMount.querySelectorAll('[data-pot-num]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedPotNum = Number(btn.getAttribute('data-pot-num'));
          const inp = document.getElementById('potFinderInput');
          if (inp) inp.value = String(selectedPotNum);
          renderCinemaGrid();
        });
      });
    }

    updateSelectedPotInfo(selectedPotNum);
    if (selectedPotNum && gridMount) {
      const targetBtn = gridMount.querySelector(`[data-pot-num="${selectedPotNum}"]`);
      if (targetBtn) {
        targetBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }
  }

  function renderPotLocations() {
    if (!potData) return;
    const lang = getLang();
    renderPublicNavbar('pot_locations', settingsData);
    renderPublicFooter(settingsData);
    applyTranslations();

    const headingEl = document.getElementById('potMapHeading');
    if (headingEl) {
      headingEl.textContent = (potData.title && potData.title[lang]) || t('pot_map_heading');
    }

    const subEl = document.getElementById('potMapSubtitle');
    if (subEl) {
      subEl.textContent = pickBi(potData.subtitle);
    }

    const layout = potData.layout || {};
    const totalPots = Number(layout.totalPots) || 237;

    const mount = document.getElementById('potLocationsMount');
    mount.innerHTML = `
      <div class="festival-card mb-4">
        <div class="festival-card-top-accent"></div>
        <div class="p-3 p-md-4">
          <div class="row g-3 align-items-center mb-3">
            <div class="col-md-7">
              <h3 class="font-display fw-bold mb-1">${escapeHtml((potData.title && potData.title[lang]) || t('pot_map_heading'))}</h3>
              <div class="small text-secondary">
                <i class="bi bi-geo-alt-fill text-danger me-1"></i>${escapeHtml(pickBi(potData.venue))}
                <span class="mx-2">•</span>
                <span class="text-success fw-semibold">${escapeHtml(pickBi(potData.eventDate))}</span>
              </div>
            </div>
            <div class="col-md-5">
              <div class="input-group">
                <span class="input-group-text bg-white"><i class="bi bi-search"></i></span>
                <input type="number" min="1" max="${totalPots}" class="form-control" id="potFinderInput" placeholder="${lang === 'ta' ? `பானை எண் தேடுக (1 - ${totalPots})` : `Find Pot Number (1 - ${totalPots})...`}">
              </div>
            </div>
          </div>

          <div id="selectedPotInfoMount"></div>

          <div class="p-3 rounded-3 border pot-cinema-wrapper">
            <img src="${resolveUrl('assets/images/agm_side.jpg')}" alt="Arulmigu Devi Mutharamman Thirukkovil Side View" class="pot-map-bg" decoding="async">
            <div class="pot-cinema-content">
              <div class="d-lg-none text-center small text-muted mb-2">
                <i class="bi bi-arrows-expand-horizontal me-1"></i>${lang === 'ta' ? 'முழு அமைப்பைப் பார்க்க இடது/வலது நகர்த்தவும்' : 'Swipe left/right to view full map'}
              </div>
              <div class="pot-cinema-scroll text-center" id="potCinemaGridMount"></div>
              <div class="d-flex flex-wrap justify-content-center gap-3 mt-3 pt-2 border-top small text-muted">
                <span><span class="pot-seat d-inline-flex align-middle me-1" style="width:24px;height:22px;font-size:0.65rem;">1</span> ${lang === 'ta' ? `மொத்த பானைகள்: 1 – ${totalPots}` : `Total Pots: 1 – ${totalPots}`}</span>
                <span><span class="pot-seat active d-inline-flex align-middle me-1" style="width:24px;height:22px;font-size:0.65rem;">✓</span> ${lang === 'ta' ? 'தேர்ந்தெடுக்கப்பட்ட பானை' : 'Selected Pot'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    const finder = document.getElementById('potFinderInput');
    if (selectedPotNum) finder.value = String(selectedPotNum);
    finder.addEventListener('input', () => {
      const val = Number(finder.value);
      if (val >= 1 && val <= totalPots) {
        selectedPotNum = val;
      } else {
        selectedPotNum = null;
      }
      renderCinemaGrid();
    });

    renderCinemaGrid();
  }

  async function init() {
    try {
      const [settings, pots] = await Promise.all([
        fetchTxtFile('settings'),
        fetchTxtFile('potLocations')
      ]);
      settingsData = settings;
      potData = pots;
      potLookup = buildPotLookup((pots.layout && pots.layout.rows) || []);
      const params = new URLSearchParams(window.location.search);
      const urlPot = Number(params.get('pot'));
      const totalPots = Number(pots.layout && pots.layout.totalPots) || 237;
      if (urlPot >= 1 && urlPot <= totalPots) {
        selectedPotNum = urlPot;
      }
      renderPotLocations();
      window.addEventListener('pongal:langchange', renderPotLocations);
    } catch (err) {
      showToast(err.message, 'danger');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
