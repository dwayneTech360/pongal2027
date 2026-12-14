/**
 * Public Events Schedule ("நிகழ்ச்சிகள்") Page Controller
 */
(function (global) {
  'use strict';

  const { escapeHtml } = global.PongalPortal.config;
  const { getLang, pickBi, applyTranslations } = global.PongalPortal.i18n;
  const { fetchTxtFile } = global.PongalPortal.store;
  const { renderPublicNavbar, renderPublicFooter, showToast } = global.PongalPortal.ui;

  let settingsData = null;
  let eventsData = null;

  function renderEvents() {
    if (!eventsData) return;
    const lang = getLang();
    renderPublicNavbar('events', settingsData);
    renderPublicFooter(settingsData);
    applyTranslations();

    const days = (eventsData && eventsData.days) || [];
    const pillsMount = document.getElementById('eventsDayPills');
    pillsMount.innerHTML =
      days
        .map(
          (d) => `
          <a href="#${escapeHtml(d.id)}" class="btn btn-sm btn-pongal-outline">
            <i class="bi bi-calendar-event me-1"></i>${escapeHtml(pickBi(d.title))}
          </a>`
        )
        .join('') +
      `<button type="button" class="btn btn-sm btn-pongal" id="printScheduleBtn">
         <i class="bi bi-printer me-1"></i>${lang === 'ta' ? 'அச்சிடு' : 'Print'}
       </button>`;

    document.getElementById('printScheduleBtn').addEventListener('click', () => window.print());

    const mount = document.getElementById('eventsScheduleMount');
    if (days.length === 0) {
      mount.innerHTML = `<div class="alert alert-light border">No events scheduled yet.</div>`;
      return;
    }

    mount.innerHTML = days
      .map((day) => {
        const itemsHtml = (day.items || [])
          .map((item) => {
            const highlights = Array.isArray(item.highlights) ? item.highlights : [];
            const highlightsHtml = highlights.length
              ? `
                <div class="mt-3 p-3 rounded-3 bg-warning bg-opacity-10 border border-warning-subtle">
                  ${item.subHeading?.ta ? `<div class="fw-bold text-warning-emphasis mb-2"><i class="bi bi-gift-fill me-1"></i>${escapeHtml(item.subHeading.ta)}</div>` : ''}
                  <ol class="mb-0 ps-3 d-flex flex-column gap-2">
                    ${highlights
                      .map(
                        (h) => `
                      <li>
                        <div class="fw-semibold text-dark">${escapeHtml(h.ta || '')}</div>
                        ${lang === 'en' && h.en ? `<div class="small text-muted">${escapeHtml(h.en)}</div>` : ''}
                      </li>`
                      )
                      .join('')}
                  </ol>
                </div>`
              : '';

            return `
              <div class="event-timeline-item">
                <div class="row g-2 align-items-start">
                  <div class="col-md-4 col-lg-3">
                    <span class="event-time-badge">
                      <i class="bi bi-clock me-1"></i>${escapeHtml(item.time?.ta || '')}
                    </span>
                    ${lang === 'en' && item.time?.en ? `<div class="small text-muted mt-1 ps-1">${escapeHtml(item.time.en)}</div>` : ''}
                  </div>
                  <div class="col-md-8 col-lg-9">
                    <div class="fw-bold fs-6 text-dark">${escapeHtml(item.title?.ta || '')}</div>
                    ${lang === 'en' && item.title?.en ? `<div class="small text-muted">${escapeHtml(item.title.en)}</div>` : ''}
                    ${highlightsHtml}
                  </div>
                </div>
              </div>
            `;
          })
          .join('');

        return `
          <section id="${escapeHtml(day.id)}" class="festival-card mb-4">
            <div class="festival-card-top-accent"></div>
            <div class="p-3 p-md-4">
              <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 pb-3 mb-3 border-bottom">
                <div>
                  <h2 class="font-display fw-bold mb-1 text-warning-emphasis">${escapeHtml(day.title?.ta || '')}</h2>
                  <div class="fw-semibold text-success fs-5">${escapeHtml(day.dateLabel?.ta || '')}</div>
                  ${lang === 'en' && day.dateLabel?.en ? `<div class="small text-muted">${escapeHtml(day.title?.en || '')} — ${escapeHtml(day.dateLabel.en)}</div>` : ''}
                </div>
                <span class="badge rounded-pill text-bg-light border px-3 py-2">
                  <i class="bi bi-calendar2-check text-success me-1"></i>${(day.items || []).length} ${lang === 'ta' ? 'நிகழ்வுகள்' : 'Programs'}
                </span>
              </div>
              <div class="d-flex flex-column gap-3">${itemsHtml}</div>
            </div>
          </section>
        `;
      })
      .join('');
  }

  async function init() {
    try {
      const [settings, events] = await Promise.all([
        fetchTxtFile('settings'),
        fetchTxtFile('events')
      ]);
      settingsData = settings;
      eventsData = events;
      renderEvents();
      window.addEventListener('pongal:langchange', renderEvents);
    } catch (err) {
      showToast(err.message, 'danger');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
