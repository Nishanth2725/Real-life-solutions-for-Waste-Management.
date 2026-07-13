// Initialize Lucide Icons
document.addEventListener('DOMContentLoaded', () => {
  lucide.createIcons();
  initTheme();
  initCounters();
  initMap();
  initCharts();
  initChatbot();
  initCitizenPortal();
  initCalculator();
  setDashboardRole('admin'); // Default role
});

// ==========================================
// Theme (Light / Dark Mode) Toggle
// ==========================================
function initTheme() {
  const themeToggleBtn = document.getElementById('theme-toggle');
  const mobileThemeToggleBtn = document.getElementById('mobile-theme-toggle');
  
  const toggleTheme = () => {
    if (document.documentElement.classList.contains('dark')) {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('color-theme', 'light');
      updateMapTheme(false);
    } else {
      document.documentElement.classList.add('dark');
      localStorage.setItem('color-theme', 'dark');
      updateMapTheme(true);
    }
  };

  // Set initial state
  const isDark = localStorage.getItem('color-theme') === 'dark' || 
                 (!('color-theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches);
  
  if (isDark) {
    document.documentElement.classList.add('dark');
    updateMapTheme(true);
  } else {
    document.documentElement.classList.remove('dark');
    updateMapTheme(false);
  }

  if (themeToggleBtn) themeToggleBtn.addEventListener('click', toggleTheme);
  if (mobileThemeToggleBtn) mobileThemeToggleBtn.addEventListener('click', toggleTheme);
}

// Mobile Menu Button Logic
const mobileMenuBtn = document.getElementById('mobile-menu-btn');
const mobileMenu = document.getElementById('mobile-menu');
if (mobileMenuBtn && mobileMenu) {
  mobileMenuBtn.addEventListener('click', () => {
    mobileMenu.classList.toggle('hidden');
  });
}

// ==========================================
// Animated Statistic Counters
// ==========================================
function initCounters() {
  const counters = document.querySelectorAll('.counter');
  
  const runCounter = (counter) => {
    const target = +counter.getAttribute('data-target');
    const count = +counter.innerText;
    const speed = 200; // lower is faster
    const increment = target / speed;
    
    if (count < target) {
      counter.innerText = Math.ceil(count + increment);
      setTimeout(() => runCounter(counter), 15);
    } else {
      counter.innerText = target;
    }
  };

  // Use Intersection Observer to animate when visible
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        runCounter(entry.target);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });

  counters.forEach(counter => observer.observe(counter));
}

// ==========================================
// Leaflet Map & Smart IoT Bins / Trucks Simulation
// ==========================================
let map;
let mapTiles;
let binMarkers = [];
let truckMarkers = [];
let activeRole = 'admin';
let activeSidebarTab = 'sensors';

// Silicon Valley Coordinates
const centerCoords = [37.3382, -121.8863];

// Simulated IoT Smart Bins Database
let binsData = [
  { id: 101, name: "Bin SV-101", lat: 37.3412, lng: -121.8903, fillLevel: 42, temp: 22, type: "Recycle", battery: 94 },
  { id: 102, name: "Bin SV-102", lat: 37.3352, lng: -121.8823, fillLevel: 88, temp: 26, type: "Landfill", battery: 89 },
  { id: 103, name: "Bin SV-103", lat: 37.3332, lng: -121.8923, fillLevel: 15, temp: 20, type: "Organics", battery: 97 },
  { id: 104, name: "Bin SV-104", lat: 37.3442, lng: -121.8813, fillLevel: 62, temp: 24, type: "Plastic", battery: 76 },
  { id: 105, name: "Bin SV-105", lat: 37.3392, lng: -121.8753, fillLevel: 94, temp: 31, type: "Recycle", battery: 82 }
];

// Simulated Trucks
let trucksData = [
  { id: 1, name: "EcoTruck Alpha", lat: 37.3392, lng: -121.8993, capacity: 60, status: "Active Route B", angle: 45 },
  { id: 2, name: "EcoTruck Beta", lat: 37.3312, lng: -121.8713, capacity: 15, status: "Returning to Depot", angle: 180 }
];

function initMap() {
  const mapElement = document.getElementById('live-map');
  if (!mapElement) return;

  // Clear loading layout
  mapElement.innerHTML = '';

  // Initialize Map
  map = L.map('live-map', {
    zoomControl: true,
    scrollWheelZoom: false
  }).setView(centerCoords, 14);

  // Add Default tiles
  mapTiles = L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; <a href="https://carto.com/">CARTO</a>'
  }).addTo(map);

  // Update theme based on layout
  const isDark = document.documentElement.classList.contains('dark');
  updateMapTheme(isDark);

  // Populate Bins & Trucks on Map
  renderBins();
  renderTrucks();

  // Map Click Listener for Citizen Portal coordinate assignment
  map.on('click', (e) => {
    const coordsInput = document.getElementById('report-coords');
    if (coordsInput) {
      const lat = e.latlng.lat.toFixed(4);
      const lng = e.latlng.lng.toFixed(4);
      coordsInput.value = `${lat}, ${lng}`;
      showToast("Pinned coordinate on map: " + coordsInput.value, "info");
    }
  });

  // Start Truck simulation path animation
  setInterval(simulateTruckMovement, 4000);
}

function updateMapTheme(isDark) {
  if (!mapTiles) return;
  
  const tileUrl = isDark 
    ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
    : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
  
  mapTiles.setUrl(tileUrl);
}

// Render smart bins as custom circle markers with glowing pulse animations
function renderBins() {
  // Clear old markers
  binMarkers.forEach(m => map.removeLayer(m));
  binMarkers = [];

  binsData.forEach(bin => {
    // Determine color based on fill level
    let color = '#10b981'; // Green (0-50)
    if (bin.fillLevel >= 80) {
      color = '#f43f5e'; // Red (80-100)
    } else if (bin.fillLevel >= 50) {
      color = '#eab308'; // Yellow (50-80)
    }

    // Custom HTML marker
    const pulseElement = bin.fillLevel >= 80 ? `<div class="bin-pulse" style="background-color: ${color}"></div>` : '';
    const markerHtml = `
      <div class="custom-bin-marker w-7 h-7 flex items-center justify-center rounded-full" style="border: 2.5px solid ${color};">
        ${pulseElement}
        <div class="w-3.5 h-3.5 rounded-full" style="background-color: ${color};"></div>
      </div>
    `;

    const customIcon = L.divIcon({
      html: markerHtml,
      className: 'bg-transparent',
      iconSize: [28, 28]
    });

    const marker = L.marker([bin.lat, bin.lng], { icon: customIcon })
      .addTo(map)
      .bindPopup(`
        <div class="space-y-2 p-1 text-slate-800 dark:text-slate-100">
          <div class="flex items-center justify-between gap-6">
            <span class="font-display font-bold text-sm text-slate-900 dark:text-white">${bin.name}</span>
            <span class="px-2 py-0.5 rounded text-[10px] font-bold text-white bg-slate-500">${bin.type}</span>
          </div>
          <div class="h-px bg-slate-200 dark:bg-slate-700 my-1"></div>
          <div class="grid grid-cols-2 gap-2 text-xs">
            <div>Fill Level: <strong class="text-slate-900 dark:text-white" style="color: ${color}">${bin.fillLevel}%</strong></div>
            <div>Temperature: <strong class="text-slate-900 dark:text-white">${bin.temp}°C</strong></div>
            <div>Battery: <strong class="text-slate-900 dark:text-white">${bin.battery}%</strong></div>
            <div>Status: <strong class="text-slate-900 dark:text-white">${bin.fillLevel >= 80 ? 'Critical' : 'Stable'}</strong></div>
          </div>
        </div>
      `);

    binMarkers.push(marker);
  });

  // Re-build sensor list UI in sidebar
  updateSensorListUI();
}

// Render waste collection vehicles
function renderTrucks() {
  truckMarkers.forEach(m => map.removeLayer(m));
  truckMarkers = [];

  trucksData.forEach(truck => {
    // Custom SVG HTML icon for the truck
    const markerHtml = `
      <div class="p-1.5 rounded-xl bg-gradient-to-tr from-cyan-500 to-blue-500 border-2 border-white shadow-lg text-white group-hover:scale-110 transition-transform">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <rect x="1" y="3" width="15" height="13" rx="2" ry="2" />
          <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
          <circle cx="5.5" cy="18.5" r="2.5" />
          <circle cx="18.5" cy="18.5" r="2.5" />
        </svg>
      </div>
    `;

    const customIcon = L.divIcon({
      html: markerHtml,
      className: 'bg-transparent',
      iconSize: [32, 32]
    });

    const marker = L.marker([truck.lat, truck.lng], { icon: customIcon })
      .addTo(map)
      .bindPopup(`
        <div class="space-y-1.5 p-1">
          <div class="font-display font-bold text-sm text-cyan-600 dark:text-cyan-400">${truck.name}</div>
          <div class="h-px bg-slate-200 dark:bg-slate-700 my-1"></div>
          <div class="text-xs text-slate-600 dark:text-slate-300">
            <div>Current Load: <strong>${truck.capacity}%</strong></div>
            <div>Activity: <strong>${truck.status}</strong></div>
          </div>
        </div>
      `);

    truckMarkers.push(marker);
  });
}

// Animate Truck positions along simulated paths to indicate GPS updates
function simulateTruckMovement() {
  trucksData.forEach((truck, index) => {
    // Minor changes in coordinate paths
    if (index === 0) {
      // Truck 1 moves slightly east and north
      truck.lat += (Math.random() - 0.4) * 0.002;
      truck.lng += (Math.random() - 0.4) * 0.002;
      // boundary check
      if (Math.abs(truck.lat - centerCoords[0]) > 0.03) truck.lat = centerCoords[0] + 0.005;
      if (Math.abs(truck.lng - centerCoords[1]) > 0.03) truck.lng = centerCoords[1] - 0.005;
    } else {
      // Truck 2 moves slightly west and south
      truck.lat += (Math.random() - 0.6) * 0.002;
      truck.lng += (Math.random() - 0.6) * 0.002;
      // boundary check
      if (Math.abs(truck.lat - centerCoords[0]) > 0.03) truck.lat = centerCoords[0] - 0.01;
      if (Math.abs(truck.lng - centerCoords[1]) > 0.03) truck.lng = centerCoords[1] + 0.01;
    }
  });

  if (map) renderTrucks();
}

// Apply Smart route recalculation
function applyAIRoute() {
  showToast("Calculating optimal collection route utilizing AI pathfinding...", "info");
  
  setTimeout(() => {
    // Generate new insights in log
    const alertBox = document.getElementById('alerts-log-container');
    if (alertBox) {
      const entry = document.createElement('div');
      entry.className = "p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200/50 dark:border-emerald-900/40 text-emerald-800 dark:text-emerald-300 text-[11px] leading-relaxed flex items-start gap-2 animate-float";
      entry.innerHTML = `
        <i data-lucide="check-circle" class="w-4 h-4 text-emerald-500 mt-0.5 shrink-0"></i>
        <div>
          <strong>AI Route Recalculated:</strong> collection paths optimized. Truck Alpha redirected to Sector 3. Fuel savings index upgraded to **44%**.
        </div>
      `;
      alertBox.prepend(entry);
      lucide.createIcons();
    }
    
    // Update live metrics on dashboard
    document.getElementById('metric-fuel').innerText = "358 Liters";
    document.getElementById('metric-fuel').classList.add('text-emerald-500');
    
    showToast("Route recalculation loaded. Truck coordinates adjusted.", "success");
  }, 1500);
}

// Trigger simulated sensor fill-level spikes
function triggerSimulatedFill() {
  binsData.forEach(bin => {
    // Increase random fill levels
    bin.fillLevel = Math.min(100, bin.fillLevel + Math.round(Math.random() * 15));
    // simulate minor temp fluctuations
    bin.temp = Math.max(18, Math.min(38, bin.temp + Math.round((Math.random() - 0.5) * 3)));
  });

  renderBins();
  showToast("IoT Sensors updated with telemetry broadcast.", "success");
}

// Simulate dispatching a third vehicle
function triggerDispatchTruck() {
  if (trucksData.length >= 4) {
    showToast("All available backup vehicles are active on routes.", "warning");
    return;
  }

  const newTruck = {
    id: trucksData.length + 1,
    name: `EcoTruck ${trucksData.length === 2 ? 'Gamma' : 'Delta'}`,
    lat: centerCoords[0] + (Math.random() - 0.5) * 0.01,
    lng: centerCoords[1] + (Math.random() - 0.5) * 0.01,
    capacity: 0,
    status: "Dispatched to Sector 5",
    angle: 0
  };

  trucksData.push(newTruck);
  renderTrucks();
  
  // update metric counter
  document.getElementById('metric-trucks').innerText = `${trucksData.length} / 10`;
  showToast(`Dispatched ${newTruck.name} to urgent Sector coordinates.`, "success");
}

// ==========================================
// Dashboard Sidebar Navigation & Dynamic List
// ==========================================
function setSidebarTab(tabName) {
  activeSidebarTab = tabName;
  const tabSensors = document.getElementById('sidebar-tab-sensors');
  const tabAlerts = document.getElementById('sidebar-tab-alerts');
  const contentSensors = document.getElementById('sidebar-content-sensors');
  const contentAlerts = document.getElementById('sidebar-content-alerts');

  if (tabName === 'sensors') {
    tabSensors.className = "flex-1 pb-2 font-bold text-xs uppercase tracking-wide border-b-2 border-emerald-500 text-emerald-600 dark:text-emerald-400";
    tabAlerts.className = "flex-1 pb-2 font-bold text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400";
    contentSensors.classList.remove('hidden');
    contentAlerts.classList.add('hidden');
  } else {
    tabAlerts.className = "flex-1 pb-2 font-bold text-xs uppercase tracking-wide border-b-2 border-emerald-500 text-emerald-600 dark:text-emerald-400";
    tabSensors.className = "flex-1 pb-2 font-bold text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400";
    contentAlerts.classList.remove('hidden');
    contentSensors.classList.add('hidden');
  }
}

function updateSensorListUI() {
  const container = document.getElementById('sidebar-content-sensors');
  if (!container) return;

  container.innerHTML = '';
  
  // sort bins by fill level descending
  const sortedBins = [...binsData].sort((a, b) => b.fillLevel - a.fillLevel);

  sortedBins.forEach(bin => {
    let pctColor = "text-emerald-500";
    let pctBg = "bg-emerald-500/10";
    let borderStyle = "border-slate-200 dark:border-slate-800";
    
    if (bin.fillLevel >= 80) {
      pctColor = "text-rose-500";
      pctBg = "bg-rose-500/10";
      borderStyle = "border-rose-200 dark:border-rose-950/30 bg-rose-50/20 dark:bg-rose-950/5";
    } else if (bin.fillLevel >= 50) {
      pctColor = "text-amber-500";
      pctBg = "bg-amber-500/10";
    }

    const item = document.createElement('div');
    item.className = `p-3 rounded-xl border ${borderStyle} flex items-center justify-between text-xs transition-colors hover:bg-slate-100 dark:hover:bg-slate-800/50 cursor-pointer`;
    item.onclick = () => {
      // Pan map to marker coordinates
      map.setView([bin.lat, bin.lng], 16);
      showToast(`Panning to ${bin.name}`, "info");
    };

    item.innerHTML = `
      <div class="space-y-1">
        <div class="font-bold text-slate-800 dark:text-slate-200">${bin.name}</div>
        <div class="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-2">
          <span>Batt: ${bin.battery}%</span>
          <span>Temp: ${bin.temp}°C</span>
        </div>
      </div>
      <div class="px-3 py-1.5 rounded-lg ${pctBg} ${pctColor} font-display font-extrabold text-sm text-right">
        ${bin.fillLevel}%
      </div>
    `;

    container.appendChild(item);
  });
}

// ==========================================
// Role Switcher Simulation
// ==========================================
function setDashboardRole(role) {
  activeRole = role;
  
  const btnCitizen = document.getElementById('role-btn-citizen');
  const btnOperator = document.getElementById('role-btn-operator');
  const btnAdmin = document.getElementById('role-btn-admin');
  
  const adminPanel = document.getElementById('admin-controls-panel');
  const citizenPanel = document.getElementById('citizen-controls-panel');
  const operatorPanel = document.getElementById('operator-controls-panel');

  // Clear active tab styles
  [btnCitizen, btnOperator, btnAdmin].forEach(btn => {
    if (btn) btn.className = "px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all text-slate-700 dark:text-slate-300";
  });

  // Assign tab style to selected role button
  const currentBtn = document.getElementById(`role-btn-${role}`);
  if (currentBtn) currentBtn.className = "tab-active px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all";

  // Control side panels
  if (role === 'admin') {
    if (adminPanel) adminPanel.classList.remove('hidden');
    if (citizenPanel) citizenPanel.classList.add('hidden');
    if (operatorPanel) operatorPanel.classList.add('hidden');
    showToast("Access Granted: Admin Control Center enabled.", "success");
  } else if (role === 'operator') {
    if (adminPanel) adminPanel.classList.add('hidden');
    if (citizenPanel) citizenPanel.classList.add('hidden');
    if (operatorPanel) operatorPanel.classList.remove('hidden');
    showToast("Operator view loaded. Checking designated routes...", "info");
  } else {
    if (adminPanel) adminPanel.classList.add('hidden');
    if (citizenPanel) citizenPanel.classList.remove('hidden');
    if (operatorPanel) operatorPanel.classList.add('hidden');
    showToast("Logged in as Citizen. Read-only map sensor nodes.", "info");
  }
}

// Switch SPA Workspace Tabs (Dashboard / Footprint Calculator / Citizen Portal)
function switchDashboardTab(tabId) {
  const tabDashboardBtn = document.getElementById('tab-btn-dashboard');
  const tabCalculatorBtn = document.getElementById('tab-btn-calculator');
  const tabCitizenBtn = document.getElementById('tab-btn-citizen-portal');
  
  const contentDashboard = document.getElementById('tab-content-dashboard');
  const contentCalculator = document.getElementById('tab-content-calculator');
  const contentCitizen = document.getElementById('tab-content-citizen-portal');

  // Reset tab button states
  [tabDashboardBtn, tabCalculatorBtn, tabCitizenBtn].forEach(btn => {
    if (btn) btn.className = "px-5 py-2.5 rounded-xl font-bold text-sm text-slate-600 dark:text-slate-400 hover:text-emerald-500 dark:hover:text-emerald-400 transition-all";
  });

  // Hide all contents
  [contentDashboard, contentCalculator, contentCitizen].forEach(content => {
    if (content) content.classList.add('hidden');
  });

  // Set active state
  const activeBtn = document.getElementById(`tab-btn-${tabId}`);
  if (activeBtn) activeBtn.className = "tab-active px-5 py-2.5 rounded-xl font-bold text-sm transition-all";

  const activeContent = document.getElementById(`tab-content-${tabId}`);
  if (activeContent) activeContent.classList.remove('hidden');

  // Trigger leaflet redraw if map tab re-opened
  if (tabId === 'dashboard' && map) {
    setTimeout(() => {
      map.invalidateSize();
    }, 100);
  }
}

// ==========================================
// Chart.js Visualizations Setup
// ==========================================
let chartWaste, chartFuel, chartCarbon;

function initCharts() {
  const ctxWaste = document.getElementById('chart-waste');
  const ctxFuel = document.getElementById('chart-fuel');
  const ctxCarbon = document.getElementById('chart-carbon');

  if (!ctxWaste || !ctxFuel || !ctxCarbon) return;

  const isDark = document.documentElement.classList.contains('dark');
  const textColor = isDark ? '#94a3b8' : '#64748b';
  const gridColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)';

  // Chart 1: Waste & Recycling index (Line + Bar combo)
  chartWaste = new Chart(ctxWaste, {
    type: 'bar',
    data: {
      labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
      datasets: [
        {
          label: 'Waste Diverted (Recycled)',
          data: [12, 14, 18, 22, 28, 32],
          backgroundColor: 'rgba(16, 185, 129, 0.75)',
          borderRadius: 6
        },
        {
          label: 'Landfill Waste',
          data: [42, 40, 38, 35, 30, 26],
          backgroundColor: 'rgba(59, 130, 246, 0.3)',
          borderRadius: 6
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { grid: { display: false }, ticks: { color: textColor, font: { family: 'Plus Jakarta Sans', size: 10 } } },
        y: { grid: { color: gridColor }, ticks: { color: textColor, font: { family: 'Plus Jakarta Sans', size: 10 } } }
      },
      plugins: {
        legend: { display: true, position: 'top', labels: { boxWidth: 12, color: textColor, font: { family: 'Plus Jakarta Sans', size: 10 } } }
      }
    }
  });

  // Chart 2: Fleet Fuel Savings comparison (Line chart)
  chartFuel = new Chart(ctxFuel, {
    type: 'line',
    data: {
      labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Week 5', 'Week 6'],
      datasets: [
        {
          label: 'Unoptimized Route (Liters)',
          data: [620, 615, 630, 608, 625, 610],
          borderColor: 'rgba(244, 63, 94, 0.7)',
          backgroundColor: 'rgba(244, 63, 94, 0.05)',
          borderWidth: 2,
          borderDash: [5, 5],
          tension: 0.3
        },
        {
          label: 'AI Optimized Route (Liters)',
          data: [540, 480, 420, 390, 360, 324],
          borderColor: '#06b6d4',
          backgroundColor: 'rgba(6, 182, 212, 0.1)',
          borderWidth: 3,
          fill: true,
          tension: 0.3
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { grid: { display: false }, ticks: { color: textColor, font: { size: 10 } } },
        y: { grid: { color: gridColor }, ticks: { color: textColor, font: { size: 10 } } }
      },
      plugins: {
        legend: { display: true, position: 'top', labels: { boxWidth: 12, color: textColor, font: { size: 10 } } }
      }
    }
  });

  // Chart 3: Carbon Offset Summary (Doughnut Chart)
  chartCarbon = new Chart(ctxCarbon, {
    type: 'doughnut',
    data: {
      labels: ['Paper & Board', 'Plastics', 'Organic Compost', 'Fuel Efficiency'],
      datasets: [{
        data: [25, 35, 20, 20],
        backgroundColor: [
          '#10b981', // green
          '#06b6d4', // cyan
          '#3b82f6', // blue
          '#6366f1'  // indigo
        ],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          position: 'right',
          labels: {
            boxWidth: 12,
            color: textColor,
            font: { family: 'Plus Jakarta Sans', size: 10 }
          }
        }
      },
      cutout: '65%'
    }
  });

  // Start small updates over time to simulate active telemetry data streaming
  setInterval(simulateLiveChartUpdate, 8000);
}

function simulateLiveChartUpdate() {
  if (!chartWaste || !chartFuel) return;
  
  // Alter the final index values slightly to show data fluctuates live
  const lastIndex = chartWaste.data.datasets[0].data.length - 1;
  const change = (Math.random() - 0.5) * 1.5;
  chartWaste.data.datasets[0].data[lastIndex] = Math.max(5, (chartWaste.data.datasets[0].data[lastIndex] + change).toFixed(1));
  chartWaste.update();
}

// ==========================================
// Carbon Footprint Calculator Logic
// ==========================================
function initCalculator() {
  // Add listeners
  const form = document.getElementById('calc-form');
  if (form) {
    form.addEventListener('submit', calculateFootprint);
  }
}

function calculateFootprint(event) {
  event.preventDefault();

  const members = parseInt(document.getElementById('calc-members').value) || 1;
  const bags = parseInt(document.getElementById('calc-bags').value) || 0;
  const recyclingRate = parseInt(document.getElementById('calc-recycling').value) || 0;
  const compostActive = document.getElementById('calc-compost').checked;

  // Metric Calculation Logic
  // Average bag of landfill waste = ~8kg of trash. Yearly = bags * 52 * 8.
  // Landfill waste generates 1.2 kg of CO2 equivalent per kg of trash.
  // Recycling reduces carbon by 2.1 kg per kg of recycled items.
  const totalTrashKgs = bags * 52 * 8;
  const trashRecycledKgs = totalTrashKgs * (recyclingRate / 100);
  const trashLandfillKgs = totalTrashKgs - trashRecycledKgs;

  let baseCO2Saved = trashRecycledKgs * 2.1;
  
  if (compostActive) {
    // food scrap composting saves additional ~150kg of carbon yearly per member
    baseCO2Saved += (members * 150);
  }

  // Adjust results display
  const resultCO2 = Math.round(baseCO2Saved);
  const equivalentTrees = Math.round(resultCO2 / 22); // 1 tree absorbs ~22kg of CO2 per year
  const equivalentMiles = Math.round(resultCO2 / 0.4); // 1 mile driving = ~0.4kg CO2

  document.getElementById('calc-result-co2').innerText = `${resultCO2} kg`;
  document.getElementById('calc-result-trees').innerText = `${equivalentTrees} Trees`;
  document.getElementById('calc-result-miles').innerText = `${equivalentMiles} Miles`;

  // Custom AI Advice text based on scores
  const adviceEl = document.getElementById('calc-ai-advice');
  if (adviceEl) {
    if (recyclingRate < 50) {
      adviceEl.innerText = `Boosting your recycling rate from ${recyclingRate}% to 60% would save an additional ${Math.round(totalTrashKgs * 0.2 * 2.1)} kg of carbon yearly. Pick up plastic bins!`;
    } else if (!compostActive) {
      adviceEl.innerText = `Outstanding recycling! Activating organic food scrap composting will divert methane emissions, saving another ${members * 150} kg of carbon.`;
    } else {
      adviceEl.innerText = `Excellent scorecard! You're saving high volumes of carbon. Suggest upgrading to solar compost grids to optimize further.`;
    }
  }

  showToast("Footprint metrics computed successfully.", "success");
}

// ==========================================
// Citizen Reporting Portal Logic
// ==========================================
let reportsData = [
  { id: 401, name: "Sarah Connor", category: "Overflowing Smart Bin", desc: "The plastic collection bin SV-105 is overflowing. The lid cannot close.", coords: "37.3392, -121.8753", status: "In Progress", time: "2 hours ago" },
  { id: 402, name: "David Lightman", category: "Garbage Spill / Litter", desc: "Trash bags piled up on the curb outside Central High.", coords: "37.3421, -121.8884", status: "Resolved", time: "1 day ago" }
];

let temporaryMarkers = [];

function initCitizenPortal() {
  renderCitizenReports();
}

function renderCitizenReports() {
  const container = document.getElementById('citizen-reports-list');
  if (!container) return;

  container.innerHTML = '';

  reportsData.forEach(report => {
    let statusColor = "bg-amber-500/10 text-amber-500 border-amber-200/50";
    if (report.status === 'Resolved') {
      statusColor = "bg-emerald-500/10 text-emerald-500 border-emerald-200/50";
    }

    const card = document.createElement('div');
    card.className = "p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 text-xs transition-transform hover:-translate-y-0.5 cursor-pointer";
    card.onclick = () => {
      const parts = report.coords.split(',').map(Number);
      if (parts.length === 2 && map) {
        map.setView(parts, 16);
        showToast(`Panning to report coordinate: ${report.coords}`, "info");
      }
    };

    card.innerHTML = `
      <div class="flex items-center justify-between">
        <span class="font-bold text-slate-800 dark:text-slate-200">${report.category}</span>
        <span class="px-2 py-0.5 rounded border ${statusColor} font-semibold text-[10px]">${report.status}</span>
      </div>
      <p class="text-slate-600 dark:text-slate-400 leading-relaxed">${report.desc}</p>
      <div class="flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500 border-t border-slate-100 dark:border-slate-800/60 pt-2.5">
        <span>By ${report.name} • ${report.time}</span>
        <span class="flex items-center gap-1"><i data-lucide="map-pin" class="w-3 h-3"></i> ${report.coords}</span>
      </div>
    `;

    container.appendChild(card);
  });
  
  lucide.createIcons();
}

function previewPhotoUpload(event) {
  const input = event.target;
  const prompt = document.getElementById('upload-prompt');
  const preview = document.getElementById('upload-preview');
  const img = document.getElementById('img-preview');

  if (input.files && input.files[0]) {
    const reader = new FileReader();
    reader.onload = function(e) {
      img.src = e.target.result;
      prompt.classList.add('hidden');
      preview.classList.remove('hidden');
    };
    reader.readAsDataURL(input.files[0]);
  }
}

function getCurrentCoordinates() {
  if (navigator.geolocation) {
    showToast("Retrieving device satellite signals...", "info");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude.toFixed(4);
        const lng = position.coords.longitude.toFixed(4);
        document.getElementById('report-coords').value = `${lat}, ${lng}`;
        showToast("GPS coordinates set successfully.", "success");
      },
      () => {
        showToast("satellite signal blocked. fallback to map pin selection.", "warning");
      }
    );
  } else {
    showToast("satellite module unavailable. fallback coordinates applied.", "warning");
  }
}

function submitCitizenReport(event) {
  event.preventDefault();

  const name = document.getElementById('report-name').value;
  const categoryStr = document.getElementById('report-category').value;
  const coords = document.getElementById('report-coords').value;
  const desc = document.getElementById('report-desc').value;

  const categoryMap = {
    overflow: "Overflowing Smart Bin",
    spill: "Garbage Spill / Litter",
    damage: "Damaged Smart Bin",
    missed: "Missed Neighborhood Pickup"
  };

  const newReport = {
    id: reportsData.length + 401,
    name: name,
    category: categoryMap[categoryStr] || categoryStr,
    desc: desc,
    coords: coords,
    status: "In Progress",
    time: "Just now"
  };

  reportsData.unshift(newReport);
  renderCitizenReports();

  // Reset form elements
  document.getElementById('report-form').reset();
  const prompt = document.getElementById('upload-prompt');
  const preview = document.getElementById('upload-preview');
  if (prompt && preview) {
    prompt.classList.remove('hidden');
    preview.classList.add('hidden');
  }

  // Plot temporary red report alert icon on the map
  const parts = coords.split(',').map(Number);
  if (parts.length === 2 && map) {
    const reportIconHtml = `
      <div class="w-8 h-8 rounded-full border-2 border-white bg-rose-500 text-white flex items-center justify-center shadow-lg animate-bounce">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      </div>
    `;

    const reportIcon = L.divIcon({
      html: reportIconHtml,
      className: 'bg-transparent',
      iconSize: [32, 32]
    });

    const marker = L.marker(parts, { icon: reportIcon })
      .addTo(map)
      .bindPopup(`
        <div class="space-y-1">
          <div class="font-bold text-rose-500 text-xs">${newReport.category} (Submitted)</div>
          <div class="text-[10px] text-slate-700 dark:text-slate-300">${newReport.desc}</div>
        </div>
      `)
      .openPopup();

    temporaryMarkers.push(marker);
    map.setView(parts, 15);
  }

  // Increment critical alerts on dashboard metrics count
  const alertsMetric = document.getElementById('metric-alerts');
  if (alertsMetric) {
    const currentAlerts = parseInt(alertsMetric.innerText) || 0;
    alertsMetric.innerText = `${currentAlerts + 1} Bins`;
  }

  // Inject alert entry to Sidebar Alert logs
  const alertBox = document.getElementById('alerts-log-container');
  if (alertBox) {
    const entry = document.createElement('div');
    entry.className = "p-3 rounded-xl bg-rose-50 dark:bg-rose-950/20 border border-rose-200/50 dark:border-rose-900/40 text-rose-800 dark:text-rose-300 text-[11px] leading-relaxed flex items-start gap-2 animate-float";
    entry.innerHTML = `
      <i data-lucide="alert-triangle" class="w-4 h-4 text-rose-500 mt-0.5 shrink-0"></i>
      <div>
        <strong>Report Submitted:</strong> citizen reported Overflow in sector coordinate path. Dispatch suggested.
      </div>
    `;
    alertBox.prepend(entry);
    lucide.createIcons();
  }

  showToast("Report logged. Telemetry mapped for collections routing.", "success");
}

// ==========================================
// AI Chatbot Helper System
// ==========================================
const chatAnswers = {
  "hello": "Hello! I am EcoTrack AI. How can I help you manage or optimize waste systems today?",
  "hi": "Hello! I am EcoTrack AI. How can I help you manage or optimize waste systems today?",
  "how does ecotrack work": "EcoTrack coordinates waste cycles by matching IoT fill telemetry from bins with pathfinding engines. Vehicles are only dispatched to sectors requiring clearance, boosting fuel efficiency.",
  "how it works": "EcoTrack coordinates waste cycles by matching IoT fill telemetry from bins with pathfinding engines. Vehicles are only dispatched to sectors requiring clearance, boosting fuel efficiency.",
  "recycling tips": "To maximize recycling: 1. Rinse plastic/glass bottles to prevent stream contamination. 2. Flatten cardboard containers. 3. Separate organics for compost bins.",
  "show recycling recommendations": "To maximize recycling: 1. Rinse plastic/glass bottles to prevent stream contamination. 2. Flatten cardboard containers. 3. Separate organics for compost bins.",
  "fill sensors": "EcoTrack smart bins use ultrasonic sensors that measure sound wave travel times to verify exactly how full a container is, broadcasting records every 15 minutes.",
  "how do sensors track fill levels": "EcoTrack smart bins use ultrasonic sensors that measure sound wave travel times to verify exactly how full a container is, broadcasting records every 15 minutes.",
  "carbon savings": "Recycling solid products offsets high volumes of energy. For example, sorting glass and plastics prevents roughly 2.1 kg of carbon from escaping per kg of waste.",
  "compost": "Organic waste in landfills decomposes anaerobically producing methane. Composting introduces oxygen, avoiding methane and generating organic nutrient grids.",
  "pricing": "EcoTrack features 3 plans: Starter ($199/mo), Professional ($499/mo) and custom Enterprise setups. Check the pricing section on our main page for details."
};

function initChatbot() {
  const windowHistory = document.getElementById('chat-history');
  if (!windowHistory) return;

  // Add initial message
  injectChatMessage("bot", "Hello! I am EcoTrack AI. Ask me about our IoT ultrasonic sensors, recycling advice, or how AI pathfinding optimizes municipal route telemetry.");
}

function toggleChatWindow() {
  const windowEl = document.getElementById('chat-window');
  if (windowEl) {
    windowEl.classList.toggle('hidden');
    // scroll history down
    const hist = document.getElementById('chat-history');
    if (hist) hist.scrollTop = hist.scrollHeight;
  }
}

function sendQuickMessage(text) {
  injectChatMessage("user", text);
  triggerAIResponse(text);
}

function submitChatMessage(event) {
  event.preventDefault();
  const inputEl = document.getElementById('chat-input');
  if (!inputEl) return;

  const text = inputEl.value.trim();
  if (!text) return;

  injectChatMessage("user", text);
  inputEl.value = '';

  triggerAIResponse(text);
}

function injectChatMessage(sender, text) {
  const history = document.getElementById('chat-history');
  if (!history) return;

  const bubble = document.createElement('div');
  bubble.className = `flex ${sender === 'user' ? 'justify-end' : 'justify-start'}`;
  
  const innerHtml = sender === 'user'
    ? `<div class="chatbot-message-bubble chatbot-user px-4 py-2.5 text-xs">${text}</div>`
    : `<div class="chatbot-message-bubble chatbot-bot px-4 py-2.5 text-xs shadow-sm border border-slate-200/50 dark:border-slate-800/40">${text}</div>`;

  bubble.innerHTML = innerHtml;
  history.appendChild(bubble);
  history.scrollTop = history.scrollHeight;
}

function triggerAIResponse(text) {
  const history = document.getElementById('chat-history');
  if (!history) return;

  // Render typing bubble
  const typing = document.createElement('div');
  typing.id = "chatbot-typing";
  typing.className = "flex justify-start";
  typing.innerHTML = `
    <div class="chatbot-message-bubble chatbot-bot px-4 py-2.5 text-xs shadow-sm border border-slate-200/50 dark:border-slate-800/40 flex items-center gap-1">
      <span>EcoTrack is thinking</span>
      <span class="loading-dots flex gap-0.5"><span>.</span><span>.</span><span>.</span></span>
    </div>
  `;
  history.appendChild(typing);
  history.scrollTop = history.scrollHeight;

  // Process answers
  const query = text.toLowerCase().replace(/[^\w\s]/gi, '').trim();
  let answer = "I apologize, I didn't quite capture that context. Try asking about 'sensors', 'compost', 'recycling tips', or 'how EcoTrack works'.";

  // Check matching keywords
  for (const key in chatAnswers) {
    if (query.includes(key)) {
      answer = chatAnswers[key];
      break;
    }
  }

  // Delayed output
  setTimeout(() => {
    const el = document.getElementById('chatbot-typing');
    if (el) el.remove();
    injectChatMessage("bot", answer);
  }, 1200);
}

// ==========================================
// Static Form Submission Event Mockups
// ==========================================
function submitContactForm(event) {
  event.preventDefault();
  showToast("Message dispatched successfully. Our design desk will contact you soon.", "success");
  event.target.reset();
}

function submitNewsletter(event) {
  event.preventDefault();
  showToast("Thank you for subscribing to EcoTrack coordinates.", "success");
  event.target.reset();
}

// ==========================================
// Dynamic Toast Notification Alert System
// ==========================================
function showToast(message, type = "info") {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = "p-4 rounded-2xl bg-white/95 dark:bg-slate-900/95 border shadow-xl flex items-center gap-3 text-xs font-semibold pointer-events-auto transform translate-y-2 opacity-0 transition-all duration-300 select-none";
  
  let iconColor = "text-blue-500";
  let iconName = "info";
  let borderColor = "border-slate-200 dark:border-slate-800";

  if (type === "success") {
    iconColor = "text-emerald-500";
    iconName = "check-circle";
    borderColor = "border-emerald-200 dark:border-emerald-900/30";
  } else if (type === "warning") {
    iconColor = "text-amber-500";
    iconName = "alert-triangle";
    borderColor = "border-amber-200 dark:border-amber-900/30";
  } else if (type === "error") {
    iconColor = "text-rose-500";
    iconName = "alert-circle";
    borderColor = "border-rose-200 dark:border-rose-900/30";
  }

  toast.classList.add(borderColor);
  toast.innerHTML = `
    <div class="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 flex items-center justify-center shrink-0 ${iconColor}">
      <i data-lucide="${iconName}" class="w-4 h-4"></i>
    </div>
    <div class="text-slate-800 dark:text-slate-100">${message}</div>
  `;

  container.appendChild(toast);
  lucide.createIcons();

  // Trigger animations
  setTimeout(() => {
    toast.classList.remove('translate-y-2', 'opacity-0');
  }, 10);

  // Auto remove
  setTimeout(() => {
    toast.classList.add('translate-y-2', 'opacity-0');
    setTimeout(() => {
      toast.remove();
    }, 300);
  }, 4000);
}
