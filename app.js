/* SecondSight Caregiver — Interactive Web Demo Engine */
(() => {
  'use strict';

  const DEMO_POLYLINE = [
    [10.7575, 106.6666], // Trường PTNK Nguyễn Chí Thanh
    [10.7579, 106.6685],
    [10.7585, 106.6708],
    [10.7594, 106.6735],
    [10.7604, 106.6762],
    [10.7613, 106.6789],
    [10.7621, 106.6808],
    [10.7626, 106.6822], // ĐH Khoa học Tự nhiên
  ];

  const CURATED_PLACES = [
    {
      name: 'Trường Phổ thông Năng khiếu (ĐHQG-HCM)',
      address: '153 Nguyễn Chí Thanh, Phường 9, Quận 5, TP.HCM',
      lat: 10.7575,
      lng: 106.6666,
    },
    {
      name: 'Bệnh viện Chợ Rẫy',
      address: '201B Nguyễn Chí Thanh, Phường 12, Quận 5, TP.HCM',
      lat: 10.7578,
      lng: 106.6596,
    },
    {
      name: 'Trạm xe buýt ĐH Khoa học Tự nhiên',
      address: '227 Nguyễn Văn Cừ, Phường 4, Quận 5, TP.HCM',
      lat: 10.7626,
      lng: 106.6822,
    },
    {
      name: 'Chợ Bến Thành',
      address: 'Đường Lê Lợi, Phường Bến Thành, Quận 1, TP.HCM',
      lat: 10.7725,
      lng: 106.6980,
    },
    {
      name: 'Công viên Tao Đàn',
      address: '55C Nguyễn Thị Minh Khai, Quận 1, TP.HCM',
      lat: 10.7746,
      lng: 106.6924,
    },
  ];

  const QUICK_REPLIES = [
    'Đường phía trước thoáng, đi thẳng 5 mét.',
    'Dừng lại chờ chút, còn xe đang đi ngang.',
    'Bước chếch sang phải, bên trái có xe đậu.',
    'Đúng trạm xe buýt cần tìm rồi.',
    'Đèn đi bộ đang đỏ, hãy chờ đèn xanh.',
  ];

  const DEMO_STEPS = [
    'Đi thẳng theo vỉa hè đường Nguyễn Chí Thanh',
    'Rẽ trái vào đường Nguyễn Văn Cừ tại ngã tư có đèn tín hiệu',
    'Tiếp tục 180 mét tới Trạm xe buýt ĐH Khoa học Tự nhiên',
    'Đã đến điểm đích an toàn',
  ];

  const state = {
    activeTab: 'journey',
    phoneFrame: true,
    simulationMode: true,
    walkingActive: true,
    audibleAlerts: true,
    liveConnected: false,
    caregiverName: 'Người thân',
    wearerName: 'Hải Đăng',
    wearerPhone: '0901234567',
    relayEndpoint: 'http://192.168.1.50:8787',
    glassEndpoint: 'http://secondsight.local:8765',
    token: 'ss-demo-' + Math.random().toString(36).slice(2, 14) + Math.random().toString(36).slice(2, 14),
    navigationState: 'navigating', // 'navigating' | 'idle'
    simCursor: 2,
    routePoints: [...DEMO_POLYLINE],
    destination: CURATED_PLACES[2],
    blockedPoints: [[10.7598, 106.6748]],
    gpsAccuracyM: 3.8,
    health: {
      battery: 84,
      cpuTemp: 61.8,
      yoloFps: 18.4,
      heading: 72,
      pitch: 1.4,
      roll: -0.8,
      cameraOk: true,
      lidarOk: true,
      stm32Ok: true,
      stm32Calibrated: true,
      updatedAt: new Date(),
    },
    activeSos: null,
    assistRequests: [
      {
        id: 'demo-bus-initial',
        question:
          'OCR đọc bị chói nắng. Nhờ xem giúp biển trạm xe buýt phía trước có tuyến số 08 không và lối lên có vướng xe máy không?',
        contextNote: 'Khoảng cách ToF gần nhất: 2.3 m · Hướng nhìn 72° Đông Bắc',
        sceneKind: 'bus_stop',
        tofMinM: 2.3,
        detections: [
          { label: 'sign (biển báo)', distanceM: 3.1, rect: [56, 14, 28, 30], hazard: false },
          { label: 'curb_obstacle (xe đậu)', distanceM: 2.3, rect: [10, 46, 34, 38], hazard: true },
        ],
        status: 'pending',
        replyText: null,
        repliedBy: null,
        createdAt: new Date(Date.now() - 45 * 1000),
      },
    ],
    recentDestinations: [],
    safetyEvents: [
      {
        severity: 'info',
        title: 'Né cục bộ vật cản vỉa hè (Cấp độ 1)',
        detail: 'Phát hiện xe máy dựng lấn vỉa hè cách 2.4 m — kính hướng dẫn bước chếch sang phải.',
        time: new Date(Date.now() - 120 * 1000),
      },
      {
        severity: 'info',
        title: 'Đã bắt đầu hành trình có kính đồng hành',
        detail: 'Kiểm tra loa kính + điện thoại đạt chuẩn. Đang chia sẻ vị trí theo phiên dẫn đường.',
        time: new Date(Date.now() - 240 * 1000),
      },
    ],
    searchResults: [...CURATED_PLACES],
  };

  // ─── Leaflet Map Setup ───────────────────────────────────────────
  let map = null;
  let routePolyline = null;
  let wearerMarker = null;
  let destMarker = null;
  let blockedLayer = null;
  let ws = null;
  let walkTimer = null;

  function haversineMeters(a, b) {
    const R = 6371000;
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(b[0] - a[0]);
    const dLon = toRad(b[1] - a[1]);
    const lat1 = toRad(a[0]);
    const lat2 = toRad(b[0]);
    const h =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  function bearingDeg(a, b) {
    const toRad = (d) => (d * Math.PI) / 180;
    const dLon = toRad(b[1] - a[1]);
    const y = Math.sin(dLon) * Math.cos(toRad(b[0]));
    const x =
      Math.cos(toRad(a[0])) * Math.sin(toRad(b[0])) -
      Math.sin(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.cos(dLon);
    return Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360);
  }

  function formatRelTime(date) {
    const sec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
    if (sec < 10) return 'Vừa xong';
    if (sec < 60) return `${sec} giây trước`;
    const min = Math.floor(sec / 60);
    if (min < 60) return `${min} phút trước`;
    return `${Math.floor(min / 60)} giờ trước`;
  }

  function formatClock(date) {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.add('hidden'), 3200);
  }

  function speakVietnamese(text, showInEarphone = false) {
    if (showInEarphone) {
      const box = document.getElementById('earphoneText');
      if (box) box.textContent = `"${text}"`;
    }
    if (!state.audibleAlerts || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'vi-VN';
      utter.rate = 1.0;
      window.speechSynthesis.speak(utter);
    } catch (_) {}
  }

  function initMap() {
    if (typeof L === 'undefined') return;
    const mount = document.getElementById('leafletMap');
    if (!mount) return;

    map = L.map(mount, {
      zoomControl: false,
      attributionControl: true,
      doubleClickZoom: false,
    }).setView(state.routePoints[state.simCursor], 15);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);

    blockedLayer = L.layerGroup().addTo(map);

    map.on('dblclick', (ev) => {
      const { lat, lng } = ev.latlng;
      sendDestinationSuggestion({
        name: `Điểm ghim (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
        address: 'Chọn trực tiếp trên bản đồ',
        lat,
        lng,
      });
    });

    updateMapLayers();
  }

  function updateMapLayers() {
    if (!map || typeof L === 'undefined') return;
    const pos = state.routePoints[state.simCursor] || state.routePoints[0];

    if (routePolyline) map.removeLayer(routePolyline);
    routePolyline = L.polyline(state.routePoints, {
      color: '#0f766e',
      weight: 5,
      opacity: 0.92,
    }).addTo(map);

    blockedLayer.clearLayers();
    state.blockedPoints.forEach((pt) => {
      const icon = L.divIcon({
        className: '',
        iconSize: [32, 32],
        iconAnchor: [16, 16],
        html: `<div style="width:32px;height:32px;border-radius:50%;background:#d97706;border:2.5px solid #fff;display:grid;place-items:center;color:#fff;font-size:14px;box-shadow:0 4px 10px rgba(0,0,0,.22)" title="Vỉa hè bị chặn (path_blocked)">!</div>`,
      });
      L.marker(pt, { icon }).addTo(blockedLayer);
    });

    const destIcon = L.divIcon({
      className: '',
      iconSize: [34, 34],
      iconAnchor: [17, 17],
      html: `<div style="width:34px;height:34px;border-radius:50%;background:#0f172a;border:2.5px solid #fff;display:grid;place-items:center;color:#fff;font-size:14px;box-shadow:0 4px 10px rgba(0,0,0,.25)">⚑</div>`,
    });
    if (destMarker) map.removeLayer(destMarker);
    destMarker = L.marker([state.destination.lat, state.destination.lng], { icon: destIcon }).addTo(map);

    const wearerIcon = L.divIcon({
      className: '',
      iconSize: [42, 42],
      iconAnchor: [21, 21],
      html: `<div style="width:42px;height:42px;border-radius:50%;background:rgba(15,118,110,.22);display:grid;place-items:center;"><div style="width:28px;height:28px;border-radius:50%;background:#0f766e;border:3px solid #fff;display:grid;place-items:center;color:#fff;font-size:13px;font-weight:700;box-shadow:0 4px 12px rgba(15,118,110,.4)">●</div></div>`,
    });
    if (wearerMarker) {
      wearerMarker.setLatLng(pos);
    } else {
      wearerMarker = L.marker(pos, { icon: wearerIcon }).addTo(map);
    }
  }

  // ─── Daylight Street Scene SVG Renderer ──────────────────────────
  function renderSceneMarkup(sceneKind, detections = [], tofMinM = null, capturedAt = new Date(), imageBase64 = null) {
    const timeStr = formatClock(capturedAt);
    const tofHtml = tofMinM != null
      ? `<span class="scene-chip-light" style="color:${tofMinM < 2.2 ? '#dc2626' : '#0f172a'}">Vật gần nhất ${tofMinM.toFixed(1)} m</span>`
      : '';

    if (imageBase64) {
      const src = imageBase64.startsWith('data:') ? imageBase64 : `data:image/jpeg;base64,${imageBase64}`;
      return `
        <img src="${src}" alt="Ảnh chụp từ camera kính" style="width:100%;height:100%;object-fit:cover;display:block" />
        <div class="scene-hud-top">
          <span class="scene-chip-dark">Ảnh kính · ${timeStr}</span>
          ${tofHtml}
        </div>
      `;
    }

    let sceneExtra = '';
    if (sceneKind === 'crosswalk') {
      sceneExtra = `
        <rect x="65" y="148" width="38" height="22" rx="3" fill="#ffffff" opacity="0.92"/>
        <rect x="122" y="148" width="38" height="22" rx="3" fill="#ffffff" opacity="0.92"/>
        <rect x="179" y="148" width="38" height="22" rx="3" fill="#ffffff" opacity="0.92"/>
        <rect x="236" y="148" width="38" height="22" rx="3" fill="#ffffff" opacity="0.92"/>
        <rect x="306" y="34" width="22" height="54" rx="5" fill="#1e293b"/>
        <circle cx="317" cy="48" r="6" fill="#ef4444"/>
        <circle cx="317" cy="72" r="6" fill="#334155"/>
      `;
    } else if (sceneKind === 'construction') {
      sceneExtra = `
        <rect x="96" y="72" width="210" height="86" rx="8" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
        <path d="M114 82 L100 120 M154 82 L140 120 M194 82 L180 120 M234 82 L220 120 M274 82 L260 120" stroke="#d97706" stroke-width="8" stroke-linecap="round"/>
      `;
    } else {
      sceneExtra = `
        <line x1="278" y1="40" x2="278" y2="162" stroke="#475569" stroke-width="5"/>
        <rect x="242" y="34" width="72" height="44" rx="7" fill="#0369a1"/>
        <rect x="253" y="45" width="50" height="16" rx="4" fill="#ffffff"/>
        <text x="278" y="57" text-anchor="middle" font-size="10" font-weight="700" fill="#0369a1">BUS 08</text>
      `;
    }

    const boxesHtml = detections
      .map((d) => {
        const [x, y, w, h] = d.rect;
        const color = d.hazard ? '#b45309' : '#0f766e';
        const dist = d.distanceM != null ? ` · ${d.distanceM.toFixed(1)}m` : '';
        const alignRight = x + w > 82 ? 'right:4px;left:auto;' : 'left:4px;';
        const alignBottom = y < 20 ? 'bottom:4px;top:auto;' : 'top:4px;';
        return `
          <div style="position:absolute;left:${x}%;top:${y}%;width:${w}%;height:${h}%;border:2px solid ${color};border-radius:8px;background:${d.hazard ? 'rgba(180,83,9,.09)' : 'rgba(15,118,110,.09)'};pointer-events:none;">
            <span style="position:absolute;${alignRight}${alignBottom}padding:2px 6px;border-radius:6px;background:rgba(255,255,255,.94);color:${color};font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 1px 4px rgba(15,23,42,.12);">${escapeHtml(d.label)}${dist}</span>
          </div>
        `;
      })
      .join('');

    return `
      <svg viewBox="0 0 400 205" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#cde5f5"/>
            <stop offset="100%" stop-color="#eaf3f8"/>
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="400" height="92" fill="url(#skyGrad)"/>
        <rect x="0" y="52" width="128" height="42" fill="#d5dee6"/>
        <rect x="260" y="44" width="140" height="50" fill="#cad6e0"/>
        <rect x="0" y="92" width="400" height="113" fill="#bdc7d1"/>
        <polygon points="224,92 400,92 400,205 168,205" fill="#e2e7ec"/>
        <polygon points="288,96 308,96 346,205 296,205" fill="#eab308"/>
        ${sceneExtra}
      </svg>
      ${boxesHtml}
      <div class="scene-hud-top">
        <span class="scene-chip-dark">Ảnh mô phỏng · ${timeStr}</span>
        ${tofHtml}
      </div>
    `;
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  }

  // ─── Render Functions ────────────────────────────────────────────
  function isPrivacySharingActive() {
    return state.navigationState === 'navigating' || Boolean(state.activeSos);
  }

  function renderAll() {
    renderHeaderAndNav();
    renderJourneyTab();
    renderAssistTab();
    renderDiagnosticsTab();
    renderPairingTab();
    renderSimPanelLabels();
  }

  function renderHeaderAndNav() {
    const sosActive = Boolean(state.activeSos);
    const pendingCount = state.assistRequests.filter((r) => r.status === 'pending').length;

    document.getElementById('appIconBox').classList.toggle('is-sos', sosActive);
    document.getElementById('btnHeaderSos').classList.toggle('hidden', !sosActive);
    document.getElementById('btnHeaderDemo').classList.toggle('hidden', sosActive || !state.simulationMode);
    document.getElementById('navSosDot').classList.toggle('hidden', !sosActive);

    const badge = document.getElementById('navAssistBadge');
    badge.textContent = String(pendingCount);
    badge.classList.toggle('hidden', pendingCount === 0);

    const dot = document.getElementById('statusDot');
    dot.className = 'status-dot ' + (state.simulationMode ? 'is-demo' : state.liveConnected ? '' : 'is-offline');
    document.getElementById('headerSubtitle').textContent =
      `${state.wearerName} · ${state.simulationMode ? 'Mô phỏng' : state.liveConnected ? 'Trực tuyến' : 'Ngoại tuyến'}`;

    const telHref = `tel:${state.wearerPhone.replace(/\s+/g, '')}`;
    document.getElementById('fabCallWearer').href = telHref;
    document.getElementById('btnSosCall').href = telHref;
    document.getElementById('btnPrivacyCall').href = telHref;
    document.getElementById('btnPrivacyCall').textContent = `Gọi ${state.wearerName}`;
  }

  function renderJourneyTab() {
    const sharing = isPrivacySharingActive();
    const mapWrap = document.getElementById('liveMapContainer');
    const privacyWrap = document.getElementById('privacyCurtainWrap');
    mapWrap.classList.toggle('hidden', !sharing);
    privacyWrap.classList.toggle('hidden', sharing);

    document.getElementById('privacyCopy').textContent =
      `${state.wearerName} hiện đang ở trạng thái nghỉ. Để tôn trọng quyền tự chủ, vị trí GPS chỉ hiển thị khi đang bật dẫn đường hoặc có tín hiệu khẩn cấp SOS.`;

    // SOS Banner
    const sosWrap = document.getElementById('sosBannerWrap');
    if (state.activeSos) {
      sosWrap.classList.remove('hidden');
      document.getElementById('sosTimeText').textContent = formatRelTime(state.activeSos.createdAt);
      document.getElementById('sosMessageText').textContent = state.activeSos.message;
      document.getElementById('sosMetaText').textContent =
        `Sai số GPS ±${state.activeSos.accuracyM.toFixed(1)} m · Pin kính ${state.health.battery}%`;
      document.getElementById('sosSceneBox').innerHTML = renderSceneMarkup(
        'sos_street',
        [],
        null,
        state.activeSos.createdAt,
        state.activeSos.imageBase64,
      );
    } else {
      sosWrap.classList.add('hidden');
    }

    // Unread Assist Callout
    const pending = state.assistRequests.filter((r) => r.status === 'pending');
    const banner = document.getElementById('unreadAssistBanner');
    if (pending.length > 0) {
      banner.classList.remove('hidden');
      document.getElementById('unreadAssistTitle').textContent =
        `${state.wearerName} gửi ${pending.length} ảnh nhờ xem giúp`;
      document.getElementById('unreadAssistSnippet').textContent = pending[0].question;
    } else {
      banner.classList.add('hidden');
    }

    // Distance & Step
    const pos = state.routePoints[state.simCursor] || state.routePoints[0];
    const remainingM = Math.round(haversineMeters(pos, [state.destination.lat, state.destination.lng]));
    const etaMin = Math.max(1, Math.ceil(remainingM / 75));
    document.getElementById('mapStatusText').textContent =
      `Đang đi bộ · Còn ${remainingM} m (~${etaMin} phút)`;
    document.getElementById('journeyDestName').textContent = state.destination.name;
    const stepIdx = Math.min(DEMO_STEPS.length - 1, Math.floor((state.simCursor / Math.max(1, state.routePoints.length - 1)) * (DEMO_STEPS.length - 1)));
    document.getElementById('journeyStepText').textContent = sharing
      ? DEMO_STEPS[stepIdx]
      : `Đang chờ ${state.wearerName} bắt đầu hành trình mới`;

    document.getElementById('inlineGps').textContent = `±${state.gpsAccuracyM.toFixed(1)} m`;
    document.getElementById('inlineHeading').textContent = `${state.health.heading}°`;
    document.getElementById('inlineBattery').textContent = `${state.health.battery}%`;

    // Place List
    const listEl = document.getElementById('placeList');
    listEl.innerHTML = state.searchResults
      .slice(0, 4)
      .map(
        (p, idx) => `
      <li class="place-item">
        <span class="place-pin" aria-hidden="true">⌖</span>
        <div class="place-info">
          <strong class="truncate">${escapeHtml(p.name)}</strong>
          <span class="truncate">${escapeHtml(p.address)}</span>
        </div>
        <button type="button" class="btn-tonal" data-place-idx="${idx}">Gửi</button>
      </li>
    `,
      )
      .join('');

    listEl.querySelectorAll('[data-place-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-place-idx'));
        const place = state.searchResults[idx];
        if (place) sendDestinationSuggestion(place);
      });
    });

    // Recent Destinations
    const recentBox = document.getElementById('recentDestinationsBox');
    const recentList = document.getElementById('recentDestinationsList');
    if (state.recentDestinations.length > 0) {
      recentBox.classList.remove('hidden');
      recentList.innerHTML = state.recentDestinations
        .slice(0, 3)
        .map(
          (d) => `
        <li class="recent-dest-item">
          <span class="truncate">${escapeHtml(d.name)}</span>
          <strong class="${d.status === 'accepted' ? 'text-ok' : 'text-warning'}">
            ${d.status === 'accepted' ? 'Đã xác nhận' : 'Đang chờ...'}
          </strong>
        </li>
      `,
        )
        .join('');
    } else {
      recentBox.classList.add('hidden');
    }

    if (sharing && map) {
      setTimeout(() => map.invalidateSize(), 60);
      updateMapLayers();
    }
  }

  function renderAssistTab() {
    const container = document.getElementById('assistList');
    if (state.assistRequests.length === 0) {
      container.innerHTML = `<article class="card privacy-card"><h2>Chưa có yêu cầu xem ảnh</h2><p>Khi người đeo kính gửi ảnh hỏi, ảnh sẽ xuất hiện ngay tại đây.</p></article>`;
      return;
    }

    container.innerHTML = state.assistRequests
      .map((req) => {
        const pending = req.status === 'pending';
        const replySection = !pending
          ? `
          <div class="reply-bubble">
            <strong>Đã phát qua tai nghe (${escapeHtml(req.repliedBy || state.caregiverName)})</strong>
            <p>"${escapeHtml(req.replyText)}"</p>
          </div>
        `
          : `
          <span class="small-label">Trả lời nhanh 1 chạm</span>
          <div class="quick-chips">
            ${QUICK_REPLIES.map(
              (preset) => `<button type="button" class="quick-chip" data-quick-req="${req.id}" data-quick-text="${escapeHtml(preset)}">${escapeHtml(preset)}</button>`,
            ).join('')}
          </div>
          <form class="input-with-btn" data-reply-form="${req.id}">
            <input type="text" class="field" placeholder="Nhập hoặc bấm mic nói lời chỉ dẫn..." aria-label="Nội dung trả lời" />
            <button type="button" class="icon-btn-muted" data-mic-req="${req.id}" title="Nói tiếng Việt để nhập">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>
            </button>
            <button type="submit" class="icon-btn-primary" aria-label="Gửi câu trả lời">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
            </button>
          </form>
        `;

        return `
        <article class="card" style="${pending ? 'border-color:rgba(15,118,110,.45)' : ''}">
          <div class="row-between">
            <span class="status-badge ${pending ? 'is-pending' : 'is-replied'}">
              ${pending ? '● Cần hỗ trợ' : '✓ Đã phản hồi'}
            </span>
            <span class="meta-text">${formatRelTime(req.createdAt)}</span>
          </div>
          <div class="scene-box">
            ${renderSceneMarkup(req.sceneKind, req.detections, req.tofMinM, req.createdAt, req.imageBase64)}
          </div>
          <div class="question-bubble">
            <p>${escapeHtml(req.question)}</p>
            ${req.contextNote ? `<small>${escapeHtml(req.contextNote)}</small>` : ''}
          </div>
          ${replySection}
        </article>
      `;
      })
      .join('');

    container.querySelectorAll('[data-quick-req]').forEach((btn) => {
      btn.addEventListener('click', () => {
        replyToAssist(btn.getAttribute('data-quick-req'), btn.getAttribute('data-quick-text'));
      });
    });

    container.querySelectorAll('[data-reply-form]').forEach((form) => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = form.querySelector('input');
        const id = form.getAttribute('data-reply-form');
        if (input && input.value.trim()) {
          replyToAssist(id, input.value.trim());
        }
      });
    });

    container.querySelectorAll('[data-mic-req]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const form = btn.closest('form');
        const input = form ? form.querySelector('input') : null;
        startVoiceDictation(btn, input);
      });
    });
  }

  function renderDiagnosticsTab() {
    const h = state.health;
    const thermalWarn = h.cpuTemp >= 75;
    const fallWarn = Math.abs(h.pitch) > 40 || Math.abs(h.roll) > 40;
    const allGood = h.cameraOk && h.lidarOk && h.stm32Ok && !thermalWarn && !fallWarn;

    const card = document.getElementById('healthSummaryCard');
    card.style.background = allGood ? 'var(--surface)' : 'var(--warning-soft)';
    card.style.borderColor = allGood ? 'var(--border)' : 'var(--warning-border)';

    const circle = document.getElementById('healthIconCircle');
    circle.className = `health-circle ${allGood ? 'is-ok' : 'is-warn'}`;

    document.getElementById('healthSummaryTitle').textContent = allGood
      ? 'Kính đang hoạt động ổn định'
      : thermalWarn
      ? 'Nhiệt độ Pi 5 đang tăng cao'
      : 'Phát hiện góc nghiêng bất thường (IMU)';

    document.getElementById('healthSummarySub').textContent = thermalWarn
      ? `CPU đạt ${h.cpuTemp.toFixed(1)}°C — nên nhắc ${state.wearerName} nghỉ nơi thoáng mát.`
      : fallWarn
      ? `Pitch ${h.pitch.toFixed(1)}° / Roll ${h.roll.toFixed(1)}° — kiểm tra ngay người đeo kính.`
      : `Cập nhật ${formatRelTime(h.updatedAt)} · Mọi cảm biến phản hồi tốt`;

    // 2x2 Metrics
    document.getElementById('mBatteryVal').textContent = `${h.battery}%`;
    document.getElementById('mBatteryBar').style.width = `${h.battery}%`;

    document.getElementById('mCpuVal').textContent = `${h.cpuTemp.toFixed(1)}°C`;
    document.getElementById('mCpuCap').textContent = thermalWarn ? 'Cần làm mát' : 'Ổn định';
    document.getElementById('mCpuCap').className = `metric-cap ${thermalWarn ? 'text-danger' : 'text-primary'}`;
    document.getElementById('mCpuBadge').className = `mini-badge ${thermalWarn ? 'is-danger' : 'is-primary'}`;
    document.getElementById('mCpuBar').className = `progress-fill ${thermalWarn ? 'is-danger' : 'is-primary'}`;
    document.getElementById('mCpuBar').style.width = `${Math.min(100, (h.cpuTemp / 90) * 100)}%`;

    document.getElementById('mFpsVal').textContent = `${h.yoloFps.toFixed(1)} FPS`;
    document.getElementById('mFpsCap').textContent = h.yoloFps < 10 ? 'Đang chậm' : 'Mượt mà';
    document.getElementById('mFpsBar').style.width = `${Math.min(100, (h.yoloFps / 24) * 100)}%`;

    document.getElementById('mGpsVal').textContent = `±${state.gpsAccuracyM.toFixed(1)} m`;
    document.getElementById('mGpsCap').textContent = state.gpsAccuracyM <= 20 ? 'Đạt chuẩn rẽ' : 'Tín hiệu yếu';
    document.getElementById('mGpsBar').style.width = `${Math.max(15, 100 - (state.gpsAccuracyM / 30) * 100)}%`;

    // IMU row
    document.getElementById('imuDetailText').textContent =
      `Hướng ${h.heading}° · Nghiêng ${h.pitch.toFixed(1)}° / ${h.roll.toFixed(1)}° (${h.stm32Calibrated ? 'Đã hiệu chuẩn' : 'Chưa hiệu chuẩn'})`;
    document.getElementById('imuIcon').className = `sensor-icon ${fallWarn ? 'is-danger' : 'is-ok'}`;
    document.getElementById('imuStatusDot').className = `check-dot ${fallWarn ? 'is-danger' : 'is-ok'}`;
    document.getElementById('imuStatusDot').textContent = fallWarn ? '!' : '✓';

    // Safety Log
    const logEl = document.getElementById('safetyLogList');
    logEl.innerHTML = state.safetyEvents
      .slice(0, 12)
      .map(
        (ev) => `
      <li class="event-item">
        <span class="event-dot ${ev.severity}" aria-hidden="true"></span>
        <div class="flex-1 min-w-0">
          <div class="row-between">
            <strong class="row-title">${escapeHtml(ev.title)}</strong>
            <span class="meta-text">${formatRelTime(ev.time)}</span>
          </div>
          <p class="row-sub">${escapeHtml(ev.detail)}</p>
        </div>
      </li>
    `,
      )
      .join('');
  }

  function buildPairingJson() {
    return JSON.stringify({
      type: 'secondsight_pairing',
      version: 1,
      endpoint: state.glassEndpoint,
      token: state.token,
      allow_insecure: true,
      relay_endpoint: state.relayEndpoint,
      wearer_name: state.wearerName,
      wearer_phone: state.wearerPhone,
    });
  }

  function renderPairingTab() {
    document.getElementById('qrWearerName').textContent = state.wearerName;
    document.getElementById('inputToken').value = state.token;
    const mount = document.getElementById('qrCanvasMount');
    mount.innerHTML = '';
    // Escape non-ASCII to \uXXXX (valid JSON) so qrcodejs 1.0.0 never hits its UTF-8 length-table overflow bug
    const qrData = buildPairingJson().replace(/[\u007F-\uFFFF]/g, (c) =>
      '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'),
    );
    if (typeof QRCode !== 'undefined') {
      try {
        new QRCode(mount, {
          text: qrData,
          width: 176,
          height: 176,
          colorDark: '#0f172a',
          colorLight: '#ffffff',
          correctLevel: QRCode.CorrectLevel.L,
        });
      } catch (err) {
        console.warn('QRCode render fallback:', err);
        mount.innerHTML =
          '<div style="width:176px;height:176px;display:grid;place-items:center;font-size:12px;color:#475569;text-align:center;padding:12px">Dùng nút Sao chép mã JSON bên dưới để ghép đôi.</div>';
      }
    } else {
      mount.textContent = 'Không tải được thư viện QRCode';
    }
  }

  function renderSimPanelLabels() {
    const walkLbl = document.getElementById('simWalkLabel');
    if (walkLbl) {
      walkLbl.textContent = state.walkingActive ? 'Tạm dừng bước đi' : 'Tiếp tục bước đi';
    }
    const privLbl = document.getElementById('simPrivacyLabel');
    if (privLbl) {
      privLbl.textContent =
        state.navigationState === 'navigating'
          ? 'Kết thúc đi (Ẩn GPS)'
          : 'Bắt đầu dẫn đường (Hiện GPS)';
    }
  }

  // ─── Actions ─────────────────────────────────────────────────────
  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll('.tab-panel').forEach((el) => {
      el.classList.toggle('active', el.id === `tab-${tabName}`);
    });
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      const selected = btn.getAttribute('data-tab') === tabName;
      btn.classList.toggle('active', selected);
      btn.setAttribute('aria-selected', String(selected));
    });
    const scroller = document.querySelector('.phone-content');
    if (scroller) scroller.scrollTop = 0;
    if (tabName === 'journey' && map) {
      setTimeout(() => map.invalidateSize(), 60);
    }
  }

  function prependEvent(severity, title, detail) {
    state.safetyEvents.unshift({ severity, title, detail, time: new Date() });
    if (state.safetyEvents.length > 40) state.safetyEvents.pop();
  }

  function replyToAssist(requestId, text) {
    const item = state.assistRequests.find((r) => r.id === requestId);
    if (!item) return;
    item.status = 'replied';
    item.replyText = text;
    item.repliedBy = state.caregiverName;
    prependEvent('info', 'Đã gửi chỉ dẫn giọng nói vào tai nghe kính', `"${text}"`);
    showToast('Đã phát câu trả lời trực tiếp vào tai nghe kính.');
    speakVietnamese(`${state.caregiverName} nhắn: ${text}`, true);
    renderAll();
  }

  function sendDestinationSuggestion(place) {
    const noteEl = document.getElementById('placeNoteInput');
    const note = noteEl ? noteEl.value.trim() : '';
    if (noteEl) noteEl.value = '';

    const record = {
      id: 'dest-' + Date.now(),
      name: place.name,
      status: 'pending',
    };
    state.recentDestinations.unshift(record);
    prependEvent(
      'info',
      'Đã gửi gợi ý điểm đến sang kính',
      `${place.name} — đang chờ ${state.wearerName} xác nhận "Có".`,
    );
    showToast(`Đã gửi "${place.name}" tới máy của ${state.wearerName}.`);
    speakVietnamese(
      `${state.caregiverName} gửi điểm đến ${place.name}${note ? '. Lời nhắn: ' + note : ''}. Bạn có muốn bắt đầu đi không?`,
      true,
    );
    renderAll();

    // Trong mô phỏng: sau 2.2 giây người khiếm thị nói "Có" -> cập nhật tuyến trên bản đồ
    if (state.simulationMode) {
      setTimeout(() => {
        record.status = 'accepted';
        const cur = state.routePoints[state.simCursor] || state.routePoints[0];
        const mid = [(cur[0] + place.lat) / 2, (cur[1] + place.lng) / 2];
        state.destination = place;
        state.routePoints = [cur, mid, [place.lat, place.lng]];
        state.simCursor = 0;
        state.navigationState = 'navigating';
        prependEvent('info', `${state.wearerName} đã xác nhận "Có"`, `Bắt đầu dẫn đường tới ${place.name}.`);
        renderAll();
      }, 2200);
    }
  }

  function triggerScenario(kind) {
    const now = new Date();
    switch (kind) {
      case 'toggle-walk':
        state.walkingActive = !state.walkingActive;
        showToast(state.walkingActive ? 'Đã tiếp tục mô phỏng bước đi.' : 'Đã tạm dừng bước đi.');
        break;
      case 'toggle-privacy':
        state.navigationState = state.navigationState === 'navigating' ? 'idle' : 'navigating';
        if (state.navigationState === 'idle') {
          prependEvent('info', 'Bật màn chắn riêng tư', 'Vị trí GPS tự động ẩn khi người đeo kính nghỉ.');
        }
        switchTab('journey');
        break;
      case 'assist-bus':
        state.assistRequests.unshift({
          id: 'req-' + Date.now(),
          question: 'Biển trạm xe buýt trước mặt bị ngược sáng VietOCR không đọc rõ. Đây có phải tuyến số 08 không?',
          contextNote: 'Nút nhấn ngắn BTN_OCR chuyển tiếp · ToF gần nhất: 2.6 m',
          sceneKind: 'bus_stop',
          tofMinM: 2.6,
          detections: [{ label: 'sign (biển xe buýt)', distanceM: 2.6, rect: [56, 14, 28, 30], hazard: false }],
          status: 'pending',
          createdAt: now,
        });
        speakVietnamese(`${state.wearerName} vừa gửi ảnh trạm xe buýt nhờ bạn xem giúp.`);
        switchTab('assist');
        break;
      case 'assist-crosswalk':
        state.assistRequests.unshift({
          id: 'req-' + Date.now(),
          question: 'Ngã tư Nguyễn Văn Cừ đông xe, AI báo chưa chắc chắn. Đèn đi bộ phía trước đang xanh hay đỏ vậy?',
          contextNote: 'Chế độ CROSS_OBSERVE · ToF gần nhất: 3.4 m · 4 xe trong khung hình',
          sceneKind: 'crosswalk',
          tofMinM: 3.4,
          detections: [
            { label: 'zebra_crossing', distanceM: 3.4, rect: [14, 68, 60, 22], hazard: false },
            { label: 'traffic_light', distanceM: 6.2, rect: [72, 12, 18, 34], hazard: true },
          ],
          status: 'pending',
          createdAt: now,
        });
        speakVietnamese(`${state.wearerName} vừa gửi ảnh ngã tư nhờ bạn kiểm tra đèn đi bộ.`);
        switchTab('assist');
        break;
      case 'assist-construction':
        state.assistRequests.unshift({
          id: 'req-' + Date.now(),
          question: 'Vỉa hè phía trước có rào chắn công trình. Mình lách bên trái sát tường được không hay phải quay lại?',
          contextNote: 'Cảnh báo path_blocked · ToF báo tường chắn 1.8 m phía trước',
          sceneKind: 'construction',
          tofMinM: 1.8,
          detections: [{ label: 'street_obstacle (rào chắn)', distanceM: 1.8, rect: [22, 32, 56, 46], hazard: true }],
          status: 'pending',
          createdAt: now,
        });
        speakVietnamese(`${state.wearerName} gặp rào chắn công trình và gửi ảnh nhờ hỗ trợ.`);
        switchTab('assist');
        break;
      case 'sos':
        state.activeSos = {
          message: `${state.wearerName} vừa kích hoạt SOS bằng câu lệnh "Aurelia, cứu tôi" tại vỉa hè Nguyễn Văn Cừ.`,
          accuracyM: 3.5,
          createdAt: now,
        };
        prependEvent('critical', 'KHẨN CẤP: Kích hoạt SOS kèm ảnh hiện trường', state.activeSos.message);
        speakVietnamese(`Cảnh báo khẩn cấp! ${state.wearerName} vừa kích hoạt tín hiệu SOS.`);
        switchTab('journey');
        break;
      case 'thermal':
        state.health.cpuTemp = 79.4;
        state.health.yoloFps = 9.2;
        state.health.updatedAt = now;
        prependEvent('warning', 'Raspberry Pi 5 quá nhiệt (79.4°C)', 'YOLO giảm tốc còn 9.2 FPS. Nên gọi nhắc người dùng nghỉ nơi râm mát.');
        switchTab('diagnostics');
        break;
      case 'imu-fall':
        state.health.pitch = 68.5;
        state.health.roll = -54.2;
        state.health.updatedAt = now;
        prependEvent('critical', 'Phát hiện nghiêng đột ngột trên STM32 IMU', 'Pitch 68.5° / Roll -54.2° kết hợp vận tốc GPS 0 m/s.');
        speakVietnamese(`Cảnh báo! Cảm biến kính ghi nhận nghi ngờ rơi kính hoặc té ngã.`);
        switchTab('diagnostics');
        break;
      case 'off-route':
        prependEvent('warning', 'Đi lệch tuyến kéo dài quá 3 phút', 'Khoảng cách lệch > 42 m. Gợi ý gửi lại điểm đến hoặc gọi kiểm tra.');
        switchTab('diagnostics');
        break;
      case 'reset-hw':
        state.health = {
          ...state.health,
          cpuTemp: 61.2,
          yoloFps: 18.6,
          pitch: 1.2,
          roll: -0.6,
          updatedAt: now,
        };
        showToast('Đã khôi phục toàn bộ cảm biến về trạng thái ổn định.');
        break;
    }
    renderAll();
  }

  function startVoiceDictation(btn, inputEl) {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec || !inputEl) {
      showToast('Trình duyệt hiện tại không hỗ trợ nhập giọng nói (hãy thử Chrome/Edge).');
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'vi-VN';
    rec.interimResults = true;
    btn.classList.add('is-listening');
    rec.onresult = (ev) => {
      const transcript = Array.from(ev.results).map((r) => r[0].transcript).join('');
      inputEl.value = transcript;
    };
    rec.onend = () => btn.classList.remove('is-listening');
    rec.onerror = () => btn.classList.remove('is-listening');
    rec.start();
  }

  async function searchPlaces(query) {
    const q = query.trim();
    if (!q) {
      state.searchResults = [...CURATED_PLACES];
      renderJourneyTab();
      return;
    }
    const local = CURATED_PLACES.filter(
      (p) => p.name.toLowerCase().includes(q.toLowerCase()) || p.address.toLowerCase().includes(q.toLowerCase()),
    );
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=vn&accept-language=vi&limit=4&q=${encodeURIComponent(q)}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        const remote = data.map((item) => ({
          name: item.name || item.display_name.split(',')[0],
          address: item.display_name.split(',').slice(1, 4).join(', ').trim(),
          lat: Number(item.lat),
          lng: Number(item.lon),
        }));
        state.searchResults = [...local, ...remote];
        renderJourneyTab();
        return;
      }
    } catch (_) {}
    state.searchResults = local.length ? local : [...CURATED_PLACES];
    renderJourneyTab();
  }

  function startSimulationLoop() {
    clearInterval(walkTimer);
    walkTimer = setInterval(() => {
      if (!state.simulationMode || !state.walkingActive || state.navigationState !== 'navigating') return;
      const prev = state.routePoints[state.simCursor] || state.routePoints[0];
      state.simCursor = (state.simCursor + 1) % state.routePoints.length;
      const next = state.routePoints[state.simCursor];
      state.gpsAccuracyM = 3.2 + (state.simCursor % 3) * 0.8;
      if (state.simCursor > 0) {
        state.health.heading = bearingDeg(prev, next);
      }
      if (state.health.cpuTemp < 75) {
        state.health.cpuTemp = Number((60.8 + (state.simCursor % 4) * 0.7).toFixed(1));
        state.health.yoloFps = Number((17.8 + (state.simCursor % 4) * 0.4).toFixed(1));
      }
      state.health.updatedAt = new Date();
      renderJourneyTab();
      if (state.activeTab === 'diagnostics') renderDiagnosticsTab();
    }, 3200);
  }

  // ─── Event Wiring ────────────────────────────────────────────────
  function bindEvents() {
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
    });

    document.getElementById('unreadAssistBanner').addEventListener('click', () => switchTab('assist'));
    document.getElementById('btnPrivacyQr').addEventListener('click', () => switchTab('pairing'));
    document.getElementById('btnHeaderSos').addEventListener('click', () => switchTab('journey'));

    // Toggle Phone Frame vs Wide Web View
    document.getElementById('btnToggleFrame').addEventListener('click', (e) => {
      state.phoneFrame = !state.phoneFrame;
      document.getElementById('appShell').classList.toggle('is-phone-frame', state.phoneFrame);
      e.currentTarget.setAttribute('aria-pressed', String(state.phoneFrame));
      document.getElementById('labelToggleFrame').textContent = state.phoneFrame
        ? 'Khung điện thoại'
        : 'Chế độ toàn màn hình';
      if (map) setTimeout(() => map.invalidateSize(), 240);
    });

    // Demo Dialog (Native <dialog> with light dismiss)
    const dialog = document.getElementById('demoDialog');
    const openDialog = () => dialog.showModal();
    document.getElementById('btnHeaderDemo').addEventListener('click', openDialog);
    document.getElementById('btnOpenMobileSim').addEventListener('click', openDialog);
    document.getElementById('btnCloseDialog').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (ev) => {
      if (ev.target === dialog) dialog.close();
    });

    document.querySelectorAll('[data-sim]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (dialog.open) dialog.close();
        triggerScenario(btn.getAttribute('data-sim'));
      });
    });

    // SOS Actions
    document.getElementById('btnSosResolve').addEventListener('click', () => {
      state.activeSos = null;
      prependEvent('info', 'Đã xác nhận xử lý SOS', `${state.caregiverName} đã đánh dấu an toàn cho ${state.wearerName}.`);
      showToast('Đã đánh dấu an toàn.');
      renderAll();
    });

    document.getElementById('btnSosShare').addEventListener('click', async () => {
      const pos = state.routePoints[state.simCursor] || state.routePoints[0];
      const text = `[SOS SecondSight] ${state.wearerName} cần hỗ trợ tại https://maps.google.com/?q=${pos[0]},${pos[1]}`;
      try {
        await navigator.clipboard.writeText(text);
        showToast('Đã sao chép tọa độ Google Maps khẩn cấp.');
      } catch (_) {
        showToast(text);
      }
    });

    // Place Search
    document.getElementById('placeSearchForm').addEventListener('submit', (e) => {
      e.preventDefault();
      searchPlaces(document.getElementById('placeSearchInput').value);
    });

    // Pairing & Settings
    document.getElementById('btnGenToken').addEventListener('click', () => {
      state.token =
        'ss-' +
        Math.random().toString(36).slice(2, 14) +
        Math.random().toString(36).slice(2, 14);
      renderPairingTab();
      showToast('Đã tạo mã ghép đôi bảo mật mới.');
    });

    document.getElementById('btnCopyQr').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(buildPairingJson());
        showToast('Đã sao chép JSON ghép đôi SecondSight.');
      } catch (_) {
        showToast('Không thể truy cập bộ nhớ tạm.');
      }
    });

    document.getElementById('toggleSimMode').addEventListener('change', (e) => {
      state.simulationMode = e.target.checked;
      renderAll();
    });

    document.getElementById('toggleAudible').addEventListener('change', (e) => {
      state.audibleAlerts = e.target.checked;
    });

    document.getElementById('btnSaveProfile').addEventListener('click', () => {
      state.caregiverName = document.getElementById('inputCaregiverName').value.trim() || 'Người thân';
      state.wearerName = document.getElementById('inputWearerName').value.trim() || 'Hải Đăng';
      state.wearerPhone = document.getElementById('inputWearerPhone').value.trim() || '0901234567';
      renderAll();
      showToast('Đã cập nhật hồ sơ đồng hành.');
    });

    document.getElementById('btnConnectRelay').addEventListener('click', () => {
      state.relayEndpoint = document.getElementById('inputRelayEndpoint').value.trim();
      state.glassEndpoint = document.getElementById('inputGlassEndpoint').value.trim();
      state.token = document.getElementById('inputToken').value.trim() || state.token;
      renderPairingTab();
      try {
        if (ws) ws.close();
        const wsUrl = state.relayEndpoint.replace(/^http/, 'ws') + '/ws?role=caregiver';
        ws = new WebSocket(wsUrl);
        ws.onopen = () => {
          state.liveConnected = true;
          state.simulationMode = false;
          document.getElementById('toggleSimMode').checked = false;
          showToast('Đã mở kết nối WebSocket tới Relay Server.');
          renderAll();
        };
        ws.onerror = () => {
          showToast('Chưa tìm thấy Relay Server đang chạy — tiếp tục ở chế độ Mô phỏng.');
        };
      } catch (_) {
        showToast('Địa chỉ Relay không hợp lệ.');
      }
    });
  }

  // ─── Bootstrap ───────────────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    initMap();
    renderAll();
    startSimulationLoop();
  });
})();
