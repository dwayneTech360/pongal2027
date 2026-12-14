/**
 * Public Pongal Pot Locations Page Controller
 * Renders 1..251 Pongal Pots in a cinema-style seating arrangement with search & row info.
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

  function buildRows(totalPots, potsPerRow) {
    const rows = [];
    let current = 1;
    let rowIdx = 0;
    while (current <= totalPots) {
      const label = String.fromCharCode(65 + rowIdx); // A, B, C...
      const end = Math.min(totalPots, current + potsPerRow - 1);
      const nums = [];
      for (let n = current; n <= end; n += 1) {
        nums.push(n);
      }
      rows.push({ label, rowNumber: rowIdx + 1, nums });
      current = end + 1;
      rowIdx += 1;
    }
    return rows;
  }

  function updateSelectedPotInfo(num, potsPerRow, aisleAfter) {
    const infoMount = document.getElementById('selectedPotInfoMount');
    if (!infoMount) return;
    if (!num) {
      infoMount.innerHTML = '';
      return;
    }
    const lang = getLang();
    const rowIdx = Math.floor((num - 1) / potsPerRow);
    const posInRow = ((num - 1) % potsPerRow) + 1;
    const rowLabel = String.fromCharCode(65 + rowIdx);
    const wing = posInRow <= aisleAfter
      ? (lang === 'ta' ? 'இடது பகுதி' : 'Left Wing')
      : (lang === 'ta' ? 'வலது பகுதி' : 'Right Wing');

    infoMount.innerHTML = `
      <div class="alert alert-warning bg-opacity-25 border-warning-subtle d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <strong class="fs-6"><i class="bi bi-geo-alt-fill text-danger me-1"></i>${lang === 'ta' ? `பானை எண் #${num}` : `Pongal Pot #${num}`}</strong>
          <span class="ms-2 text-muted small">
            ${lang === 'ta' ? `வரிசை ${rowLabel} • இருக்கை ${posInRow} (${wing})` : `Row ${rowLabel} • Spot ${posInRow} (${wing})`}
          </span>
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
    const totalPots = Number(layout.totalPots) || 251;
    const potsPerRow = Number(layout.potsPerRow) || 16;
    const aisleAfter = Number(layout.aisleAfter) || 8;
    const rows = buildRows(totalPots, potsPerRow);

    const rowsHtml = rows
      .map((row) => {
        const seatsHtml = row.nums
          .map((num, idx) => {
            const aisleHtml = idx === aisleAfter ? `<span class="pot-aisle-gap" aria-hidden="true"></span>` : '';
            const isSel = selectedPotNum === num ? 'active highlighted' : '';
            return `${aisleHtml}<button type="button" class="pot-seat ${isSel}" data-pot-num="${num}" title="Pot #${num} (Row ${row.label})">${num}</button>`;
          })
          .join('');

        return `
          <div class="pot-row">
            <span class="pot-row-label">${escapeHtml(row.label)}</span>
            ${seatsHtml}
            <span class="pot-row-label">${escapeHtml(row.label)}</span>
          </div>
        `;
      })
      .join('');

    const gridMount = document.getElementById('potCinemaGridMount');
    if (gridMount) {
      gridMount.innerHTML = `<div class="pot-cinema-grid">${rowsHtml}</div>`;
      gridMount.querySelectorAll('[data-pot-num]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedPotNum = Number(btn.getAttribute('data-pot-num'));
          const inp = document.getElementById('potFinderInput');
          if (inp) inp.value = String(selectedPotNum);
          renderCinemaGrid();
        });
      });
    }

    updateSelectedPotInfo(selectedPotNum, potsPerRow, aisleAfter);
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
    const totalPots = Number(layout.totalPots) || 251;
    const stageText = pickBi(layout.stageLabel) || (lang === 'ta' ? 'கிழக்கு திசை & மேடை அமைவிடம்' : 'east direction & Stage Venue');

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
            <img src="${resolveUrl('assets/images/agm_side.png')}" alt="Arulmigu Devi Mutharamman Thirukkovil Side View" class="pot-map-bg">
            <div class="pot-cinema-content">
              <div class="pot-stage-arc">
                <i class="bi bi-sun-fill text-warning me-1"></i>${escapeHtml(stageText)}
              </div>
              <div class="d-md-none text-center small text-muted mb-2">
                <i class="bi bi-arrows-expand-horizontal me-1"></i>${lang === 'ta' ? 'முழு வரிசையைப் பார்க்க இடது/வலது நகர்த்தவும்' : 'Swipe left/right to view full row'}
              </div>
              <div class="pot-cinema-scroll text-center" id="potCinemaGridMount"></div>
              <div class="d-flex flex-wrap justify-content-center gap-3 mt-3 pt-2 border-top small text-muted">
                <span><span class="pot-seat d-inline-flex align-middle me-1" style="width:22px;height:22px;font-size:0.65rem;">1</span> ${lang === 'ta' ? `மொத்த பானைகள்: 1 – ${totalPots}` : `Total Pots: 1 – ${totalPots}`}</span>
                <span><span class="pot-seat active d-inline-flex align-middle me-1" style="width:22px;height:22px;font-size:0.65rem;">✓</span> ${lang === 'ta' ? 'தேர்ந்தெடுக்கப்பட்ட பானை' : 'Selected Pot'}</span>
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
      renderPotLocations();
      window.addEventListener('pongal:langchange', renderPotLocations);
    } catch (err) {
      showToast(err.message, 'danger');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
