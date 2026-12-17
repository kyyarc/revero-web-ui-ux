/* =========================================================
   DEFAULT STATE & LOCALSTORAGE SYNC (MULTI-PAGE)
   ========================================================= */
const STORAGE_KEY = 'revero_app_state_v2';

const defaultState = {
  isLoggedIn: false,
  user: {
    name: 'Budi',
    email: 'budi@example.com',
    address: '[Street, city, and postal code]',
    phone: '+62-0000-000-000',
    points: 1886
  },
  recentOrders: [
    {
      device: 'iPhone 17 Pro',
      code: 'RV-260410-1042',
      category: 'Phone Service',
      booked: '10 Apr 2026',
      estimate: 'Pending diagnosis',
      status: 'Device inspection'
    },
    {
      device: 'MacBook Pro M3',
      code: 'RV-260409-1036',
      category: 'Computer Service',
      booked: '9 Apr 2026',
      estimate: 'Pending diagnosis',
      status: 'In progress'
    },
    {
      device: 'TLC N13',
      code: 'RV-260408-1021',
      category: 'TV Service',
      booked: '8 Apr 2026',
      estimate: 'Pending diagnosis',
      status: 'In progress'
    },
    {
      device: 'Samsung A07',
      code: 'RV-260403-0990',
      category: 'Phone Service',
      booked: '3 Apr 2026',
      estimate: 'See final invoice',
      status: 'Completed'
    }
  ],
  orders: {
    sent: [],
    process: [
      { device: 'iPhone 17 Pro', estimate: 'Device inspection • RV-260410-1042' },
      { device: 'MacBook Pro M3', estimate: 'In progress • RV-260409-1036' },
      { device: 'TLC N13', estimate: 'In progress • RV-260408-1021' }
    ],
    arrived: [
      { device: 'Samsung A32', estimate: 'Completed • RV-260328-0991' }
    ]
  }
};

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return JSON.parse(JSON.stringify(defaultState));
    const parsed = JSON.parse(saved);
    if (parsed.user) {
      if (parsed.user.address === 'Jl. Merdeka No. 18, Jakarta Selatan') {
        parsed.user.address = '[Street, city, and postal code]';
      }
      if (parsed.user.phone === '+62 812-8899-1122') {
        parsed.user.phone = '+62-0000-000-000';
      }
    }
    if (Array.isArray(parsed.recentOrders)) {
      const has0990 = parsed.recentOrders.some((o) => o.code === 'RV-260403-0990');
      const has1042 = parsed.recentOrders.some((o) => o.code === 'RV-260410-1042');
      if (!has0990 && has1042) {
        parsed.recentOrders.push({
          device: 'Samsung A07',
          code: 'RV-260403-0990',
          category: 'Phone Service',
          booked: '3 Apr 2026',
          estimate: 'See final invoice',
          status: 'Completed'
        });
      }
    }
    return parsed;
  } catch (err) {
    return JSON.parse(JSON.stringify(defaultState));
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    // Abaikan jika storage dibatasi
  }
}

let appState = loadState();
let authViewMode = 'login'; // 'login' | 'register' | 'reset'
let currentSlide = 0;

const heroSlides = [
  {
    img: 'https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?auto=format&fit=crop&w=1000&q=80',
    badge: 'Certified Diagnostics',
    title: 'Precision Smartphone & Motherboard Repair'
  },
  {
    img: 'https://images.unsplash.com/photo-1588702547919-26089e690ecc?auto=format&fit=crop&w=1000&q=80',
    badge: 'Laptop & Workstation',
    title: 'Fast Hardware Upgrade & Thermal Restoration'
  },
  {
    img: 'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?auto=format&fit=crop&w=1000&q=80',
    badge: 'Home Entertainment',
    title: 'LED, OLED & Smart TV Display Calibration'
  },
  {
    img: 'https://images.unsplash.com/photo-1581092160562-40aa08e78837?auto=format&fit=crop&w=1000&q=80',
    badge: '100% Warranty',
    title: 'Genuine Spare Parts with Real-Time Order Tracking'
  }
];

/* =========================================================
   INITIALIZATION PER PAGE
   ========================================================= */

/* =========================================================
   ROUTE GUARD (PROTECT DASHBOARD & REDIRECT IF LOGGED IN)
   ========================================================= */
function enforceRouteAuth() {
  const path = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  const hasOrderQuery = Boolean(params.get('order'));
  const isProtectedPage =
    path.endsWith('dashboard.html') ||
    (path.endsWith('orders.html') && !hasOrderQuery) ||
    path.endsWith('loyalty.html');
  const isLoginPage = path.endsWith('login.html');

  if (isProtectedPage && !appState.isLoggedIn) {
    window.location.href = 'login.html';
    return false;
  }

  if (isLoginPage && appState.isLoggedIn) {
    window.location.href = 'dashboard.html';
    return false;
  }

  return true;
}

document.addEventListener('DOMContentLoaded', () => {
  if (!enforceRouteAuth()) return;
  syncAuthNavbar();
  syncUserUI();
  renderOrders();
  renderRecentOrders();
  initServicePages();
  initBookingWizard();
  initBookingConfirmation();
  initInvoicePage();
  initOrderTracker();
  if (typeof initOrdersPage === 'function') initOrdersPage();
  if (typeof initProfilePage === 'function') initProfilePage();
  if (typeof initLoyaltyPage === 'function') initLoyaltyPage();
  if (typeof initLoginPage === 'function') initLoginPage();
  if (typeof initHeroCarouselSwipe === 'function') initHeroCarouselSwipe();
});

/* =========================================================
   HERO CAROUSEL CONTROLS (index.html)
   ========================================================= */
function updateCarouselUI(animate = true) {
  const trackEl = document.getElementById('hero-carousel-track');
  if (trackEl) {
    if (!animate) {
      trackEl.classList.add('is-dragging');
    } else {
      trackEl.classList.remove('is-dragging');
    }
    trackEl.style.transform = `translate3d(${-currentSlide * 100}%, 0, 0)`;
  } else {
    const slide = heroSlides[currentSlide];
    const imgEl = document.getElementById('hero-slide-img');
    const badgeEl = document.getElementById('hero-slide-badge');
    const titleEl = document.getElementById('hero-slide-title');

    if (imgEl && badgeEl && titleEl) {
      imgEl.src = slide.img;
      badgeEl.textContent = slide.badge;
      titleEl.textContent = slide.title;
    }
  }

  document.querySelectorAll('#carousel-dots .dot').forEach((dot, idx) => {
    dot.classList.toggle('active', idx === currentSlide);
  });
}

function nextSlide() {
  currentSlide = (currentSlide + 1) % heroSlides.length;
  updateCarouselUI(true);
}

function prevSlide() {
  currentSlide = (currentSlide - 1 + heroSlides.length) % heroSlides.length;
  updateCarouselUI(true);
}

function goToSlide(index) {
  currentSlide = index;
  updateCarouselUI(true);
}

function initHeroCarouselSwipe() {
  const card = document.getElementById('hero-carousel-card');
  const track = document.getElementById('hero-carousel-track');
  if (!card || !track) return;

  let isPointerDown = false;
  let startX = 0;
  let startY = 0;
  let deltaX = 0;
  let swipeDirection = null; // 'horizontal' | 'vertical' | null
  let activePointerId = null;

  const SWIPE_THRESHOLD = 45;

  function beginDrag(clientX, clientY) {
    isPointerDown = true;
    startX = clientX;
    startY = clientY;
    deltaX = 0;
    swipeDirection = null;
    card.classList.add('is-dragging');
    track.classList.add('is-dragging');
  }

  function moveDrag(clientX, clientY, preventDefaultFn) {
    if (!isPointerDown) return;
    const dx = clientX - startX;
    const dy = clientY - startY;

    if (!swipeDirection) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      swipeDirection = Math.abs(dx) >= Math.abs(dy) ? 'horizontal' : 'vertical';
    }

    if (swipeDirection === 'vertical') {
      return;
    }

    if (typeof preventDefaultFn === 'function') {
      preventDefaultFn();
    }

    deltaX = dx;
    // Slight resistance at the outer edges before wrap-around
    const isAtStartEdge = currentSlide === 0 && deltaX > 0;
    const isAtEndEdge = currentSlide === heroSlides.length - 1 && deltaX < 0;
    const visualOffset = (isAtStartEdge || isAtEndEdge) ? deltaX * 0.45 : deltaX;

    track.style.transform = `translate3d(calc(${-currentSlide * 100}% + ${visualOffset}px), 0, 0)`;
  }

  function endDrag() {
    if (!isPointerDown) return;
    isPointerDown = false;
    activePointerId = null;
    card.classList.remove('is-dragging');
    track.classList.remove('is-dragging');

    if (swipeDirection === 'horizontal') {
      if (deltaX <= -SWIPE_THRESHOLD) {
        nextSlide();
      } else if (deltaX >= SWIPE_THRESHOLD) {
        prevSlide();
      } else {
        updateCarouselUI(true);
      }
    } else {
      updateCarouselUI(true);
    }

    deltaX = 0;
    swipeDirection = null;
  }

  if (window.PointerEvent) {
    card.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.carousel-arrow')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      activePointerId = e.pointerId;
      beginDrag(e.clientX, e.clientY);
      if (card.setPointerCapture) {
        try {
          card.setPointerCapture(e.pointerId);
        } catch (err) {
          // Ignore if capture is unsupported
        }
      }
    });

    card.addEventListener('pointermove', (e) => {
      if (!isPointerDown || (activePointerId !== null && e.pointerId !== activePointerId)) return;
      moveDrag(e.clientX, e.clientY, () => e.preventDefault());
    });

    const handlePointerFinish = (e) => {
      if (!isPointerDown || (activePointerId !== null && e.pointerId !== activePointerId)) return;
      if (card.releasePointerCapture && card.hasPointerCapture && card.hasPointerCapture(e.pointerId)) {
        try {
          card.releasePointerCapture(e.pointerId);
        } catch (err) {
          // Ignore
        }
      }
      endDrag();
    };

    card.addEventListener('pointerup', handlePointerFinish);
    card.addEventListener('pointercancel', handlePointerFinish);
  } else {
    // Fallback for browsers without PointerEvent
    card.addEventListener('touchstart', (e) => {
      if (e.target.closest('.carousel-arrow') || !e.touches.length) return;
      beginDrag(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });

    card.addEventListener('touchmove', (e) => {
      if (!isPointerDown || !e.touches.length) return;
      moveDrag(e.touches[0].clientX, e.touches[0].clientY, () => e.preventDefault());
    }, { passive: false });

    card.addEventListener('touchend', endDrag);
    card.addEventListener('touchcancel', endDrag);
  }

  // Two-finger horizontal trackpad / wheel swipe support
  let wheelLocked = false;
  card.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 18) {
      e.preventDefault();
      if (wheelLocked) return;
      wheelLocked = true;
      if (e.deltaX > 0) {
        nextSlide();
      } else {
        prevSlide();
      }
      setTimeout(() => {
        wheelLocked = false;
      }, 420);
    }
  }, { passive: false });

  // Keyboard arrow support when focused
  card.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      nextSlide();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      prevSlide();
    }
  });
}

/* =========================================================
   AUTHENTICATION VIEWS (login.html: Login, Register, Reset)
   ========================================================= */
function initLoginPage() {
  const heading = document.getElementById('auth-heading');
  if (!heading) return;

  const params = new URLSearchParams(window.location.search);
  const mode = (params.get('mode') || '').toLowerCase();
  if (mode === 'reset' || mode === 'register') {
    switchAuthView(mode, false);
  }
}

function switchAuthView(mode, updateUrl = true) {
  authViewMode = mode;

  if (updateUrl) {
    const url = new URL(window.location.href);
    if (mode === 'reset' || mode === 'register') {
      url.searchParams.set('mode', mode);
    } else {
      url.searchParams.delete('mode');
    }
    window.history.replaceState({}, '', url);
  }

  const heading = document.getElementById('auth-heading');
  const subtitle = document.getElementById('auth-subtitle');
  const authForm = document.getElementById('auth-form');
  const resetForm = document.getElementById('reset-form');
  const nameGroup = document.getElementById('signup-name-group');
  const confirmGroup = document.getElementById('signup-confirm-group');
  const loginOptions = document.getElementById('login-options-row');
  const submitBtn = document.getElementById('auth-submit-btn');
  const socialSection = document.getElementById('social-section');
  const promptText = document.getElementById('auth-switch-prompt');
  const switchBtn = document.getElementById('auth-switch-btn');

  if (!heading) return;

  if (mode === 'register') {
    heading.textContent = 'Create an account';
    subtitle.textContent = 'Keep repairs, invoices, and loyalty points in one place.';
    authForm.classList.remove('hidden');
    authForm.classList.add('is-register-mode');
    resetForm.classList.add('hidden');
    nameGroup.classList.remove('hidden');
    confirmGroup.classList.remove('hidden');
    const nameInput = document.getElementById('auth-fullname');
    const confirmInput = document.getElementById('auth-confirm-password');
    if (nameInput) nameInput.required = true;
    if (confirmInput) confirmInput.required = true;
    loginOptions.classList.add('hidden');
    socialSection.classList.add('hidden');
    submitBtn.textContent = 'Register';
    promptText.textContent = 'Already have an account?';
    switchBtn.textContent = 'Back to Login';
    switchBtn.onclick = () => switchAuthView('login');
  } else if (mode === 'reset') {
    heading.textContent = 'Reset your password';
    subtitle.textContent = 'Enter the email address associated with your account.';
    authForm.classList.add('hidden');
    resetForm.classList.remove('hidden');
    socialSection.classList.add('hidden');
    const loginEmailVal = (document.getElementById('auth-email')?.value || '').trim();
    const resetEmailInput = document.getElementById('reset-email');
    if (loginEmailVal && resetEmailInput && !resetEmailInput.value) {
      resetEmailInput.value = loginEmailVal;
    }
    promptText.textContent = 'Remember your password?';
    switchBtn.textContent = 'Back to Login';
    switchBtn.onclick = () => switchAuthView('login');
  } else {
    heading.textContent = 'Welcome back!';
    subtitle.textContent = 'Log in to book a repair, track your device, and view invoices.';
    authForm.classList.remove('hidden');
    authForm.classList.remove('is-register-mode');
    resetForm.classList.add('hidden');
    nameGroup.classList.add('hidden');
    confirmGroup.classList.add('hidden');
    const nameInput = document.getElementById('auth-fullname');
    const confirmInput = document.getElementById('auth-confirm-password');
    if (nameInput) nameInput.required = false;
    if (confirmInput) confirmInput.required = false;
    loginOptions.classList.remove('hidden');
    socialSection.classList.remove('hidden');
    submitBtn.textContent = 'Login';
    promptText.textContent = 'New to REVERO?';
    switchBtn.textContent = 'Register account';
    switchBtn.onclick = () => switchAuthView('register');
  }
}

function handleAuthSubmit(event) {
  event.preventDefault();
  const emailVal = document.getElementById('auth-email').value.trim();
  const passVal = document.getElementById('auth-password').value;

  if (authViewMode === 'register') {
    const fullName = document.getElementById('auth-fullname').value.trim();
    const confirmPass = document.getElementById('auth-confirm-password').value;

    if (!fullName) {
      showToast('Masukkan nama lengkap Anda.');
      return;
    }
    if (passVal !== confirmPass) {
      showToast('Konfirmasi password tidak cocok.');
      return;
    }

    appState.user.name = fullName;
    appState.user.email = emailVal;
    appState.isLoggedIn = true;
    saveState(appState);

    showToast(`Akun berhasil dibuat! Selamat datang, ${fullName}.`);
    setTimeout(() => {
      window.location.href = 'dashboard.html';
    }, 550);
    return;
  }

  // Login mode
  if (emailVal) {
    appState.user.email = emailVal;
    if (!appState.user.name || appState.user.name === 'Budi') {
      const derivedName = emailVal.split('@')[0];
      if (derivedName && derivedName.toLowerCase() !== 'name') {
        appState.user.name = derivedName.charAt(0).toUpperCase() + derivedName.slice(1);
      }
    }
  }
  appState.isLoggedIn = true;
  saveState(appState);
  window.location.href = 'dashboard.html';
}

function handleSocialLogin(provider) {
  appState.isLoggedIn = true;
  saveState(appState);
  showToast(`Menghubungkan dengan ${provider}...`);
  setTimeout(() => {
    window.location.href = 'dashboard.html';
  }, 500);
}

function handleForgotPassword(event) {
  event.preventDefault();
  const email = document.getElementById('reset-email').value.trim();
  showToast(`Tautan reset password telah dikirim ke ${email}`);
  setTimeout(() => {
    switchAuthView('login');
  }, 900);
}

/* =========================================================
   LOGOUT & NAVBAR SESSION SYNC
   ========================================================= */
function syncAuthNavbar() {
  const navAuthBtn = document.getElementById('nav-auth-btn');
  const navLogoutBtn = document.getElementById('nav-logout-btn');
  if (!navAuthBtn || !navLogoutBtn) return;

  if (appState.isLoggedIn) {
    navAuthBtn.textContent = 'Dashboard';
    navAuthBtn.href = 'dashboard.html';
    navLogoutBtn.classList.remove('hidden');
  } else {
    navAuthBtn.textContent = 'Login';
    navAuthBtn.href = 'login.html';
    navLogoutBtn.classList.add('hidden');
  }
}

function openLogoutModal() {
  appState.isLoggedIn = false;
  saveState(appState);
  window.location.href = 'login.html';
}

function confirmLogout() {
  appState.isLoggedIn = false;
  saveState(appState);
  window.location.href = 'login.html';
}

/* =========================================================
   DASHBOARD UI & ORDERS RENDERING
   ========================================================= */
function syncUserUI() {
  document.querySelectorAll('.user-display-name').forEach((el) => {
    el.textContent = appState.user.name;
  });

  const pointsEl = document.getElementById('loyalty-points-display');
  if (pointsEl) pointsEl.textContent = Number(appState.user.points || 0).toLocaleString('en-US');
}

function renderOrders() {
  const { sent, process, arrived } = appState.orders;
  const allOrders = Array.isArray(appState.recentOrders) ? appState.recentOrders : [];

  const countTotal = document.getElementById('count-total');
  const countProcess = document.getElementById('count-process');
  const countArrived = document.getElementById('count-arrived');

  if (allOrders.length > 0) {
    const completedCount = allOrders.filter((o) =>
      String(o.status || '').toLowerCase().includes('complet')
    ).length;
    const inProgressCount = allOrders.length - completedCount;

    if (countTotal) countTotal.textContent = allOrders.length;
    if (countProcess) countProcess.textContent = inProgressCount;
    if (countArrived) countArrived.textContent = completedCount;
  } else {
    if (countTotal) countTotal.textContent = sent.length + process.length + arrived.length;
    if (countProcess) countProcess.textContent = sent.length + process.length;
    if (countArrived) countArrived.textContent = arrived.length;
  }

  renderOrderCategory('list-sent', sent);
  renderOrderCategory('list-process', process);
  renderOrderCategory('list-arrived', arrived);
}

function renderRecentOrders() {
  const container = document.getElementById('dashboard-recent-list');
  if (!container || !appState.recentOrders) return;

  container.innerHTML = appState.recentOrders
    .slice(0, 3)
    .map(
      (item) => `
      <div class="recent-order-row" onclick="window.location.href='orders.html?order=${encodeURIComponent(item.code)}'">
        <div class="ro-col-main">
          <strong>${escapeHTML(item.device)}</strong>
          <span>${escapeHTML(item.code)} &middot; ${escapeHTML(item.category)}</span>
        </div>
        <div class="ro-col">
          <span class="ro-label">BOOKED</span>
          <strong>${escapeHTML(item.booked)}</strong>
        </div>
        <div class="ro-col">
          <span class="ro-label">TOTAL / ESTIMATE</span>
          <strong>${escapeHTML(item.estimate)}</strong>
        </div>
        <div class="ro-col">
          <span class="ro-label">STATUS</span>
          <strong class="status-text">${escapeHTML(item.status)}</strong>
        </div>
      </div>
    `
    )
    .join('');

  const latestText = document.getElementById('latest-update-text');
  const trackLatestBtn = document.getElementById('dash-track-latest-btn');
  if (appState.recentOrders.length > 0) {
    const latest = appState.recentOrders[0];
    if (latestText) {
      latestText.textContent = `Latest update: Your ${latest.device} is at ${latest.status.toLowerCase()}.`;
    }
    if (trackLatestBtn) {
      trackLatestBtn.href = `order-tracker.html?order=${encodeURIComponent(latest.code)}`;
    }
  }
}

function renderOrderCategory(containerId, items) {
  const container = document.getElementById(containerId);
  if (!container) return;

  if (items.length === 0) {
    container.innerHTML = '<p class="empty-order-msg">No orders</p>';
    return;
  }

  container.innerHTML = items
    .map(
      (item) => `
      <div class="order-item-row">
        <span class="order-device-name">${escapeHTML(item.device)}</span>
        <span class="order-est">${escapeHTML(item.estimate)}</span>
      </div>
    `
    )
    .join('');
}

/* =========================================================
   BOOKING, PROFILE EDIT & LOYALTY REWARDS
   ========================================================= */
function openBookingWithCategory(categoryName) {
  const selectEl = document.getElementById('book-category');
  if (selectEl) {
    selectEl.value = categoryName;
  }
  openModal('modal-booking');
}

function handleBookingSubmit(event) {
  event.preventDefault();
  const category = document.getElementById('book-category').value;
  const deviceName = document.getElementById('book-device').value.trim();
  if (!deviceName) return;

  const orderCode = 'RV-261213-' + Math.floor(1000 + Math.random() * 9000);

  appState.orders.sent.unshift({
    device: deviceName,
    estimate: `Device inspection • ${orderCode}`
  });

  appState.recentOrders.unshift({
    device: deviceName,
    code: orderCode,
    category: category,
    booked: '13 Dec 2026',
    estimate: 'Pending diagnosis',
    status: 'Device inspection'
  });

  saveState(appState);

  closeModal('modal-booking');
  showToast(`Pesanan servis "${deviceName}" berhasil dibuat!`);
  setTimeout(() => {
    window.location.href = 'dashboard.html';
  }, 650);
}

function openEditProfileModal() {
  const nameInput = document.getElementById('edit-name');
  const emailInput = document.getElementById('edit-email');
  const addrInput = document.getElementById('edit-address');
  const phoneInput = document.getElementById('edit-phone');

  if (nameInput) nameInput.value = appState.user.name;
  if (emailInput) emailInput.value = appState.user.email || 'budi@example.com';
  if (addrInput) addrInput.value = appState.user.address;
  if (phoneInput) phoneInput.value = appState.user.phone;

  openModal('modal-profile');
}

function handleProfileUpdate(event) {
  event.preventDefault();
  appState.user.name = document.getElementById('edit-name').value.trim();
  const emailEl = document.getElementById('edit-email');
  if (emailEl) appState.user.email = emailEl.value.trim();
  appState.user.address = document.getElementById('edit-address').value.trim();
  appState.user.phone = document.getElementById('edit-phone').value.trim();

  saveState(appState);
  syncUserUI();
  closeModal('modal-profile');
  showToast('Profil berhasil diperbarui!');
}

function redeemReward(cost, rewardTitle) {
  if (appState.user.points < cost) {
    showToast('Poin loyalty Anda belum mencukupi.');
    return;
  }
  appState.user.points -= cost;
  if (!Array.isArray(appState.redeemedVouchers)) {
    appState.redeemedVouchers = [];
  }
  const voucherCode = 'RVR-' + cost + '-' + Math.floor(1000 + Math.random() * 9000);
  appState.redeemedVouchers.unshift({
    title: rewardTitle,
    code: voucherCode,
    pointsUsed: cost,
    claimedAt: '14 Dec 2026'
  });
  saveState(appState);
  syncUserUI();
  if (typeof renderClaimedVouchers === 'function') renderClaimedVouchers();
  closeModal('modal-rewards');
  showToast(`Berhasil menukar ${cost} points untuk "${rewardTitle}" (${voucherCode})!`);
}

/* =========================================================
   MODAL & TOAST UTILITIES
   ========================================================= */
function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.remove('hidden');
  }
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.add('hidden');
  }
}

let toastTimer = null;
function showToast(message) {
  const toast = document.getElementById('toast-box');
  if (!toast) return;

  toast.textContent = message;
  toast.classList.remove('hidden');

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add('hidden');
  }, 3200);
}

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* =========================================================
   SERVICE SELECTION & SERVICE DETAILS (services.html)
   ========================================================= */
const SERVICE_CATALOG = {
  phone: {
    key: 'phone',
    categoryName: 'Phone Service',
    title: 'Phone Repair',
    subtitle: 'Get help with screen damage, battery issues, charging faults, and software problems.',
    problems: [
      'Cracked or unresponsive screen',
      'Battery drains quickly or will not charge',
      'Charging port, camera, or audio issues'
    ],
    duration: 'Example: 1–2 business days after approval',
    startingPrice: 'IDR [amount] · Pending diagnosis'
  },
  computer: {
    key: 'computer',
    categoryName: 'Computer Service',
    title: 'Computer & Laptop Repair',
    subtitle: 'Book hardware diagnostics and software troubleshooting for laptops and desktop computers.',
    problems: [
      'Computer will not start or shuts down',
      'Overheating, slow performance, or noisy fans',
      'Storage, keyboard, and operating system issues'
    ],
    duration: 'Example: 3–7 business days after approval',
    startingPrice: 'IDR [amount] · Pending diagnosis'
  },
  tv: {
    key: 'tv',
    categoryName: 'TV Service',
    title: 'Television Repair',
    subtitle: 'Find out what is causing picture, sound, power, or connectivity issues with your TV.',
    problems: [
      'No picture, dim screen, or flickering',
      'No sound or intermittent audio',
      'TV will not power on or connect to inputs'
    ],
    duration: 'Example: 5–12 business days after approval',
    startingPrice: 'IDR [amount] · Pending diagnosis'
  }
};

let currentSelectedServiceKey = null;

function selectServiceDetail(serviceKey, pushHistory = true) {
  const selectionView = document.getElementById('service-selection-view');
  const detailView = document.getElementById('service-detail-view');
  if (!selectionView || !detailView) return;

  const service = SERVICE_CATALOG[serviceKey];
  if (!service) {
    backToAllServices(false);
    return;
  }

  currentSelectedServiceKey = serviceKey;

  const titleEl = document.getElementById('detail-service-title');
  const subtitleEl = document.getElementById('detail-service-subtitle');
  const problemsListEl = document.getElementById('detail-problems-list');
  const durationEl = document.getElementById('detail-duration-value');
  const priceEl = document.getElementById('detail-price-value');

  if (titleEl) titleEl.textContent = service.title;
  if (subtitleEl) subtitleEl.textContent = service.subtitle;
  if (durationEl) durationEl.textContent = service.duration;
  if (priceEl) priceEl.textContent = service.startingPrice;

  if (problemsListEl) {
    problemsListEl.innerHTML = service.problems
      .map((item) => `<li class="rv-problem-row">${escapeHTML(item)}</li>`)
      .join('');
  }

  selectionView.classList.add('hidden');
  detailView.classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (pushHistory) {
    const url = new URL(window.location.href);
    url.searchParams.set('service', serviceKey);
    window.history.pushState({ service: serviceKey }, '', url);
  }
}

function backToAllServices(pushHistory = true) {
  const selectionView = document.getElementById('service-selection-view');
  const detailView = document.getElementById('service-detail-view');
  if (!selectionView || !detailView) return;

  currentSelectedServiceKey = null;
  detailView.classList.add('hidden');
  selectionView.classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (pushHistory) {
    const url = new URL(window.location.href);
    url.searchParams.delete('service');
    window.history.pushState({}, '', url);
  }
}

function bookCurrentService() {
  const serviceKey = currentSelectedServiceKey || 'phone';
  window.location.href = `booking.html?service=${encodeURIComponent(serviceKey)}`;
}

function initServicePages() {
  const selectionView = document.getElementById('service-selection-view');
  const detailView = document.getElementById('service-detail-view');
  if (!selectionView || !detailView) return;

  const params = new URLSearchParams(window.location.search);
  const initialKey = params.get('service');
  if (initialKey && SERVICE_CATALOG[initialKey]) {
    selectServiceDetail(initialKey, false);
  }

  window.addEventListener('popstate', () => {
    const currentParams = new URLSearchParams(window.location.search);
    const key = currentParams.get('service');
    if (key && SERVICE_CATALOG[key]) {
      selectServiceDetail(key, false);
    } else {
      backToAllServices(false);
    }
  });
}


/* =========================================================
   5-STEP BOOKING WIZARD (booking.html)
   ========================================================= */
const BOOKING_CATEGORY_CONFIG = {
  'Phone Service': {
    brands: ['Apple', 'Samsung', 'Xiaomi', 'OPPO', 'Vivo', 'Google', 'Asus', 'Other'],
    modelPlaceholder: 'e.g. iPhone 17 Pro',
    issues: ['Cracked screen', "Won't charge", 'Other issue']
  },
  'Computer Service': {
    brands: ['Apple', 'Asus', 'Lenovo', 'Dell', 'HP', 'Acer', 'MSI', 'Other'],
    modelPlaceholder: 'e.g. MacBook Pro M3 / Asus ROG',
    issues: ["Won't power on", 'Overheating / slow', 'Other issue']
  },
  'TV Service': {
    brands: ['Samsung', 'LG', 'Sony', 'TCL', 'Sharp', 'Panasonic', 'Xiaomi', 'Other'],
    modelPlaceholder: 'e.g. Samsung QLED 55" / TLC N13',
    issues: ['No picture / dim', 'No sound', 'Other issue']
  }
};

const BOOKING_STEP_META = {
  1: {
    eyebrow: 'BOOK A REPAIR / STEP 1 OF 5',
    title: 'Select service',
    subtitle: 'Tell us what kind of device needs repair.'
  },
  2: {
    eyebrow: 'BOOK A REPAIR / STEP 2 OF 5',
    title: 'Describe the problem',
    subtitle: 'Choose any issues that apply and tell us what you noticed.'
  },
  3: {
    eyebrow: 'BOOK A REPAIR / STEP 3 OF 5',
    title: 'Customer information',
    subtitle: 'Enter the contact details for this repair.'
  },
  4: {
    eyebrow: 'BOOK A REPAIR / STEP 4 OF 5',
    title: 'Repair method',
    subtitle: 'Choose how to get your device to REVERO.'
  },
  5: {
    eyebrow: 'BOOK A REPAIR / STEP 5 OF 5',
    title: 'Booking summary',
    subtitle: 'Review the repair request before confirming.'
  }
};

let currentBookingStep = 1;
let maxReachedBookingStep = 1;
let selectedCommonIssue = 'Cracked screen';
let uploadedPhotoNames = [];

function initBookingWizard() {
  const categoryEl = document.getElementById('bk-category');
  if (!categoryEl) return;

  const params = new URLSearchParams(window.location.search);
  const svcParam = (params.get('service') || '').toLowerCase();
  if (svcParam === 'computer') {
    categoryEl.value = 'Computer Service';
  } else if (svcParam === 'tv') {
    categoryEl.value = 'TV Service';
  } else {
    categoryEl.value = 'Phone Service';
  }

  onBookingCategoryChange(true);

  // Pre-fill customer details if user is logged in
  if (appState.isLoggedIn && appState.user) {
    const nameEl = document.getElementById('bk-fullname');
    const emailEl = document.getElementById('bk-email');
    const phoneEl = document.getElementById('bk-phone');
    const addrEl = document.getElementById('bk-address');

    if (nameEl && appState.user.name) nameEl.value = appState.user.name;
    if (emailEl && appState.user.email) emailEl.value = appState.user.email;
    if (phoneEl && appState.user.phone) phoneEl.value = appState.user.phone;
    if (addrEl && appState.user.address) addrEl.value = appState.user.address;
  }

  renderBookingStepUI(1);
}

function onBookingCategoryChange(isInitial = false) {
  const categoryEl = document.getElementById('bk-category');
  const brandEl = document.getElementById('bk-brand');
  const modelEl = document.getElementById('bk-model');
  if (!categoryEl || !brandEl) return;

  const category = categoryEl.value;
  const config = BOOKING_CATEGORY_CONFIG[category] || BOOKING_CATEGORY_CONFIG['Phone Service'];

  const prevBrand = brandEl.value;
  brandEl.innerHTML =
    '<option value="">Select brand</option>' +
    config.brands.map((b) => `<option value="${escapeHTML(b)}">${escapeHTML(b)}</option>`).join('');

  if (!isInitial && config.brands.includes(prevBrand)) {
    brandEl.value = prevBrand;
  }

  if (modelEl) {
    modelEl.placeholder = config.modelPlaceholder;
  }

  selectedCommonIssue = config.issues[0];
  renderCommonIssues(config.issues);
  updateBookingSidebar();
}

function renderCommonIssues(issues) {
  const grid = document.getElementById('bk-common-issues-grid');
  if (!grid) return;

  grid.innerHTML = issues
    .map((issue, idx) => {
      const isSelected = issue === selectedCommonIssue || (idx === 0 && !issues.includes(selectedCommonIssue));
      if (isSelected) selectedCommonIssue = issue;
      return `
        <label class="rv-issue-pill ${isSelected ? 'selected' : ''}" onclick="selectCommonIssue('${escapeHTML(issue).replace(/'/g, "\'")}', this)">
          <input type="radio" name="bk-common-issue" value="${escapeHTML(issue)}" ${isSelected ? 'checked' : ''} />
          <span class="rv-radio-circle" aria-hidden="true"></span>
          <span>${escapeHTML(issue)}</span>
        </label>
      `;
    })
    .join('');
}

function selectCommonIssue(issueText, labelEl) {
  selectedCommonIssue = issueText;
  document.querySelectorAll('#bk-common-issues-grid .rv-issue-pill').forEach((el) => {
    el.classList.remove('selected');
  });
  if (labelEl) {
    labelEl.classList.add('selected');
    const radio = labelEl.querySelector('input[type="radio"]');
    if (radio) radio.checked = true;
  }
}

function handlePhotoUploadChange(event) {
  const files = Array.from(event.target.files || []);
  if (files.length === 0) return;

  files.forEach((f) => {
    if (!uploadedPhotoNames.includes(f.name)) {
      uploadedPhotoNames.push(f.name);
    }
  });

  renderUploadedPhotos();
}

function removeUploadedPhoto(index) {
  uploadedPhotoNames.splice(index, 1);
  renderUploadedPhotos();
}

function renderUploadedPhotos() {
  const listEl = document.getElementById('bk-photo-list');
  const labelEl = document.getElementById('bk-upload-label');
  if (!listEl || !labelEl) return;

  if (uploadedPhotoNames.length === 0) {
    listEl.classList.add('hidden');
    listEl.innerHTML = '';
    labelEl.textContent = 'Upload device photos - JPG or PNG (optional)';
    return;
  }

  labelEl.textContent = `${uploadedPhotoNames.length} photo(s) attached — click to add more`;
  listEl.classList.remove('hidden');
  listEl.innerHTML = uploadedPhotoNames
    .map(
      (name, idx) => `
      <span class="rv-photo-chip">
        <span>${escapeHTML(name)}</span>
        <button type="button" aria-label="Remove ${escapeHTML(name)}" onclick="removeUploadedPhoto(${idx})">&times;</button>
      </span>
    `
    )
    .join('');
}

function selectRepairMethod(radioEl) {
  document.querySelectorAll('.rv-method-option').forEach((opt) => opt.classList.remove('selected'));
  const parentLabel = radioEl ? radioEl.closest('.rv-method-option') : null;
  if (parentLabel) parentLabel.classList.add('selected');
}

function getFormattedDeviceLabel() {
  const brand = (document.getElementById('bk-brand')?.value || '').trim();
  const model = (document.getElementById('bk-model')?.value || '').trim();
  if (brand && model) return `${brand} ${model}`;
  if (brand) return brand;
  if (model) return model;
  return '';
}

function updateBookingSidebar() {
  const category = document.getElementById('bk-category')?.value || 'Phone Service';
  const deviceLabel = getFormattedDeviceLabel();

  const sideHeading = document.getElementById('bk-side-heading');
  const sideDesc = document.getElementById('bk-side-desc');
  const deviceLabelEl = document.getElementById('bk-side-device-label');
  const deviceValEl = document.getElementById('bk-side-device-value');
  const serviceWrapEl = document.getElementById('bk-side-service-wrap');
  const serviceValEl = document.getElementById('bk-side-service-value');
  const badgeWrapEl = document.getElementById('bk-side-badge-wrap');

  if (!deviceValEl) return;

  if (currentBookingStep === 5) {
    if (sideHeading) sideHeading.textContent = 'Cost and approval';
    if (sideDesc) {
      sideDesc.textContent =
        'The amount is not final. REVERO sends a confirmed price after diagnosis for your approval.';
    }
    if (badgeWrapEl) badgeWrapEl.classList.remove('hidden');
  } else {
    if (sideHeading) sideHeading.textContent = 'Your repair request';
    if (sideDesc) {
      sideDesc.textContent =
        'This request reserves a preferred time. The repair team will check the device before confirming the scope and cost.';
    }
    if (badgeWrapEl) badgeWrapEl.classList.add('hidden');
  }

  if (deviceLabel) {
    if (deviceLabelEl) deviceLabelEl.textContent = 'Selected device';
    deviceValEl.textContent = deviceLabel;
  } else {
    if (deviceLabelEl) deviceLabelEl.textContent = 'Sample device';
    deviceValEl.textContent = 'Choose a category and brand';
  }

  if (serviceWrapEl && serviceValEl) {
    if (currentBookingStep >= 2 || deviceLabel) {
      serviceWrapEl.classList.remove('hidden');
      serviceValEl.textContent = category;
    } else {
      serviceWrapEl.classList.add('hidden');
    }
  }
}

function validateBookingStep(step) {
  if (step === 1) {
    const brand = (document.getElementById('bk-brand')?.value || '').trim();
    const model = (document.getElementById('bk-model')?.value || '').trim();
    if (!brand) {
      showToast('Silakan pilih merek perangkat (Device brand).');
      document.getElementById('bk-brand')?.focus();
      return false;
    }
    if (!model) {
      showToast('Silakan masukkan model perangkat (Device model).');
      document.getElementById('bk-model')?.focus();
      return false;
    }
  }

  if (step === 2) {
    const desc = (document.getElementById('bk-description')?.value || '').trim();
    if (!selectedCommonIssue && !desc) {
      showToast('Silakan pilih masalah umum atau jelaskan kerusakan perangkat.');
      document.getElementById('bk-description')?.focus();
      return false;
    }
  }

  if (step === 3) {
    const fullName = (document.getElementById('bk-fullname')?.value || '').trim();
    const email = (document.getElementById('bk-email')?.value || '').trim();
    const phone = (document.getElementById('bk-phone')?.value || '').trim();
    if (!fullName) {
      showToast('Silakan masukkan nama lengkap Anda.');
      document.getElementById('bk-fullname')?.focus();
      return false;
    }
    if (!email || !email.includes('@')) {
      showToast('Silakan masukkan alamat email yang valid.');
      document.getElementById('bk-email')?.focus();
      return false;
    }
    if (!phone) {
      showToast('Silakan masukkan nomor telepon yang dapat dihubungi.');
      document.getElementById('bk-phone')?.focus();
      return false;
    }
  }

  return true;
}

function handleStepPillClick(targetStep) {
  if (targetStep === currentBookingStep) return;
  if (targetStep < currentBookingStep || targetStep <= maxReachedBookingStep) {
    goToBookingStep(targetStep, true);
  }
}

function goToBookingStep(targetStep, skipValidation = false) {
  if (!skipValidation && targetStep > currentBookingStep) {
    if (!validateBookingStep(currentBookingStep)) return;
  }

  currentBookingStep = targetStep;
  if (targetStep > maxReachedBookingStep) {
    maxReachedBookingStep = targetStep;
  }

  if (targetStep === 5) {
    populateBookingSummary();
  }

  renderBookingStepUI(targetStep);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderBookingStepUI(activeStep) {
  const meta = BOOKING_STEP_META[activeStep];
  const eyebrowEl = document.getElementById('booking-step-eyebrow');
  const titleEl = document.getElementById('booking-step-title');
  const subtitleEl = document.getElementById('booking-step-subtitle');

  if (meta) {
    if (eyebrowEl) eyebrowEl.textContent = meta.eyebrow;
    if (titleEl) titleEl.textContent = meta.title;
    if (subtitleEl) subtitleEl.textContent = meta.subtitle;
  }

  for (let s = 1; s <= 5; s++) {
    const panel = document.getElementById(`booking-panel-${s}`);
    if (panel) {
      panel.classList.toggle('hidden', s !== activeStep);
    }
  }

  document.querySelectorAll('.rv-step-pill').forEach((pill) => {
    const stepNum = Number(pill.dataset.step);
    const indicatorEl = pill.querySelector('.rv-step-indicator');

    pill.classList.remove('active', 'completed');
    if (stepNum === activeStep) {
      pill.classList.add('active');
      if (indicatorEl) indicatorEl.textContent = String(stepNum).padStart(2, '0');
    } else if (stepNum < activeStep) {
      pill.classList.add('completed');
      if (indicatorEl) indicatorEl.textContent = '✓';
    } else {
      if (indicatorEl) indicatorEl.textContent = String(stepNum).padStart(2, '0');
    }
  });

  updateBookingSidebar();
}

function populateBookingSummary() {
  const category = document.getElementById('bk-category')?.value || 'Phone Service';
  const deviceLabel = getFormattedDeviceLabel() || 'Apple iPhone 17 Pro';
  const rawDesc = (document.getElementById('bk-description')?.value || '').trim();
  const notes = (document.getElementById('bk-notes')?.value || '').trim();

  let problemSummary = rawDesc || selectedCommonIssue || 'Device inspection requested';
  if (rawDesc && selectedCommonIssue && !rawDesc.toLowerCase().includes(selectedCommonIssue.toLowerCase())) {
    problemSummary = `${selectedCommonIssue} — ${rawDesc}`;
  }
  if (notes) {
    problemSummary += ` (Notes: ${notes})`;
  }
  if (uploadedPhotoNames.length > 0) {
    problemSummary += ` [${uploadedPhotoNames.length} photo(s) attached]`;
  }

  const fullName = (document.getElementById('bk-fullname')?.value || '').trim() || appState.user.name || 'Budi';
  const email = (document.getElementById('bk-email')?.value || '').trim() || appState.user.email || 'budi@example.com';
  const phone = (document.getElementById('bk-phone')?.value || '').trim() || '+62-0000-000-000';
  const address = (document.getElementById('bk-address')?.value || '').trim() || appState.user.address || '[Saved address]';

  const methodInput = document.querySelector('input[name="bk-method"]:checked');
  const method = methodInput ? methodInput.value : 'Visit the repair center';
  const prefDate = document.getElementById('bk-date')?.value || '14 Dec 2026';
  const prefTime = document.getElementById('bk-time')?.value || '10:00 WIB';

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setText('sum-service', category);
  setText('sum-device', deviceLabel);
  setText('sum-problem', problemSummary);
  setText('sum-customer', `${fullName} · ${email}`);
  setText('sum-contact', `${phone} · ${address}`);
  setText('sum-method', method);
  setText('sum-appointment', `${prefDate} · ${prefTime}`);
}

function confirmFullBooking() {
  const category = document.getElementById('bk-category')?.value || 'Phone Service';
  const deviceLabel = getFormattedDeviceLabel() || 'Apple iPhone 17 Pro';
  const orderCode = 'RV-261213-' + Math.floor(1000 + Math.random() * 9000);
  const numericSuffix = orderCode.replace(/^RV-/, '');

  const fullName = (document.getElementById('bk-fullname')?.value || '').trim() || appState.user.name || 'Budi';
  const email = (document.getElementById('bk-email')?.value || '').trim() || appState.user.email || 'budi@example.com';
  const phone = (document.getElementById('bk-phone')?.value || '').trim() || appState.user.phone || '+62-0000-000-000';
  const address = (document.getElementById('bk-address')?.value || '').trim() || appState.user.address || '[Saved address]';

  const methodInput = document.querySelector('input[name="bk-method"]:checked');
  const method = methodInput ? methodInput.value : 'Visit the repair center';
  const prefDate = document.getElementById('bk-date')?.value || '14 Dec 2026';
  const prefTime = document.getElementById('bk-time')?.value || '10:00 WIB';

  const rawDesc = (document.getElementById('bk-description')?.value || '').trim();
  const problemNote = rawDesc || selectedCommonIssue || 'Inspect device and assess repair scope.';

  appState.user.name = fullName;
  appState.user.email = email;
  appState.user.phone = phone;
  appState.user.address = address;

  const bookingRecord = {
    orderId: orderCode,
    estimateNo: `EST-${numericSuffix}`,
    invoiceNo: `INV-${numericSuffix}`,
    bookingDate: `${prefDate} · ${prefTime}`,
    estimateDate: prefDate,
    invoiceDate: prefDate,
    repairMethod: method,
    status: 'Order received',
    customerName: fullName,
    customerEmail: email,
    customerPhone: phone,
    customerAddress: address,
    device: deviceLabel,
    service: category,
    estimateWorkDesc: problemNote,
    finalWorkDesc: `${category} completed and tested.`
  };

  if (!appState.bookingsByOrderId) {
    appState.bookingsByOrderId = {};
  }
  appState.bookingsByOrderId[orderCode] = bookingRecord;
  appState.lastBooking = bookingRecord;

  appState.orders.sent.unshift({
    device: deviceLabel,
    estimate: `Device inspection • ${orderCode}`
  });

  appState.recentOrders.unshift({
    device: deviceLabel,
    code: orderCode,
    category: category,
    booked: prefDate,
    estimate: 'Pending diagnosis',
    status: 'Order received'
  });

  saveState(appState);

  window.location.href = `booking-confirmation.html?order=${encodeURIComponent(orderCode)}`;
}


/* =========================================================
   BOOKING CONFIRMATION & INVOICE PAGES
   (booking-confirmation.html & invoice.html)
   ========================================================= */
const SAMPLE_BOOKINGS_BY_ID = {
  'RV-260410-1042': {
    orderId: 'RV-260410-1042',
    estimateNo: 'EST-260410-1042',
    invoiceNo: 'INV-260412-1042',
    bookingDate: '10 Apr 2026 · 10:00 WIB',
    estimateDate: '10 Apr 2026',
    invoiceDate: '12 Apr 2026',
    repairMethod: 'Visit the repair center',
    status: 'Device inspection',
    customerName: 'Budi',
    customerEmail: 'budi@example.com',
    customerPhone: '+62-0000-000-000',
    customerAddress: '[Saved address]',
    device: 'Apple iPhone 17 Pro',
    service: 'Phone Service',
    estimateWorkDesc: 'Inspect cracked screen and assess the display.',
    finalWorkDesc: 'Display assembly replaced and tested.'
  },
  'RV-260409-1036': {
    orderId: 'RV-260409-1036',
    estimateNo: 'EST-260409-1036',
    invoiceNo: 'INV-260411-1036',
    bookingDate: '9 Apr 2026 · 11:00 WIB',
    estimateDate: '9 Apr 2026',
    invoiceDate: '11 Apr 2026',
    repairMethod: 'Visit the repair center',
    status: 'In progress',
    customerName: 'Budi',
    customerEmail: 'budi@example.com',
    customerPhone: '+62-812-8899-1122',
    customerAddress: 'Jl. Merdeka No. 18, Jakarta Selatan',
    device: 'MacBook Pro M3',
    service: 'Computer Service',
    estimateWorkDesc: 'Thermal diagnostics and cooling system inspection.',
    finalWorkDesc: 'Thermal paste restored and cooling fan serviced.'
  },
  'RV-260408-1021': {
    orderId: 'RV-260408-1021',
    estimateNo: 'EST-260408-1021',
    invoiceNo: 'INV-260410-1021',
    bookingDate: '8 Apr 2026 · 14:00 WIB',
    estimateDate: '8 Apr 2026',
    invoiceDate: '10 Apr 2026',
    repairMethod: 'Request device pickup',
    status: 'In progress',
    customerName: 'Budi',
    customerEmail: 'budi@example.com',
    customerPhone: '+62-812-8899-1122',
    customerAddress: 'Jl. Merdeka No. 18, Jakarta Selatan',
    device: 'TLC N13',
    service: 'TV Service',
    estimateWorkDesc: 'Inspect display backlight and power supply board.',
    finalWorkDesc: 'Backlight strip and power module replaced and tested.'
  },
  'RV-260403-0990': {
    orderId: 'RV-260403-0990',
    estimateNo: 'EST-260403-0990',
    invoiceNo: 'INV-260405-0990',
    bookingDate: '3 Apr 2026 · 10:00 WIB',
    estimateDate: '3 Apr 2026',
    invoiceDate: '5 Apr 2026',
    repairMethod: 'Visit the repair center',
    status: 'Completed',
    customerName: 'Budi',
    customerEmail: 'budi@example.com',
    customerPhone: '+62-812-8899-1122',
    customerAddress: 'Jl. Merdeka No. 18, Jakarta Selatan',
    device: 'Samsung A07',
    service: 'Phone Service',
    estimateWorkDesc: 'Inspect charging port and battery health.',
    finalWorkDesc: 'Charging port replaced and battery tested.'
  },
  'RV-260328-0991': {
    orderId: 'RV-260328-0991',
    estimateNo: 'EST-260328-0991',
    invoiceNo: 'INV-260330-0991',
    bookingDate: '28 Mar 2026 · 10:00 WIB',
    estimateDate: '28 Mar 2026',
    invoiceDate: '30 Mar 2026',
    repairMethod: 'Visit the repair center',
    status: 'Completed',
    customerName: 'Budi',
    customerEmail: 'budi@example.com',
    customerPhone: '+62-812-8899-1122',
    customerAddress: 'Jl. Merdeka No. 18, Jakarta Selatan',
    device: 'Samsung A32',
    service: 'Phone Service',
    estimateWorkDesc: 'Inspect charging port and battery health.',
    finalWorkDesc: 'Charging port replaced and battery tested.'
  }
};

function getBookingRecordByOrder(orderParam) {
  if (orderParam) {
    if (appState.bookingsByOrderId && appState.bookingsByOrderId[orderParam]) {
      return appState.bookingsByOrderId[orderParam];
    }
    if (SAMPLE_BOOKINGS_BY_ID[orderParam]) {
      return SAMPLE_BOOKINGS_BY_ID[orderParam];
    }
  }
  if (appState.lastBooking) {
    return appState.lastBooking;
  }
  return SAMPLE_BOOKINGS_BY_ID['RV-260410-1042'];
}

function getServicePartLabel(serviceCategory) {
  const cat = String(serviceCategory || '').toLowerCase();
  if (cat.includes('computer')) return 'Hardware components / parts';
  if (cat.includes('tv')) return 'Display panel / internal parts';
  return 'Display assembly / parts';
}

function initBookingConfirmation() {
  const orderIdEl = document.getElementById('conf-order-id');
  if (!orderIdEl) return;

  const params = new URLSearchParams(window.location.search);
  const orderParam = params.get('order');
  const record = getBookingRecordByOrder(orderParam);

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setText('conf-order-id', record.orderId);
  setText('conf-booking-date', record.bookingDate);
  setText('conf-repair-method', record.repairMethod);
  setText('conf-customer', `${record.customerName} · ${record.customerEmail}`);
  setText('conf-contact-address', `${record.customerPhone} · ${record.customerAddress}`);
  setText('conf-device', record.device);
  setText('conf-service', record.service);

  const invoiceBtn = document.getElementById('conf-view-invoice-btn');
  if (invoiceBtn) {
    invoiceBtn.href = `invoice.html?order=${encodeURIComponent(record.orderId)}&type=estimate`;
  }

  const trackBtn = document.getElementById('conf-track-order-btn');
  if (trackBtn) {
    trackBtn.href = `order-tracker.html?order=${encodeURIComponent(record.orderId)}`;
  }
}

let activeInvoiceRecord = null;
let activeInvoiceType = 'estimate'; // 'estimate' | 'final'

function initInvoicePage() {
  const titleEl = document.getElementById('inv-page-title');
  if (!titleEl) return;

  const params = new URLSearchParams(window.location.search);
  const orderParam = params.get('order');
  const typeParam = (params.get('type') || '').toLowerCase();

  activeInvoiceRecord = getBookingRecordByOrder(orderParam);
  activeInvoiceType = typeParam === 'final' ? 'final' : 'estimate';

  const trackerBtn = document.getElementById('inv-order-tracker-btn');
  if (trackerBtn) {
    trackerBtn.href = `order-tracker.html?order=${encodeURIComponent(activeInvoiceRecord.orderId)}${activeInvoiceType === 'final' ? '&state=completed' : ''}`;
  }

  renderInvoiceDocument();
}

function switchInvoiceType(type) {
  activeInvoiceType = type === 'final' ? 'final' : 'estimate';

  const url = new URL(window.location.href);
  url.searchParams.set('type', activeInvoiceType);
  if (activeInvoiceRecord) {
    url.searchParams.set('order', activeInvoiceRecord.orderId);
  }
  window.history.replaceState({}, '', url);

  renderInvoiceDocument();
}

function renderInvoiceDocument() {
  if (!activeInvoiceRecord) return;
  const r = activeInvoiceRecord;
  const isFinal = activeInvoiceType === 'final';
  const partLabel = getServicePartLabel(r.service);

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setText('inv-eyebrow-order', `ORDER ${r.orderId}`);
  setText('inv-page-title', isFinal ? 'Final invoice' : 'Booking estimate');

  const tabEst = document.getElementById('tab-inv-estimate');
  const tabFin = document.getElementById('tab-inv-final');
  if (tabEst) tabEst.classList.toggle('active', !isFinal);
  if (tabFin) tabFin.classList.toggle('active', isFinal);

  const noticeEl = document.getElementById('inv-notice-banner');
  if (noticeEl) {
    noticeEl.classList.toggle('final-mode', isFinal);
    noticeEl.textContent = isFinal
      ? 'Final invoice · Amount reflects the completed repair.'
      : 'Not a final invoice · Amounts are pending diagnosis and customer approval. No payment is due now.';
  }

  setText('inv-doc-number', isFinal ? `Invoice no. ${r.invoiceNo}` : `Estimate no. ${r.estimateNo}`);
  setText('inv-doc-order', `Order ID ${r.orderId}`);
  setText('inv-doc-date', isFinal ? `Invoice date ${r.invoiceDate}` : `Estimate date ${r.estimateDate}`);

  setText('inv-billed-customer', `${r.customerName} · ${r.customerEmail}`);
  setText('inv-billed-contact', `${r.customerPhone} · ${r.customerAddress}`);
  setText('inv-device-service', `${r.device} · ${r.service}`);
  setText('inv-device-work', isFinal ? r.finalWorkDesc : r.estimateWorkDesc);

  setText('inv-col-amount-header', isFinal ? 'FINAL AMOUNT' : 'ESTIMATED AMOUNT');

  const tbody = document.getElementById('inv-line-items-body');
  if (tbody) {
    if (isFinal) {
      tbody.innerHTML = `
        <tr>
          <td>${escapeHTML(partLabel)}</td>
          <td class="text-right">IDR 620,000</td>
        </tr>
        <tr>
          <td>Repair labor</td>
          <td class="text-right">IDR 150,000</td>
        </tr>
        <tr>
          <td>Service fee</td>
          <td class="text-right">IDR 50,000</td>
        </tr>
        <tr>
          <td>Discount</td>
          <td class="text-right">- IDR 20,000</td>
        </tr>
      `;
    } else {
      tbody.innerHTML = `
        <tr>
          <td>${escapeHTML(partLabel)}</td>
          <td class="text-right">Pending diagnosis</td>
        </tr>
        <tr>
          <td>Repair labor</td>
          <td class="text-right">Pending diagnosis</td>
        </tr>
        <tr>
          <td>Service fee</td>
          <td class="text-right">To be confirmed</td>
        </tr>
        <tr>
          <td>Discount</td>
          <td class="text-right">Not applied</td>
        </tr>
      `;
    }
  }

  setText('inv-total-label', isFinal ? 'TOTAL FINAL AMOUNT' : 'TOTAL ESTIMATED AMOUNT');
  setText('inv-total-value', isFinal ? 'IDR 800,000' : 'Not yet available');
  setText('inv-payment-badge', isFinal ? 'Paid · Sample payment' : 'Not yet payable');
}

function downloadInvoiceFile() {
  if (!activeInvoiceRecord) return;
  const r = activeInvoiceRecord;
  const isFinal = activeInvoiceType === 'final';
  const docNo = isFinal ? r.invoiceNo : r.estimateNo;
  const docTitle = isFinal ? 'FINAL INVOICE' : 'BOOKING ESTIMATE';

  const lines = [
    '====================================================',
    `REVERO — ${docTitle}`,
    'Electronics repair service · revero@gmail.com · +62-0000-000-000',
    '====================================================',
    `Document No. : ${docNo}`,
    `Order ID     : ${r.orderId}`,
    `Date         : ${isFinal ? r.invoiceDate : r.estimateDate}`,
    '',
    'BILLED TO:',
    `${r.customerName} (${r.customerEmail})`,
    `${r.customerPhone} · ${r.customerAddress}`,
    '',
    'DEVICE & SERVICE:',
    `${r.device} · ${r.service}`,
    `${isFinal ? r.finalWorkDesc : r.estimateWorkDesc}`,
    '',
    '----------------------------------------------------',
    isFinal
      ? `Display assembly / parts        : IDR 620,000
Repair labor                    : IDR 150,000
Service fee                     : IDR 50,000
Discount                        : - IDR 20,000
----------------------------------------------------
TOTAL FINAL AMOUNT              : IDR 800,000
Payment status                  : Paid · Sample payment`
      : `Display assembly / parts        : Pending diagnosis
Repair labor                    : Pending diagnosis
Service fee                     : To be confirmed
Discount                        : Not applied
----------------------------------------------------
TOTAL ESTIMATED AMOUNT          : Not yet available
Payment status                  : Not yet payable`,
    '===================================================='
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${docNo}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  showToast(`Mengunduh ${docNo}...`);
}


/* =========================================================
   ORDER TRACKER PAGE (order-tracker.html)
   ========================================================= */
let activeTrackerOrderId = 'RV-260410-1042';
let trackerPreviewCompleted = false;

const TRACKER_STEPS_TEMPLATE = [
  {
    title: 'Order Received',
    desc: 'Your booking is recorded and linked to the order ID.',
    completedTime: '10 Apr · 10:00 WIB'
  },
  {
    title: 'Device Inspection',
    desc: 'A technician checks the device and the reported issue.',
    completedTime: '10 Apr · 10:30 WIB'
  },
  {
    title: 'Diagnosis & Price Confirmation',
    desc: 'Review and approve the diagnosis and confirmed price.',
    completedTime: '10 Apr · 14:00 WIB'
  },
  {
    title: 'Repair in Progress',
    desc: 'The technician carries out the approved repair and runs checks.',
    completedTime: '11 Apr · 09:30 WIB'
  },
  {
    title: 'Ready for Pickup / Delivery',
    desc: 'The device passed its checks and is ready to return.',
    completedTime: '12 Apr · 11:40 WIB'
  },
  {
    title: 'Completed',
    desc: 'The device was returned and the order is closed.',
    completedTime: '12 Apr · 15:00 WIB'
  }
];

function initOrderTracker() {
  const titleEl = document.getElementById('tracker-page-title');
  if (!titleEl) return;

  const params = new URLSearchParams(window.location.search);
  const orderParam = (params.get('order') || '').trim();
  const stateParam = (params.get('state') || '').toLowerCase();

  if (orderParam) {
    activeTrackerOrderId = orderParam;
  } else if (appState.lastBooking && appState.lastBooking.orderId) {
    activeTrackerOrderId = appState.lastBooking.orderId;
  } else {
    activeTrackerOrderId = 'RV-260410-1042';
  }

  const record = getBookingRecordByOrder(activeTrackerOrderId);
  trackerPreviewCompleted =
    stateParam === 'completed' || String(record.status || '').toLowerCase().includes('complet');

  const searchInput = document.getElementById('tracker-search-input');
  if (searchInput) searchInput.value = record.orderId;

  if (!appState.isLoggedIn) {
    const homeLink = document.getElementById('tracker-sidebar-home');
    if (homeLink) {
      homeLink.href = 'index.html';
      const span = homeLink.querySelector('span');
      if (span) span.textContent = 'Back to Home';
    }
    const authBtn = document.getElementById('tracker-sidebar-auth-btn');
    if (authBtn) {
      authBtn.classList.remove('logout-btn');
      authBtn.onclick = () => {
        window.location.href = `login.html?redirect=${encodeURIComponent('order-tracker.html?order=' + record.orderId)}`;
      };
      const span = authBtn.querySelector('span');
      if (span) span.textContent = 'Login';
    }
  }

  renderOrderTracker();
}

function handleTrackOrderSearch(event) {
  event.preventDefault();
  const inputEl = document.getElementById('tracker-search-input');
  const queryId = (inputEl?.value || '').trim().toUpperCase();
  if (!queryId) return;

  const knownInSample = Boolean(SAMPLE_BOOKINGS_BY_ID[queryId]);
  const knownInCustom = Boolean(appState.bookingsByOrderId && appState.bookingsByOrderId[queryId]);
  const knownInRecent = (appState.recentOrders || []).some((o) => o.code.toUpperCase() === queryId);

  if (!knownInSample && !knownInCustom && !knownInRecent) {
    showToast(`Order ID "${queryId}" tidak ditemukan. Menampilkan pesanan sampel.`);
    return;
  }

  activeTrackerOrderId = queryId;
  const record = getBookingRecordByOrder(activeTrackerOrderId);
  trackerPreviewCompleted = String(record.status || '').toLowerCase().includes('complet');

  const url = new URL(window.location.href);
  url.searchParams.set('order', record.orderId);
  window.history.replaceState({}, '', url);

  renderOrderTracker();
  showToast(`Menampilkan progres untuk ${record.orderId}`);
}

function toggleTrackerCompletedPreview() {
  trackerPreviewCompleted = !trackerPreviewCompleted;
  renderOrderTracker();
}

function renderOrderTracker() {
  const record = getBookingRecordByOrder(activeTrackerOrderId);
  const isCompleted = trackerPreviewCompleted;

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setText('tracker-page-title', isCompleted ? 'Order completed' : 'Order tracker');
  setText(
    'tracker-page-subtitle',
    isCompleted
      ? 'Your device was returned and the repair is closed.'
      : 'Search by Order ID and follow your repair from booking to completion.'
  );

  setText(
    'tracker-timeline-sub',
    isCompleted ? 'All six steps completed' : 'Step 2 of 6 · Device inspection'
  );

  const stepsContainer = document.getElementById('tracker-steps-list');
  if (stepsContainer) {
    stepsContainer.innerHTML = TRACKER_STEPS_TEMPLATE.map((step, idx) => {
      let stateClass = 'is-pending';
      let tagText = 'PENDING';
      let timeText = 'Date & time TBD';
      let iconSvg =
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>';

      if (isCompleted || idx === 0) {
        stateClass = 'is-completed';
        tagText = 'COMPLETED';
        timeText = idx === 0 ? record.bookingDate.replace('2026 · ', '· ') : step.completedTime;
        iconSvg =
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>';
      } else if (idx === 1) {
        stateClass = 'is-current';
        tagText = 'CURRENT STEP';
        timeText = '10 Apr · 10:30 WIB';
        iconSvg =
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>';
      }

      const connector =
        idx < TRACKER_STEPS_TEMPLATE.length - 1 ? '<div class="rv-timeline-connector"></div>' : '';

      return `
        <div class="rv-timeline-step ${stateClass}">
          <div class="rv-step-left">
            <span class="rv-step-circle" aria-hidden="true">${iconSvg}</span>
            <div class="rv-step-text">
              <h3>${escapeHTML(step.title)}</h3>
              <p>${escapeHTML(step.desc)}</p>
            </div>
          </div>
          <div class="rv-step-right">
            <span class="rv-step-tag">${tagText}</span>
            <span class="rv-step-time">${escapeHTML(timeText)}</span>
          </div>
        </div>
        ${connector}
      `;
    }).join('');
  }

  setText('trk-info-order-id', record.orderId);
  setText('trk-info-device', record.device);
  setText('trk-info-service', record.service);
  setText('trk-info-booked', record.bookingDate);

  setText('trk-info-est-label', isCompleted ? 'Completion date' : 'Estimated completion');
  setText(
    'trk-info-est-value',
    isCompleted ? '12 Apr 2026 · 15:00 WIB' : '12 Apr 2026 · Subject to diagnosis'
  );

  const statusPill = document.getElementById('trk-info-status-pill');
  if (statusPill) {
    statusPill.textContent = isCompleted ? 'Completed' : 'Device inspection';
    statusPill.className = isCompleted ? 'rv-status-pill-muted' : 'rv-dark-status-pill';
  }

  const invBtn = document.getElementById('trk-view-invoice-btn');
  if (invBtn) {
    invBtn.href = `invoice.html?order=${encodeURIComponent(record.orderId)}&type=${isCompleted ? 'final' : 'estimate'}`;
  }

  const detBtn = document.getElementById('trk-order-details-btn');
  if (detBtn) {
    detBtn.href = `orders.html?order=${encodeURIComponent(record.orderId)}&state=${isCompleted ? 'completed' : 'active'}`;
  }

  const toggleBtn = document.getElementById('tracker-toggle-state-btn');
  const toggleHint = document.getElementById('tracker-toggle-hint');
  if (toggleBtn) {
    toggleBtn.textContent = isCompleted ? 'Back to in-progress example' : 'Preview completed state';
  }
  if (toggleHint) {
    toggleHint.classList.toggle('hidden', isCompleted);
  }
}

/* =========================================================
   MY ORDERS & ORDER DETAILS PAGE (orders.html)
   ========================================================= */
let previewEmptyOrdersMode = false;

function initOrdersPage() {
  const listView = document.getElementById('orders-list-view');
  const detailsView = document.getElementById('order-details-view');
  if (!listView || !detailsView) return;

  renderMyOrdersList();

  const params = new URLSearchParams(window.location.search);
  const orderParam = params.get('order');
  const stateParam = (params.get('state') || '').toLowerCase();

  if (orderParam) {
    openOrderDetails(orderParam, stateParam === 'completed');
  }
}

function resetOrdersFilters() {
  const searchInput = document.getElementById('orders-search-input');
  const statusSelect = document.getElementById('orders-status-filter');
  if (searchInput) searchInput.value = '';
  if (statusSelect) statusSelect.value = 'all';
  renderMyOrdersList();
}

function renderMyOrdersList() {
  const emptyCard = document.getElementById('orders-empty-card');
  const listContainer = document.getElementById('orders-populated-list');
  const countHeading = document.getElementById('orders-count-heading');
  if (!emptyCard || !listContainer) return;

  const allOrders = appState.recentOrders || [];
  const query = (document.getElementById('orders-search-input')?.value || '').trim().toLowerCase();
  const statusFilter = document.getElementById('orders-status-filter')?.value || 'all';

  const filteredOrders = allOrders.filter((item) => {
    const matchesStatus =
      statusFilter === 'all' ||
      String(item.status || '').toLowerCase() === statusFilter.toLowerCase();
    const matchesQuery =
      !query ||
      String(item.code || '').toLowerCase().includes(query) ||
      String(item.device || '').toLowerCase().includes(query) ||
      String(item.category || '').toLowerCase().includes(query);
    return matchesStatus && matchesQuery;
  });

  if (countHeading) {
    countHeading.textContent = `${filteredOrders.length} ${filteredOrders.length === 1 ? 'order' : 'orders'}`;
  }

  const showEmpty = filteredOrders.length === 0;
  emptyCard.classList.toggle('hidden', !showEmpty);
  listContainer.classList.toggle('hidden', showEmpty);

  if (showEmpty) {
    const titleEl = document.getElementById('orders-empty-title');
    const descEl = document.getElementById('orders-empty-desc');
    const resetBtn = document.getElementById('orders-reset-filter-btn');
    const bookBtn = document.getElementById('orders-book-repair-btn');

    if (allOrders.length > 0) {
      if (titleEl) titleEl.textContent = 'No matching repair orders';
      if (descEl) descEl.textContent = 'Try a different Order ID, device name, or status filter.';
      if (resetBtn) resetBtn.classList.remove('hidden');
      if (bookBtn) bookBtn.classList.add('hidden');
    } else {
      if (titleEl) titleEl.textContent = 'No repair orders yet';
      if (descEl) descEl.textContent = 'Once you book a repair, your order and its updates will appear here.';
      if (resetBtn) resetBtn.classList.add('hidden');
      if (bookBtn) bookBtn.classList.remove('hidden');
    }
    return;
  }

  listContainer.innerHTML = filteredOrders
    .map((item) => {
      const isCompleted = String(item.status || '').toLowerCase().includes('complet');
      const invType = isCompleted ? 'final' : 'estimate';
      return `
        <div class="rv-myorder-outer-card">
          <div class="rv-myorder-inner-card">
            <div class="ro-col-main">
              <strong>${escapeHTML(item.device)}</strong>
              <span>${escapeHTML(item.code)} &middot; ${escapeHTML(item.category)}</span>
            </div>
            <div class="ro-col">
              <span class="ro-label">BOOKED</span>
              <strong>${escapeHTML(item.booked)}</strong>
            </div>
            <div class="ro-col">
              <span class="ro-label">TOTAL / ESTIMATE</span>
              <strong>${escapeHTML(item.estimate)}</strong>
            </div>
            <div class="ro-col">
              <span class="ro-label">STATUS</span>
              <strong>${escapeHTML(item.status)}</strong>
            </div>
          </div>

          <div class="rv-myorder-actions">
            <button type="button" class="rv-btn-secondary" onclick="openOrderDetails('${escapeHTML(item.code)}')">
              View Details
            </button>
            <a href="invoice.html?order=${encodeURIComponent(item.code)}&type=${invType}" class="rv-btn-secondary">
              View Invoice
            </a>
          </div>
        </div>
      `;
    })
    .join('');
}

function openOrderDetails(orderCode, forceCompleted = false) {
  const listView = document.getElementById('orders-list-view');
  const detailsView = document.getElementById('order-details-view');
  if (!listView || !detailsView) return;

  const record = getBookingRecordByOrder(orderCode);
  const isCompleted =
    forceCompleted || String(record.status || '').toLowerCase().includes('complet');

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setText('od-eyebrow', `ORDER ${record.orderId}`);
  setText(
    'od-subtitle',
    isCompleted
      ? `${record.device} · ${record.service} · Completed ${record.invoiceDate}`
      : `${record.device} · ${record.service} · Booked ${record.estimateDate}`
  );

  const badgeEl = document.getElementById('od-status-badge');
  if (badgeEl) {
    const activeStatusLabel =
      !record.status || record.status === 'Order received' ? 'Device inspection' : record.status;
    badgeEl.textContent = isCompleted ? 'Completed' : activeStatusLabel;
    badgeEl.className = isCompleted ? 'rv-status-pill-muted' : 'rv-dark-status-pill';
  }

  const trackerBtn = document.getElementById('od-tracker-btn');
  if (trackerBtn) {
    trackerBtn.href = `order-tracker.html?order=${encodeURIComponent(record.orderId)}${isCompleted ? '&state=completed' : ''}`;
  }

  const invoiceBtn = document.getElementById('od-invoice-btn');
  if (invoiceBtn) {
    invoiceBtn.href = `invoice.html?order=${encodeURIComponent(record.orderId)}&type=${isCompleted ? 'final' : 'estimate'}`;
  }

  setText('od-customer-name', `${record.customerName} · ${record.customerEmail}`);
  setText('od-customer-contact', `${record.customerPhone} · ${record.customerAddress}`);
  setText('od-device', record.device);
  setText('od-service-method', `${record.service} · ${record.repairMethod}`);

  setText(
    'od-reported-problem',
    record.orderId === 'RV-260410-1042'
      ? 'Screen cracked after a drop. Touch still responds.'
      : record.estimateWorkDesc
  );

  setText(
    'od-tech-notes',
    isCompleted
      ? 'Display assembly replaced. Touch, brightness, and display passed the post-repair checks.'
      : 'Device received for inspection. Diagnosis and parts requirements have not been confirmed.'
  );

  setText('od-cost-parts', isCompleted ? 'IDR 620,000' : 'Pending diagnosis');
  setText('od-cost-labor', isCompleted ? 'IDR 150,000' : 'Pending diagnosis');
  setText('od-cost-fee', isCompleted ? 'IDR 50,000' : 'To be confirmed');
  setText('od-cost-discount', isCompleted ? '- IDR 20,000' : 'Not applied');
  setText('od-cost-total-label', isCompleted ? 'Total final amount' : 'Total estimated amount');
  setText('od-cost-total', isCompleted ? 'IDR 800,000' : 'Not yet available');
  setText(
    'od-payment-info',
    isCompleted
      ? `Paid · OR-2026-0412 · ${record.invoiceDate}`
      : 'No payment due. Final cost requires approval after diagnosis.'
  );

  const url = new URL(window.location.href);
  url.searchParams.set('order', record.orderId);
  if (isCompleted) {
    url.searchParams.set('state', 'completed');
  } else {
    url.searchParams.delete('state');
  }
  window.history.replaceState({}, '', url);

  listView.classList.add('hidden');
  detailsView.classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function backToOrdersList() {
  const listView = document.getElementById('orders-list-view');
  const detailsView = document.getElementById('order-details-view');
  if (!listView || !detailsView) return;

  const url = new URL(window.location.href);
  url.searchParams.delete('order');
  url.searchParams.delete('state');
  window.history.replaceState({}, '', url);

  detailsView.classList.add('hidden');
  listView.classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* =========================================================
   CUSTOMER PROFILE PAGE (profile.html)
   ========================================================= */
let isInlineProfileEditing = false;

function initProfilePage() {
  const nameValEl = document.getElementById('prof-val-name');
  if (!nameValEl) return;

  syncProfilePageUI();
}

function syncProfilePageUI() {
  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setText('prof-val-name', appState.user.name || 'Budi');
  setText('prof-val-email', appState.user.email || 'budi@example.com');
  setText('prof-val-phone', appState.user.phone || '+62-0000-000-000');
  setText('prof-val-address', appState.user.address || '[Street, city, and postal code]');
  syncUserUI();
}

function toggleInlineProfileEdit(forceState) {
  const readGrid = document.getElementById('profile-readonly-grid');
  const editForm = document.getElementById('profile-edit-form');
  const toggleBtn = document.getElementById('btn-toggle-profile-edit');
  if (!readGrid || !editForm) return;

  isInlineProfileEditing = typeof forceState === 'boolean' ? forceState : !isInlineProfileEditing;

  if (isInlineProfileEditing) {
    document.getElementById('prof-in-name').value = appState.user.name || 'Budi';
    document.getElementById('prof-in-email').value = appState.user.email || 'budi@example.com';
    document.getElementById('prof-in-phone').value = appState.user.phone || '+62-0000-000-000';
    document.getElementById('prof-in-address').value = appState.user.address || '[Street, city, and postal code]';
  }

  readGrid.classList.toggle('hidden', isInlineProfileEditing);
  editForm.classList.toggle('hidden', !isInlineProfileEditing);
  if (toggleBtn) {
    toggleBtn.classList.toggle('hidden', isInlineProfileEditing);
  }
}

function saveInlineProfileEdit(event) {
  event.preventDefault();
  appState.user.name = document.getElementById('prof-in-name').value.trim();
  appState.user.email = document.getElementById('prof-in-email').value.trim();
  appState.user.phone = document.getElementById('prof-in-phone').value.trim();
  appState.user.address = document.getElementById('prof-in-address').value.trim();

  saveState(appState);
  syncProfilePageUI();
  toggleInlineProfileEdit(false);
  showToast('Profil berhasil diperbarui!');
}

function handleChangePasswordSubmit(event) {
  event.preventDefault();
  const currentPw = document.getElementById('pw-current').value;
  const newPw = document.getElementById('pw-new').value;
  const confirmPw = document.getElementById('pw-confirm').value;

  if (!currentPw) {
    showToast('Masukkan password saat ini.');
    return;
  }
  if (newPw.length < 6) {
    showToast('Password baru minimal 6 karakter.');
    return;
  }
  if (newPw !== confirmPw) {
    showToast('Konfirmasi password baru tidak cocok.');
    return;
  }

  appState.user.password = newPw;
  saveState(appState);
  document.getElementById('pw-current').value = '';
  document.getElementById('pw-new').value = '';
  document.getElementById('pw-confirm').value = '';
  showToast('Password akun berhasil diperbarui!');
}

/* =========================================================
   LOYALTY CARD & REDEEM REWARDS PAGE (loyalty.html)
   ========================================================= */
let isLoyaltyRedeemMode = false;


function renderClaimedVouchers() {
  const section = document.getElementById('redeemed-vouchers-section');
  const listEl = document.getElementById('redeemed-vouchers-list');
  if (!section || !listEl) return;

  const vouchers = appState.redeemedVouchers || [];
  if (vouchers.length === 0) {
    section.classList.add('hidden');
    return;
  }

  section.classList.remove('hidden');
  listEl.innerHTML = vouchers
    .map(
      (v) => `
      <div class="recent-order-row" style="cursor: default;">
        <div class="ro-col-main">
          <strong>${escapeHTML(v.title)}</strong>
          <span>Claimed on ${escapeHTML(v.claimedAt)} &bull; ${escapeHTML(String(v.pointsUsed))} points</span>
        </div>
        <div class="ro-col">
          <span class="ro-label">VOUCHER CODE</span>
          <span class="rv-voucher-badge">${escapeHTML(v.code)}</span>
        </div>
        <div class="ro-col">
          <span class="ro-label">STATUS</span>
          <strong>Ready to use</strong>
        </div>
        <div class="ro-col">
          <span class="ro-label">ACTION</span>
          <a href="services.html" class="ro-invoice-link">Use in Booking &rarr;</a>
        </div>
      </div>
    `
    )
    .join('');
}

function initLoyaltyPage() {
  const titleEl = document.getElementById('loyalty-page-title');
  if (!titleEl) return;

  const params = new URLSearchParams(window.location.search);
  isLoyaltyRedeemMode = (params.get('mode') || '').toLowerCase() === 'redeem';
  renderLoyaltyModeUI();
  renderClaimedVouchers();
}

function toggleLoyaltyRedeemMode() {
  isLoyaltyRedeemMode = !isLoyaltyRedeemMode;
  const url = new URL(window.location.href);
  if (isLoyaltyRedeemMode) {
    url.searchParams.set('mode', 'redeem');
  } else {
    url.searchParams.delete('mode');
  }
  window.history.replaceState({}, '', url);
  renderLoyaltyModeUI();
}

function renderLoyaltyModeUI() {
  const titleEl = document.getElementById('loyalty-page-title');
  const subtitleEl = document.getElementById('loyalty-page-subtitle');
  const toggleBtn = document.getElementById('btn-toggle-redeem-mode');
  if (!titleEl) return;

  titleEl.textContent = isLoyaltyRedeemMode ? 'Redeem rewards' : 'Loyalty card';
  if (subtitleEl) {
    subtitleEl.textContent = isLoyaltyRedeemMode
      ? 'Use points on an available reward. Reward terms are illustrative.'
      : 'View your membership, points, and available rewards.';
  }

  document.querySelectorAll('.rv-reward-redeem-btn').forEach((btn) => {
    btn.classList.toggle('hidden', !isLoyaltyRedeemMode);
  });

  if (toggleBtn) {
    toggleBtn.textContent = isLoyaltyRedeemMode ? 'Back to loyalty card' : 'Redeem rewards';
    toggleBtn.className = isLoyaltyRedeemMode ? 'rv-btn-secondary' : 'rv-btn-primary';
  }
}


/* =========================================================
   LANDING PAGE REVIEWS TOGGLE (index.html)
   ========================================================= */
function toggleExtraReviews() {
  const extraGrid = document.getElementById('extra-reviews');
  const toggleBtn = document.getElementById('btn-toggle-reviews');
  if (!extraGrid || !toggleBtn) return;

  const isHidden = extraGrid.classList.contains('hidden');
  extraGrid.classList.toggle('hidden', !isHidden);
  toggleBtn.textContent = isHidden ? 'See Less' : 'See More';
}
