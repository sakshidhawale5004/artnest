/* ==========================================================================
   ArtNest — Luxury Art Gallery Script
   Cart + Variants, Wishlist, Quick View, Room Studio, Lookbook, Filters
   ========================================================================== */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const inr = n => "Rs. " + Number(n).toLocaleString("en-IN");
const byId = id => PRODUCTS.find(p => p.id === +id);
const artistOf = p => ARTISTS.find(a => a.id === p.artist) || ARTISTS[0];
const params = new URLSearchParams(location.search);

/* ---------- Storage (safe localStorage) ---------- */
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};

let cart = store.get("an_cart", []);       // [{id, qty, size, frame, unitPrice}]
let wish = store.get("an_wish", []);       // [id]
let followed = store.get("an_follow", []); // [artistId]
let activeCoupon = store.get("an_coupon", "");
let orderNote = store.get("an_note", "");

/* ---------- Frame & Size Pricing Engine ---------- */
const FRAME_OPTIONS = {
  original: [
    { key: "wrapped", label: "Stretched Canvas", add: 0 },
    { key: "gold", label: "Antique Gold Float Frame", add: 1800 },
    { key: "black", label: "Matte Black Float Frame", add: 1500 },
    { key: "teak", label: "Natural Teak Float Frame", add: 1650 }
  ],
  print: [
    { key: "wrapped", label: "Wrapped Canvas", add: 0 },
    { key: "black", label: "Black Ash Frame", add: 900 },
    { key: "gold", label: "Antique Gold Frame", add: 1200 },
    { key: "teak", label: "Natural Oak Frame", add: 1050 }
  ]
};

const PRINT_SIZES = [
  { label: "18 x 12 in", mult: 0.85 },
  { label: "24 x 18 in", mult: 1.0 },
  { label: "30 x 24 in", mult: 1.18 },
  { label: "36 x 24 in", mult: 1.35 },
  { label: "48 x 36 in", mult: 1.7 }
];

function getVariantPrice(p, sizeLabel, frameKey) {
  const isOriginal = p.type === "Original Painting";
  const frames = isOriginal ? FRAME_OPTIONS.original : FRAME_OPTIONS.print;
  const f = frames.find(x => x.key === frameKey) || frames[0];
  let base = p.price;
  if (!isOriginal) {
    const s = PRINT_SIZES.find(x => x.label === sizeLabel);
    if (s && sizeLabel !== p.size) {
      const def = PRINT_SIZES.find(x => x.label === p.size) || { mult: 1 };
      base = Math.round((p.price / def.mult) * s.mult / 50) * 50 - 1;
    }
  }
  return Math.max(999, base + f.add);
}

function getFrameLabel(p, frameKey) {
  const frames = p.type === "Original Painting" ? FRAME_OPTIONS.original : FRAME_OPTIONS.print;
  return (frames.find(x => x.key === frameKey) || frames[0]).label;
}

/* ---------- Toast ---------- */
function toast(msg) {
  const t = $("#toast");
  if (!t || typeof bootstrap === "undefined") return;
  $(".toast-body", t).textContent = msg;
  bootstrap.Toast.getOrCreateInstance(t, { delay: 2400 }).show();
}

/* ---------- Cart & Wishlist ---------- */
function normalizeCart() {
  cart = cart
    .filter(i => byId(i.id))
    .map(i => {
      const p = byId(i.id);
      const size = i.size || p.size;
      const frame = i.frame || "wrapped";
      return { id: +i.id, qty: Math.max(1, +i.qty || 1), size, frame, unitPrice: i.unitPrice || getVariantPrice(p, size, frame) };
    });
}
normalizeCart();

function saveCart() {
  store.set("an_cart", cart);
  renderCounts();
  renderDrawer();
}

function saveWish() {
  store.set("an_wish", wish);
  renderCounts();
  markWish();
}

function addToCart(id, qty = 1, size = null, frame = "wrapped") {
  const p = byId(id);
  if (!p) return;
  const s = size || p.size;
  const f = frame || "wrapped";
  const unitPrice = getVariantPrice(p, s, f);
  const item = cart.find(i => i.id === +id && i.size === s && i.frame === f);
  if (item) item.qty += qty;
  else cart.push({ id: +id, qty, size: s, frame: f, unitPrice });
  saveCart();
  toast("Added to bag: " + p.title);
}

function toggleWish(id) {
  id = +id;
  if (wish.includes(id)) {
    wish = wish.filter(x => x !== id);
    toast("Removed from wishlist");
  } else {
    wish.push(id);
    toast("Saved to wishlist");
  }
  saveWish();
}

function couponRate(code) {
  const c = (code || "").trim().toUpperCase();
  if (c === "ART10" || c === "WELCOME10") return 0.1;
  if (c === "COLLECTOR15") return 0.15;
  return 0;
}

const cartSubtotal = () => cart.reduce((s, i) => s + (i.unitPrice || byId(i.id).price) * i.qty, 0);
const cartDiscount = () => Math.round(cartSubtotal() * couponRate(activeCoupon));
const cartTotal = () => Math.max(0, cartSubtotal() - cartDiscount());

function renderCounts() {
  if ($("#cartCount")) $("#cartCount").textContent = cart.reduce((s, i) => s + i.qty, 0);
  if ($("#wishCount")) $("#wishCount").textContent = wish.length;
}

function markWish() {
  $$("[data-wish]").forEach(b => {
    const on = wish.includes(+b.dataset.wish);
    b.classList.toggle("on", on);
    b.innerHTML = `<i class="bi bi-heart${on ? "-fill" : ""}"></i>`;
  });
}

/* ---------- Cart Drawer ---------- */
function renderDrawer() {
  const box = $("#drawerItems");
  if (!box) return;

  if (cart.length) {
    box.innerHTML = cart.map((i, idx) => {
      const p = byId(i.id);
      const price = i.unitPrice || p.price;
      return `<div class="d-flex gap-3 pb-3 mb-3 border-bottom drawer-item">
        <a href="product.html?id=${p.id}"><img src="${p.img}" alt="${p.title}"></a>
        <div class="flex-grow-1 min-w-0">
          <a href="product.html?id=${p.id}" class="fw-semibold small d-block text-truncate">${p.title}</a>
          <div class="text-muted" style="font-size:.72rem">${i.size} · ${getFrameLabel(p, i.frame)}</div>
          <div class="d-flex align-items-center justify-content-between mt-2">
            <div class="qty" style="height:28px">
              <button type="button" data-dq="${idx}" data-d="-1" style="width:26px;height:28px;font-size:.85rem">−</button>
              <input value="${i.qty}" readonly style="width:26px;font-size:.78rem">
              <button type="button" data-dq="${idx}" data-d="1" style="width:26px;height:28px;font-size:.85rem">+</button>
            </div>
            <span class="fw-semibold small">${inr(price * i.qty)}</span>
          </div>
        </div>
        <button class="btn btn-sm text-muted p-0 align-self-start" data-remove-idx="${idx}" aria-label="Remove"><i class="bi bi-x-lg"></i></button>
      </div>`;
    }).join("");
  } else {
    box.innerHTML = `<div class="empty-state py-4">
      <i class="bi bi-bag"></i>
      <p class="mt-2 mb-3">Your collector bag is currently empty.</p>
      <a href="paintings.html" class="btn btn-sm btn-gold">Explore Paintings</a>
    </div>`;
  }

  // Recommendations strip in drawer
  const recWrap = $("#drawerRecs");
  if (recWrap) {
    const inBag = new Set(cart.map(c => c.id));
    const recs = PRODUCTS.filter(p => !inBag.has(p.id) && p.bestseller).slice(0, 3);
    recWrap.innerHTML = recs.map(p => `<div class="d-flex align-items-center gap-2 p-2 rounded border mb-2 bg-white">
      <img src="${p.img}" alt="" style="width:42px;height:52px;object-fit:cover;border-radius:4px">
      <div class="flex-grow-1 min-w-0">
        <div class="small fw-medium text-truncate">${p.title}</div>
        <div class="text-muted" style="font-size:.72rem">${inr(p.price)}</div>
      </div>
      <button class="btn btn-sm btn-outline-dark py-1 px-2" style="font-size:.7rem" data-cart="${p.id}">Add</button>
    </div>`).join("");
  }

  if ($("#drawerDiscRow")) {
    const d = cartDiscount();
    $("#drawerDiscRow").classList.toggle("d-none", d <= 0);
    if ($("#drawerDisc")) $("#drawerDisc").textContent = "- " + inr(d);
  }
  if ($("#drawerTotal")) $("#drawerTotal").textContent = inr(cartTotal());
}

/* ---------- Card Template ---------- */
function cardHTML(p, opts = {}) {
  const a = artistOf(p);
  const off = Math.round(100 - p.price * 100 / p.mrp);
  const isOriginal = p.type === "Original Painting";
  const showDiscount = opts.showSale || p.offer;
  return `<div class="art-card">
    <div class="art-thumb">
      <a href="product.html?id=${p.id}" class="art-img-link"><img src="${p.img}" alt="${p.title} – ${p.catName} painting by ${a.name}" loading="lazy"></a>
      <span class="badge-edition ${isOriginal ? "original" : ""}">${isOriginal ? "Original" : "Fine Art Print"}</span>
      ${showDiscount && off > 0 ? `<span class="badge-off">-${off}%</span>` : ""}
      <div class="card-actions-tr">
        <button class="wish-btn" data-wish="${p.id}" aria-label="Save to wishlist" title="Wishlist"><i class="bi bi-heart"></i></button>
        <button class="qv-btn" data-qv="${p.id}" aria-label="Quick view" title="Quick View"><i class="bi bi-eye"></i></button>
      </div>
      <button class="quick-cart" data-cart="${p.id}"><i class="bi bi-bag-plus me-1"></i>Add to Bag</button>
    </div>
    <div class="art-info">
      <a href="product.html?id=${p.id}" class="art-title">${p.title}</a>
      <a href="artist-profile.html?id=${a.id}" class="art-artist">by ${a.name} · ${a.city}</a>
      <div class="art-meta-line">${p.medium} · ${p.size}</div>
      <div class="art-price ${showDiscount ? "is-sale" : ""}">
        ${!isOriginal ? `<span class="from-lbl">from</span>` : ""}<span class="now">${inr(p.price)}</span>
        ${showDiscount ? `<del>${inr(p.mrp)}</del>` : ""}
      </div>
    </div>
  </div>`;
}

/* ---------- Quick View & Make an Offer Modals (Dynamic Injection) ---------- */
function ensureModals() {
  if (!$("#qvModal")) {
    const qv = document.createElement("div");
    qv.innerHTML = `<div class="modal fade" id="qvModal" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog modal-xl modal-dialog-centered">
        <div class="modal-content border-0 overflow-hidden" style="border-radius:14px">
          <button type="button" class="btn-close position-absolute top-0 end-0 m-3 z-3" data-bs-dismiss="modal" aria-label="Close"></button>
          <div class="row g-0">
            <div class="col-lg-6 qv-modal-img-wrap">
              <div class="studio-stage w-100" id="qvStage" style="aspect-ratio:4/4;max-height:430px">
                <div class="wall-sofa"></div>
                <div class="framed-artwork frame-wrapped" id="qvFrameBox">
                  <img id="qvImg" src="" alt="" style="max-height:320px">
                </div>
              </div>
              <div class="studio-view-pills">
                <button type="button" class="studio-pill active" data-qv-view="canvas">Artwork Only</button>
                <button type="button" class="studio-pill" data-qv-view="room-wall-living">View on Living Wall</button>
                <button type="button" class="studio-pill" data-qv-view="room-wall-charcoal">Dark Gallery Wall</button>
              </div>
            </div>
            <div class="col-lg-6 p-4 p-lg-5 d-flex flex-column justify-content-center">
              <span class="eyebrow" id="qvCat"></span>
              <h2 class="font-serif mt-1 mb-1" id="qvTitle"></h2>
              <p class="small text-muted mb-3">by <a href="#" id="qvArtist" class="text-gold-dark fw-semibold"></a> · <span id="qvMeta"></span></p>
              <div class="d-flex align-items-baseline gap-2 mb-3">
                <span class="fs-3 fw-semibold" id="qvPrice"></span>
                <del class="text-muted small" id="qvMrp"></del>
                <span class="badge bg-dark-subtle text-dark small" id="qvOff"></span>
              </div>
              <div class="mb-3">
                <div class="small fw-semibold text-uppercase mb-1" style="letter-spacing:.08em;font-size:.72rem">Size</div>
                <div class="swatch-group" id="qvSizes"></div>
              </div>
              <div class="mb-4">
                <div class="small fw-semibold text-uppercase mb-1" style="letter-spacing:.08em;font-size:.72rem">Framing Finish</div>
                <div class="swatch-group" id="qvFrames"></div>
              </div>
              <div class="d-flex gap-2 mb-2">
                <div class="qty"><button type="button" id="qvMinus">−</button><input id="qvQty" value="1" readonly><button type="button" id="qvPlus">+</button></div>
                <button type="button" class="btn btn-gold flex-grow-1" id="qvAdd"><i class="bi bi-bag-plus me-1"></i> Add to Bag</button>
              </div>
              <div class="d-flex gap-2 mb-3">
                <a href="checkout.html" class="btn btn-dark flex-grow-1" id="qvBuy">Buy It Now</a>
                <button type="button" class="btn btn-outline-gold d-none" id="qvOfferBtn">Make an Offer</button>
              </div>
              <div class="small text-muted d-flex flex-wrap gap-3 border-top pt-3">
                <span><i class="bi bi-patch-check text-gold-dark me-1"></i>Signed Certificate</span>
                <span><i class="bi bi-truck text-gold-dark me-1"></i>Free Insured Shipping</span>
                <a href="#" id="qvFullLink" class="ms-auto fw-semibold text-dark">Full Details <i class="bi bi-arrow-right"></i></a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>`;
    document.body.appendChild(qv.firstElementChild);
  }

  if (!$("#offerModal")) {
    const om = document.createElement("div");
    om.innerHTML = `<div class="modal fade" id="offerModal" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content border-0 p-4" style="border-radius:14px">
          <div class="d-flex justify-content-between align-items-start mb-2">
            <div><span class="eyebrow">Private Negotiation</span><h4 class="font-serif mb-0">Make an Offer to the Artist</h4></div>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <p class="small text-muted mb-3">Propose a collector offer for <b id="offTitle"></b> (Listed at <span id="offList"></span>). Our curator relays offers within 24 hours.</p>
          <form id="offerForm" class="needs-validation" novalidate>
            <div class="mb-3"><label class="form-label small fw-medium">Your Offer Price (INR)*</label><input type="number" class="form-control" id="offAmt" required min="1000"></div>
            <div class="row g-2 mb-3">
              <div class="col-6"><label class="form-label small fw-medium">Your Name*</label><input class="form-control" required></div>
              <div class="col-6"><label class="form-label small fw-medium">Email*</label><input type="email" class="form-control" required></div>
            </div>
            <div class="mb-3"><label class="form-label small fw-medium">Message for the Artist</label><textarea class="form-control" rows="2" placeholder="Optional note about where this piece will live…"></textarea></div>
            <button class="btn btn-gold w-100">Submit Private Offer</button>
          </form>
        </div>
      </div>
    </div>`;
    document.body.appendChild(om.firstElementChild);

    $("#offerForm").addEventListener("submit", e => {
      e.preventDefault();
      const f = e.target;
      f.classList.add("was-validated");
      if (!f.checkValidity()) return;
      bootstrap.Modal.getInstance($("#offerModal")).hide();
      f.reset();
      f.classList.remove("was-validated");
      toast("Offer sent to curator & artist! Expect a reply within 24 hrs.");
    });
  }
}

let qvState = { id: 1, size: "", frame: "wrapped" };

function openQuickView(id) {
  ensureModals();
  const p = byId(id);
  if (!p) return;
  const a = artistOf(p);
  const isOriginal = p.type === "Original Painting";
  qvState = { id: p.id, size: p.size, frame: "wrapped" };

  $("#qvCat").textContent = `${p.catName} · ${p.type}`;
  $("#qvTitle").textContent = p.title;
  $("#qvArtist").textContent = `${a.name} (${a.city})`;
  $("#qvArtist").href = `artist-profile.html?id=${a.id}`;
  $("#qvMeta").textContent = `${p.medium} · ${p.year || 2026}`;
  $("#qvImg").src = p.img;
  $("#qvImg").alt = p.title;
  $("#qvFullLink").href = `product.html?id=${p.id}`;
  $("#qvQty").value = 1;

  // Reset stage view
  $("#qvStage").className = "studio-stage w-100";
  $$("[data-qv-view]").forEach((b, i) => b.classList.toggle("active", i === 0));

  const sizes = isOriginal ? [{ label: p.size }] : PRINT_SIZES;
  $("#qvSizes").innerHTML = sizes.map(s => `<button type="button" class="swatch-btn ${s.label === qvState.size ? "active" : ""}" data-qv-size="${s.label}">${s.label}</button>`).join("");

  const frames = isOriginal ? FRAME_OPTIONS.original : FRAME_OPTIONS.print;
  $("#qvFrames").innerHTML = frames.map(f => `<button type="button" class="swatch-btn ${f.key === qvState.frame ? "active" : ""}" data-qv-frame="${f.key}">${f.label}</button>`).join("");

  $("#qvOfferBtn").classList.toggle("d-none", !isOriginal);
  $("#qvOfferBtn").onclick = () => {
    bootstrap.Modal.getInstance($("#qvModal")).hide();
    openOfferModal(p.id);
  };

  const syncQV = () => {
    const unit = getVariantPrice(p, qvState.size, qvState.frame);
    const diff = unit - p.price;
    const mrp = p.mrp + diff;
    $("#qvPrice").textContent = inr(unit);
    $("#qvMrp").textContent = p.offer ? inr(mrp) : "";
    const off = Math.round(100 - unit * 100 / mrp);
    $("#qvOff").textContent = p.offer && off > 0 ? `Save ${off}%` : (isOriginal ? "1 of 1 Original" : "Archival Edition");
    $("#qvFrameBox").className = `framed-artwork frame-${qvState.frame}`;
  };
  syncQV();

  $("#qvSizes").onclick = e => {
    const b = e.target.closest("[data-qv-size]");
    if (!b) return;
    qvState.size = b.dataset.qvSize;
    $$("[data-qv-size]").forEach(x => x.classList.toggle("active", x === b));
    syncQV();
  };
  $("#qvFrames").onclick = e => {
    const b = e.target.closest("[data-qv-frame]");
    if (!b) return;
    qvState.frame = b.dataset.qvFrame;
    $$("[data-qv-frame]").forEach(x => x.classList.toggle("active", x === b));
    syncQV();
  };
  $$("[data-qv-view]").forEach(b => b.onclick = () => {
    $$("[data-qv-view]").forEach(x => x.classList.toggle("active", x === b));
    const v = b.dataset.qvView;
    $("#qvStage").className = "studio-stage w-100" + (v === "canvas" ? "" : " " + v);
  });

  $("#qvMinus").onclick = () => { $("#qvQty").value = Math.max(1, +$("#qvQty").value - 1); };
  $("#qvPlus").onclick = () => { $("#qvQty").value = +$("#qvQty").value + 1; };
  $("#qvAdd").onclick = () => {
    addToCart(p.id, +$("#qvQty").value, qvState.size, qvState.frame);
    bootstrap.Modal.getInstance($("#qvModal")).hide();
  };
  $("#qvBuy").onclick = () => {
    addToCart(p.id, +$("#qvQty").value, qvState.size, qvState.frame);
  };

  bootstrap.Modal.getOrCreateInstance($("#qvModal")).show();
}

function openOfferModal(id) {
  ensureModals();
  const p = byId(id);
  if (!p) return;
  $("#offTitle").textContent = p.title;
  $("#offList").textContent = inr(p.price);
  $("#offAmt").value = Math.round(p.price * 0.9 / 100) * 100;
  bootstrap.Modal.getOrCreateInstance($("#offerModal")).show();
}

/* ---------- Global Click Delegation ---------- */
document.addEventListener("click", e => {
  const c = e.target.closest("[data-cart]");
  if (c) { e.preventDefault(); addToCart(c.dataset.cart); }

  const w = e.target.closest("[data-wish]");
  if (w) { e.preventDefault(); toggleWish(w.dataset.wish); }

  const qv = e.target.closest("[data-qv]");
  if (qv) { e.preventDefault(); openQuickView(qv.dataset.qv); }

  const dq = e.target.closest("[data-dq]");
  if (dq) {
    const idx = +dq.dataset.dq;
    if (cart[idx]) {
      cart[idx].qty = Math.max(1, cart[idx].qty + +dq.dataset.d);
      saveCart();
      renderCartPage();
      renderCheckout();
    }
  }

  const rIdx = e.target.closest("[data-remove-idx]");
  if (rIdx) {
    cart.splice(+rIdx.dataset.removeIdx, 1);
    saveCart();
    renderCartPage();
    renderCheckout();
  }

  const r = e.target.closest("[data-remove]");
  if (r) {
    cart = cart.filter(i => i.id !== +r.dataset.remove);
    saveCart();
    renderCartPage();
    renderCheckout();
  }
});

/* ---------- Homepage Interactive Enhancements ---------- */
function initHome() {
  // Populate flagship horizontal tracks cleanly from PRODUCTS
  const fillTrack = (id, list) => {
    const el = $("#" + id);
    if (el) el.innerHTML = list.map(p => `<div class="art-slide">${cardHTML(p)}</div>`).join("");
  };
  fillTrack("trackBest", PRODUCTS.filter(p => p.bestseller).slice(0, 8));
  fillTrack("trackWildlife", PRODUCTS.filter(p => p.cat === "wildlife"));
  fillTrack("trackLandscape", PRODUCTS.filter(p => p.cat === "landscape"));
  markWish();

  // Horizontal carousels prev/next
  $$("[data-track-prev], [data-track-next]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.trackPrev || btn.dataset.trackNext;
      const track = $("#" + id);
      if (!track) return;
      const dir = btn.dataset.trackPrev ? -1 : 1;
      track.scrollBy({ left: dir * Math.max(300, track.clientWidth * 0.78), behavior: "smooth" });
    });
  });

  // Curated Styles Tab Switcher
  const tabsWrap = $("#curatedTabs");
  const curatedTrack = $("#curatedTrack");
  if (tabsWrap && curatedTrack) {
    const renderStyleTab = slug => {
      const items = PRODUCTS.filter(p => p.cat === slug);
      curatedTrack.innerHTML = items.map(p => `<div class="art-slide">${cardHTML(p)}</div>`).join("");
      curatedTrack.scrollLeft = 0;
      const va = $("#curatedViewAll");
      if (va) {
        const cat = CATEGORIES.find(c => c.slug === slug);
        va.href = `paintings.html?cat=${slug}`;
        va.innerHTML = `Explore ${cat ? cat.name : ""} <i class="bi bi-arrow-right"></i>`;
      }
      markWish();
    };
    tabsWrap.addEventListener("click", e => {
      const btn = e.target.closest("[data-style-tab]");
      if (!btn) return;
      $$("[data-style-tab]", tabsWrap).forEach(b => b.classList.toggle("active", b === btn));
      renderStyleTab(btn.dataset.styleTab);
    });
    const activeTab = $("[data-style-tab].active", tabsWrap);
    if (activeTab) renderStyleTab(activeTab.dataset.styleTab);
  }

  // Interactive Room Lookbook ("Where Silence Meets Serenity")
  const lb = $("#lookbookSection");
  if (lb && typeof LOOKBOOK_PINS !== "undefined") {
    const showPin = pinId => {
      const pin = LOOKBOOK_PINS.find(x => x.id === +pinId) || LOOKBOOK_PINS[1];
      const p = byId(pin.productId) || PRODUCTS[8];
      const a = artistOf(p);
      $$(".hotspot-pin", lb).forEach(el => el.classList.toggle("active", +el.dataset.pin === pin.id));
      const card = $("#lookbookCard");
      if (card) {
        card.innerHTML = `<img src="${p.img}" alt="${p.title}">
          <div class="flex-grow-1 min-w-0">
            <span class="eyebrow" style="font-size:.6rem">${pin.spot}</span>
            <h6 class="text-truncate">${p.title}</h6>
            <div class="small text-muted mb-1">by ${a.name} · ${p.size}</div>
            <div class="fw-semibold small mb-2">${inr(p.price)}</div>
            <div class="d-flex gap-2">
              <button class="btn btn-sm btn-gold py-1 px-3" data-cart="${p.id}">Add</button>
              <button class="btn btn-sm btn-outline-dark py-1 px-3" data-qv="${p.id}">Quick View</button>
            </div>
          </div>`;
      }
    };
    lb.addEventListener("click", e => {
      const pin = e.target.closest("[data-pin]");
      if (pin) showPin(pin.dataset.pin);
    });
    showPin(2);
  }

  // Testimonials Switchers
  if (typeof TESTIMONIALS !== "undefined") {
    let aIdx = 0, bIdx = 0;
    const drawTesti = (kind) => {
      const list = kind === "artist" ? TESTIMONIALS.artists : TESTIMONIALS.buyers;
      const idx = kind === "artist" ? aIdx : bIdx;
      const item = list[idx];
      const box = $(kind === "artist" ? "#artistTestiCard" : "#buyerTestiCard");
      if (!box || !item) return;
      $(".testi-quote", box).textContent = `"${item.quote}"`;
      $(".testi-name", box).textContent = item.name;
      $(".testi-loc", box).textContent = item.city;
    };
    $$("[data-testi]").forEach(btn => {
      btn.addEventListener("click", () => {
        const [kind, dir] = btn.dataset.testi.split(":");
        const len = kind === "artist" ? TESTIMONIALS.artists.length : TESTIMONIALS.buyers.length;
        if (kind === "artist") aIdx = (aIdx + +dir + len) % len;
        else bIdx = (bIdx + +dir + len) % len;
        drawTesti(kind);
      });
    });
    drawTesti("artist");
    drawTesti("buyer");
  }
}

/* ---------- Paintings Listing & Facet Filters ---------- */
function initListing() {
  const grid = $("#productGrid");
  if (!grid) return;

  const RELIGIOUS = ["buddha", "ganesha", "radha-krishna"];
  let shown = 12;
  let activeMood = params.get("mood") || "";

  // Populate Artist select if present
  const fArtist = $("#fArtist");
  if (fArtist) {
    fArtist.innerHTML = `<option value="">All Curated Artists</option>` +
      ARTISTS.map(a => `<option value="${a.id}">${a.name} (${a.city})</option>`).join("");
    if (params.get("artist")) fArtist.value = params.get("artist");
  }

  const cat = params.get("cat");
  if (cat) (cat === "religious" ? RELIGIOUS : [cat]).forEach(c => { const el = $("#c-" + c); if (el) el.checked = true; });
  if (params.get("type") === "original" && $("#t1")) $("#t1").checked = true;
  if (params.get("type") === "print" && $("#t2")) $("#t2").checked = true;
  if (params.get("q") && $("#fSearch")) $("#fSearch").value = params.get("q");
  if (params.get("sort") && $("#fSort")) $("#fSort").value = params.get("sort");
  if (params.get("offer") === "1" && $("#fOffer")) $("#fOffer").checked = true;

  function renderChips(cats, types, orients, artistId, q, max, offerOnly) {
    const wrap = $("#activeChips");
    if (!wrap) return;
    const chips = [];
    cats.forEach(c => chips.push({ k: "cat", v: c, lbl: CATEGORIES.find(x => x.slug === c)?.name || c }));
    types.forEach(t => chips.push({ k: "type", v: t, lbl: t }));
    orients.forEach(o => chips.push({ k: "orient", v: o, lbl: o }));
    if (activeMood) chips.push({ k: "mood", v: activeMood, lbl: "Mood: " + activeMood });
    if (artistId) chips.push({ k: "artist", v: artistId, lbl: ARTISTS.find(a => a.id === +artistId)?.name });
    if (offerOnly) chips.push({ k: "offer", v: "1", lbl: "Special Offers" });
    if (q) chips.push({ k: "q", v: q, lbl: `"${q}"` });
    if (max < 15000) chips.push({ k: "price", v: max, lbl: `Under ${inr(max)}` });

    wrap.innerHTML = chips.map(ch => `<button type="button" class="filter-chip" data-chip-k="${ch.k}" data-chip-v="${ch.v}">${ch.lbl} <i class="bi bi-x"></i></button>`).join("");
  }

  function apply() {
    const cats = $$(".f-cat:checked").map(i => i.value);
    const types = $$(".f-type:checked").map(i => i.value);
    const orients = $$(".f-orient:checked").map(i => i.value);
    const artistId = fArtist ? fArtist.value : "";
    const offerOnly = $("#fOffer") ? $("#fOffer").checked : false;
    const max = +$("#fPrice").value;
    const q = $("#fSearch").value.trim().toLowerCase();
    $("#priceVal").textContent = inr(max);

    let list = PRODUCTS.filter(p =>
      (!cats.length || cats.includes(p.cat)) &&
      (!types.length || types.includes(p.type)) &&
      (!orients.length || orients.includes(p.orientation)) &&
      (!activeMood || p.mood === activeMood) &&
      (!artistId || p.artist === +artistId) &&
      (!offerOnly || p.offer) &&
      p.price <= max &&
      (!q || (p.title + " " + p.catName + " " + p.medium + " " + artistOf(p).name).toLowerCase().includes(q))
    );

    const s = $("#fSort").value;
    if (s === "low") list.sort((a, b) => a.price - b.price);
    else if (s === "high") list.sort((a, b) => b.price - a.price);
    else if (s === "popular") list.sort((a, b) => b.bestseller - a.bestseller || b.id - a.id);
    else if (s === "az") list.sort((a, b) => a.title.localeCompare(b.title));
    else list.sort((a, b) => b.id - a.id);

    const titleEl = $("#listTitle");
    if (titleEl) {
      titleEl.textContent = cats.length === 1
        ? CATEGORIES.find(c => c.slug === cats[0]).name + " Paintings"
        : (cat === "religious" && cats.length === 3 ? "Religious & Devotional Art"
          : (types.length === 1 ? types[0] + "s" : "Curated Paintings"));
    }

    $("#resultCount").textContent = `Showing ${Math.min(shown, list.length)} of ${list.length} curated artworks`;
    grid.innerHTML = list.length
      ? list.slice(0, shown).map(p => `<div class="col-6 col-md-4">${cardHTML(p)}</div>`).join("")
      : `<div class="col-12 empty-state"><i class="bi bi-search"></i><p class="mt-2">No artworks match your current filters.</p><button class="btn btn-sm btn-outline-dark" id="emptyReset">Reset Filters</button></div>`;

    if ($("#emptyReset")) $("#emptyReset").onclick = resetAll;
    $("#loadMore").classList.toggle("d-none", shown >= list.length);
    renderChips(cats, types, orients, artistId, q, max, offerOnly);
    markWish();
  }

  function resetAll() {
    $$("#filters input[type=checkbox]").forEach(i => i.checked = false);
    if (fArtist) fArtist.value = "";
    activeMood = "";
    $$(".mood-dot").forEach(d => d.classList.remove("active"));
    $("#fPrice").value = 15000;
    $("#fSearch").value = "";
    shown = 12;
    apply();
  }

  $$("#filters input, #filters select, #fSort").forEach(el => el.addEventListener("input", () => { shown = 12; apply(); }));
  $$(".mood-dot").forEach(dot => {
    if (dot.dataset.mood === activeMood) dot.classList.add("active");
    dot.addEventListener("click", () => {
      activeMood = activeMood === dot.dataset.mood ? "" : dot.dataset.mood;
      $$(".mood-dot").forEach(d => d.classList.toggle("active", d.dataset.mood === activeMood));
      shown = 12;
      apply();
    });
  });

  const chipsWrap = $("#activeChips");
  if (chipsWrap) {
    chipsWrap.addEventListener("click", e => {
      const ch = e.target.closest("[data-chip-k]");
      if (!ch) return;
      const { chipK: k, chipV: v } = ch.dataset;
      if (k === "cat") { const el = $("#c-" + v); if (el) el.checked = false; }
      if (k === "type") $$(".f-type").forEach(x => { if (x.value === v) x.checked = false; });
      if (k === "orient") $$(".f-orient").forEach(x => { if (x.value === v) x.checked = false; });
      if (k === "mood") { activeMood = ""; $$(".mood-dot").forEach(d => d.classList.remove("active")); }
      if (k === "artist" && fArtist) fArtist.value = "";
      if (k === "offer" && $("#fOffer")) $("#fOffer").checked = false;
      if (k === "q") $("#fSearch").value = "";
      if (k === "price") $("#fPrice").value = 15000;
      apply();
    });
  }

  $("#loadMore").onclick = () => { shown += 12; apply(); };
  $("#fReset").onclick = resetAll;
  apply();
}

/* ---------- Product Detail Page (Interactive Studio + Provenance) ---------- */
function initProduct() {
  if (!$("#productWrap")) return;
  const p = byId(params.get("id")) || PRODUCTS[0];
  const a = artistOf(p);
  const isOriginal = p.type === "Original Painting";
  let selSize = p.size;
  let selFrame = "wrapped";

  document.title = `${p.title} – ${p.catName} Painting by ${a.name} | ArtNest`;
  $("#pCrumb").innerHTML = `<li class="breadcrumb-item"><a href="index.html">Home</a></li>
    <li class="breadcrumb-item"><a href="paintings.html?cat=${p.cat}">${p.catName}</a></li>
    <li class="breadcrumb-item active">${p.title}</li>`;

  // Prev / Next artwork links
  const idx = PRODUCTS.findIndex(x => x.id === p.id);
  const prevP = PRODUCTS[(idx - 1 + PRODUCTS.length) % PRODUCTS.length];
  const nextP = PRODUCTS[(idx + 1) % PRODUCTS.length];
  if ($("#pPrev")) $("#pPrev").href = `product.html?id=${prevP.id}`;
  if ($("#pNext")) $("#pNext").href = `product.html?id=${nextP.id}`;

  $("#pImg").src = p.img;
  $("#pImg").alt = `${p.title} by ${a.name}`;
  $("#pCat").textContent = `${p.catName} · ${p.type}`;
  $("#pTitle").textContent = p.title;
  $("#pArtist").textContent = `${a.name} · ${a.city}`;
  $("#pArtist").href = "artist-profile.html?id=" + a.id;

  $("#pMedium").textContent = p.medium;
  $("#pSurface").textContent = p.surface || "Belgian Linen Canvas";
  $("#pSize").textContent = p.size;
  $("#pType").textContent = p.type;
  $("#pYear").textContent = p.year || 2026;
  $("#pDelivery").textContent = p.delivery || "Stretched & Ready to Hang";
  $("#pDesc").textContent = p.story || `"${p.title}" is a ${p.type.toLowerCase()} in ${p.medium.toLowerCase()} by ${a.name}, created in ${p.year || 2026} at their ${a.city} studio.`;

  // Render Size & Frame Swatches
  const sizes = isOriginal ? [{ label: p.size }] : PRINT_SIZES;
  if ($("#pSizes")) {
    $("#pSizes").innerHTML = sizes.map(s => `<button type="button" class="swatch-btn ${s.label === selSize ? "active" : ""}" data-p-size="${s.label}">${s.label}</button>`).join("");
  }
  const frames = isOriginal ? FRAME_OPTIONS.original : FRAME_OPTIONS.print;
  if ($("#pFrames")) {
    $("#pFrames").innerHTML = frames.map(f => `<button type="button" class="swatch-btn ${f.key === selFrame ? "active" : ""}" data-p-frame="${f.key}">${f.label}${f.add ? ` (+${inr(f.add)})` : ""}</button>`).join("");
  }

  function syncPricingAndStudio() {
    const unit = getVariantPrice(p, selSize, selFrame);
    const mrp = p.mrp + (unit - p.price);
    const off = Math.round(100 - unit * 100 / mrp);
    $("#pPrice").textContent = inr(unit);
    $("#pMrp").textContent = inr(mrp);
    $("#pOff").textContent = off > 0 ? `${off}% OFF` : "Museum Grade";
    $("#pSize").textContent = selSize;
    if ($("#pFrameBox")) $("#pFrameBox").className = `framed-artwork frame-${selFrame}`;
  }
  syncPricingAndStudio();

  if ($("#pSizes")) {
    $("#pSizes").onclick = e => {
      const b = e.target.closest("[data-p-size]");
      if (!b) return;
      selSize = b.dataset.pSize;
      $$("[data-p-size]").forEach(x => x.classList.toggle("active", x === b));
      syncPricingAndStudio();
    };
  }
  if ($("#pFrames")) {
    $("#pFrames").onclick = e => {
      const b = e.target.closest("[data-p-frame]");
      if (!b) return;
      selFrame = b.dataset.pFrame;
      $$("[data-p-frame]").forEach(x => x.classList.toggle("active", x === b));
      syncPricingAndStudio();
    };
  }
  $$("[data-studio-view]").forEach(b => b.onclick = () => {
    $$("[data-studio-view]").forEach(x => x.classList.toggle("active", x === b));
    const v = b.dataset.studioView;
    $("#pStudioStage").className = "studio-stage" + (v === "canvas" ? "" : " " + v);
  });

  // Make an Offer button for Originals
  if ($("#pOffer")) {
    $("#pOffer").classList.toggle("d-none", !isOriginal);
    $("#pOffer").onclick = () => openOfferModal(p.id);
  }

  $$("[data-q]").forEach(b => b.onclick = () => { $("#pQty").value = Math.max(1, +$("#pQty").value + +b.dataset.q); });
  $("#pAdd").onclick = () => addToCart(p.id, +$("#pQty").value, selSize, selFrame);
  $("#pBuy").onclick = () => addToCart(p.id, +$("#pQty").value, selSize, selFrame);
  $("#pWish").dataset.wish = p.id;

  $("#related").innerHTML = PRODUCTS.filter(x => x.cat === p.cat && x.id !== p.id).slice(0, 4)
    .map(x => `<div class="col-6 col-lg-3">${cardHTML(x)}</div>`).join("");
  markWish();
}

/* ---------- Artist Profile Page ---------- */
function initArtist() {
  if (!$("#aName")) return;
  const a = ARTISTS.find(x => x.id === +params.get("id")) || ARTISTS[0];
  document.title = a.name + " – Artist Profile | ArtNest";
  $("#aAv").textContent = a.name.split(" ").map(w => w[0]).join("");
  $("#aName").textContent = a.name;
  $("#aCity").textContent = a.city;
  $("#aStyle").textContent = a.style;
  $("#aCount").textContent = a.count;
  $("#aExp").textContent = a.exp;
  $("#aBio").textContent = a.bio || `${a.name} is a ${a.city}-based artist with ${a.exp} years of studio practice in ${a.style.toLowerCase()}.`;

  const followBtn = $("#aFollow");
  if (followBtn) {
    const syncFollow = () => {
      const isF = followed.includes(a.id);
      followBtn.innerHTML = isF ? `<i class="bi bi-check2 me-1"></i> Following` : `<i class="bi bi-plus me-1"></i> Follow Artist`;
      followBtn.classList.toggle("btn-dark", isF);
      followBtn.classList.toggle("btn-gold", !isF);
    };
    syncFollow();
    followBtn.onclick = () => {
      if (followed.includes(a.id)) { followed = followed.filter(x => x !== a.id); toast("Unfollowed " + a.name); }
      else { followed.push(a.id); toast("Now following " + a.name); }
      store.set("an_follow", followed);
      syncFollow();
    };
  }

  $("#aWorks").innerHTML = PRODUCTS.filter(p => p.artist === a.id).map(p => `<div class="col-6 col-md-4">${cardHTML(p)}</div>`).join("");
  markWish();
}

/* ---------- Cart Page ---------- */
function renderCartPage() {
  const body = $("#cartBody");
  if (!body) return;
  body.innerHTML = cart.length ? cart.map((i, idx) => {
    const p = byId(i.id);
    const price = i.unitPrice || p.price;
    return `<tr>
      <td><div class="d-flex gap-3 align-items-center"><img src="${p.img}" alt="${p.title}"><div><a href="product.html?id=${p.id}" class="fw-semibold">${p.title}</a><div class="small text-muted">${i.size} · ${getFrameLabel(p, i.frame)}</div></div></div></td>
      <td>${inr(price)}</td>
      <td><div class="qty" style="width:112px"><button type="button" data-dq="${idx}" data-d="-1">−</button><input value="${i.qty}" readonly><button type="button" data-dq="${idx}" data-d="1">+</button></div></td>
      <td class="fw-semibold">${inr(price * i.qty)}</td>
      <td><button class="btn btn-sm text-danger" data-remove-idx="${idx}" aria-label="Remove"><i class="bi bi-trash"></i></button></td>
    </tr>`;
  }).join("") : `<tr><td colspan="5"><div class="empty-state"><i class="bi bi-bag"></i><p class="mt-2">Your cart is empty.</p><a href="paintings.html" class="btn btn-gold">Shop Paintings</a></div></td></tr>`;

  if ($("#sSub")) $("#sSub").textContent = inr(cartSubtotal());
  if ($("#sDisc")) $("#sDisc").textContent = "- " + inr(cartDiscount());
  if ($("#sTotal")) $("#sTotal").textContent = inr(cartTotal());
}

function initCart() {
  if ($("#drawerCouponApply")) {
    if ($("#drawerCouponInput")) $("#drawerCouponInput").value = activeCoupon;
    $("#drawerCouponApply").onclick = () => {
      const code = $("#drawerCouponInput").value.trim().toUpperCase();
      if (couponRate(code) > 0) {
        activeCoupon = code;
        store.set("an_coupon", activeCoupon);
        toast(`Coupon ${code} applied (${Math.round(couponRate(code) * 100)}% off)`);
      } else {
        activeCoupon = "";
        store.set("an_coupon", "");
        toast("Try ART10 or WELCOME10 for 10% off");
      }
      renderDrawer();
      renderCartPage();
    };
  }
  if ($("#drawerNote")) {
    $("#drawerNote").value = orderNote;
    $("#drawerNote").addEventListener("input", e => {
      orderNote = e.target.value;
      store.set("an_note", orderNote);
    });
  }

  if (!$("#cartBody")) return;
  if ($("#coupon")) $("#coupon").value = activeCoupon;
  $("#applyCoupon").onclick = () => {
    const code = $("#coupon").value.trim().toUpperCase();
    if (couponRate(code) > 0) {
      activeCoupon = code;
      store.set("an_coupon", activeCoupon);
      toast(`Coupon applied: ${Math.round(couponRate(code) * 100)}% off`);
    } else {
      activeCoupon = "";
      store.set("an_coupon", "");
      toast("Invalid coupon code (Try ART10 or WELCOME10)");
    }
    renderCartPage();
    renderDrawer();
  };
  renderCartPage();
}

/* ---------- Wishlist Page ---------- */
function initWishlist() {
  const g = $("#wishGrid");
  if (!g) return;
  const draw = () => {
    g.innerHTML = wish.length
      ? wish.map(id => byId(id)).filter(Boolean).map(p => `<div class="col-6 col-md-4 col-lg-3">${cardHTML(p)}</div>`).join("")
      : `<div class="col-12 empty-state"><i class="bi bi-heart"></i><p class="mt-2">Your wishlist is empty.</p><a href="paintings.html" class="btn btn-gold">Discover Paintings</a></div>`;
    markWish();
  };
  document.addEventListener("click", e => { if (e.target.closest("[data-wish]")) setTimeout(draw, 0); });
  draw();
}

/* ---------- Checkout ---------- */
function renderCheckout() {
  const box = $("#coItems");
  if (!box) return;
  box.innerHTML = cart.length ? cart.map(i => {
    const p = byId(i.id);
    const price = i.unitPrice || p.price;
    return `<div class="d-flex gap-3 mb-3 co-item align-items-center">
      <img src="${p.img}" alt="${p.title}">
      <div class="flex-grow-1 small"><b>${p.title}</b><div class="text-muted">${i.size} · Qty ${i.qty}</div></div>
      <span class="fw-medium">${inr(price * i.qty)}</span>
    </div>`;
  }).join("") : `<p class="text-muted">No items in bag. <a href="paintings.html" class="text-gold-dark fw-medium">Explore paintings</a></p>`;
  $("#coTotal").textContent = inr(cartTotal());
}

function placeOrder(form) {
  form.classList.add("was-validated");
  if (!form.checkValidity()) return false;
  if (!cart.length) { toast("Your collector bag is empty"); return false; }
  cart = [];
  activeCoupon = "";
  store.set("an_coupon", "");
  saveCart();
  renderCheckout();
  form.reset();
  form.classList.remove("was-validated");
  toast("Order placed successfully! Confirmation sent (demo).");
  return false;
}

function submitForm(form, msg) {
  form.classList.add("was-validated");
  if (form.checkValidity()) { toast(msg); form.reset(); form.classList.remove("was-validated"); }
  return false;
}

/* ---------- Video Modal ---------- */
function initVideo() {
  const m = $("#vModal");
  if (!m) return;
  const f = $("iframe", m);
  m.addEventListener("show.bs.modal", () => f.src = f.dataset.src);
  m.addEventListener("hidden.bs.modal", () => f.src = "about:blank");
}

/* ---------- Header Chrome & Offcanvas Body Lock ---------- */
function initChrome() {
  const topbar = $("#topPromo");
  if (topbar) {
    if (sessionStorage.getItem("an_promo_closed") === "1") topbar.classList.add("d-none");
    const closeBtn = $(".topbar-close", topbar);
    if (closeBtn) closeBtn.onclick = () => { topbar.classList.add("d-none"); sessionStorage.setItem("an_promo_closed", "1"); };
  }

  const hdr = $(".site-header");
  if (hdr) {
    const onScroll = () => hdr.classList.toggle("scrolled", window.scrollY > 18);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  // Track offcanvas open so floating WhatsApp concierge never overlaps checkout
  const drawer = $("#cartDrawer");
  if (drawer) {
    drawer.addEventListener("show.bs.offcanvas", () => document.body.classList.add("offcanvas-open"));
    drawer.addEventListener("hidden.bs.offcanvas", () => document.body.classList.remove("offcanvas-open"));
  }
}

/* ==========================================================================
   4. Kinetic Color-Splash Preloader (assets/loader.jpeg)
   ========================================================================== */
function createLoaderMarkup() {
  const el = document.createElement("div");
  el.id = "artnestLoader";
  el.className = "an-loader";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", "ArtNest Gallery Opening Sequence");
  el.innerHTML = `
    <canvas id="loaderSplashCanvas" class="an-loader-canvas" aria-hidden="true"></canvas>
    <div class="an-loader-beam an-beam-warm" aria-hidden="true"></div>
    <div class="an-loader-beam an-beam-cool" aria-hidden="true"></div>
    <div class="an-loader-grain" aria-hidden="true"></div>
    <div class="an-loader-stage">
      <div class="an-loader-rings" aria-hidden="true">
        <span class="an-ring r1"></span><span class="an-ring r2"></span><span class="an-ring r3"></span>
      </div>
      <div class="an-loader-portal" id="loaderPortal">
        <div class="an-loader-frame">
          <img src="assets/loader.jpeg" alt="ArtNest Studio Palette and Color Splash" class="an-loader-img">
          <div class="an-loader-splash-pulse" aria-hidden="true"></div>
          <div class="an-loader-prism" aria-hidden="true"></div>
          <div class="an-loader-vignette" aria-hidden="true"></div>
        </div>
        <span class="an-float-chip c1" aria-hidden="true"></span>
        <span class="an-float-chip c2" aria-hidden="true"></span>
        <span class="an-float-chip c3" aria-hidden="true"></span>
        <span class="an-float-chip c4" aria-hidden="true"></span>
      </div>
      <div class="an-loader-hud">
        <div class="an-loader-brand">
          <span class="logo-bars an-loader-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
          <span class="an-brand-word">ART<span class="accent">NEST</span></span>
        </div>
        <p class="an-loader-tagline">Where Pigment Meets Provenance</p>
        <div class="an-loader-meter">
          <div class="an-loader-track"><span class="an-loader-fill" id="loaderFill"></span></div>
          <div class="an-loader-meta">
            <span id="loaderStatus">Awakening the studio palette…</span>
            <span class="an-loader-pct" id="loaderPct">00%</span>
          </div>
        </div>
      </div>
    </div>
    <button type="button" class="an-loader-skip" id="loaderSkip">Enter Gallery <i class="bi bi-arrow-right"></i></button>
  `;
  return el;
}

function runArtNestLoader(opts = {}) {
  let loader = $("#artnestLoader");
  const isReplay = !!opts.replay;
  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (!loader) {
    if (!isReplay) {
      const navEntry = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
      const isReload = navEntry && navEntry.type === "reload";
      if (sessionStorage.getItem("an_seen_loader") === "1" && !isReload) return;
      opts = { ...opts, short: true };
    }
    loader = createLoaderMarkup();
    document.body.prepend(loader);
  }

  document.body.classList.add("an-loading");
  loader.classList.remove("is-done");

  const canvas = $("#loaderSplashCanvas", loader);
  const portal = $("#loaderPortal", loader);
  const fillEl = $("#loaderFill", loader);
  const pctEl = $("#loaderPct", loader);
  const statusEl = $("#loaderStatus", loader);
  const skipBtn = $("#loaderSkip", loader);

  const durationMs = reducedMotion ? 650 : (opts.short ? 1450 : 2550);
  const palette = [
    "255, 46, 136",   // vibrant magenta
    "18, 214, 255",   // studio cyan
    "255, 202, 44",   // saffron gold
    "44, 224, 138",   // viridian emerald
    "255, 106, 47",   // fiery coral
    "196, 152, 98"    // burnished ochre
  ];
  const statuses = [
    "Awakening the studio palette…",
    "Blending archival pigments…",
    "Curating 6,300+ original works…",
    "Opening the exhibition…"
  ];

  let rafId = 0;
  let closed = false;
  let startTime = performance.now();
  let pageLoaded = document.readyState === "complete";
  if (!pageLoaded) window.addEventListener("load", () => { pageLoaded = true; }, { once: true });

  // Dynamic pigment splash emitter originating from the palette inside loader.jpeg
  const particles = [];
  const ctx = canvas && !reducedMotion ? canvas.getContext("2d") : null;
  let pointerOffset = { x: 0, y: 0 };

  function resizeCanvas() {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeCanvas();

  function spawnParticle(burst = false) {
    if (!portal) return;
    const rect = portal.getBoundingClientRect();
    const ox = rect.left + rect.width * (0.34 + Math.random() * 0.34);
    const oy = rect.top + rect.height * (0.64 + Math.random() * 0.16);
    const isBloom = Math.random() < 0.28;
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.45;
    const speed = (burst ? 2.4 : 1.1) + Math.random() * (burst ? 3.8 : 2.3);
    particles.push({
      x: ox,
      y: oy,
      vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 0.9,
      vy: Math.sin(angle) * speed - (burst ? 0.6 : 0.2),
      size: isBloom ? (14 + Math.random() * 26) : (2.2 + Math.random() * 4.8),
      life: 0,
      maxLife: (isBloom ? 55 : 70) + Math.random() * 55,
      color: palette[Math.floor(Math.random() * palette.length)],
      bloom: isBloom,
      wobble: Math.random() * Math.PI * 2
    });
  }

  for (let i = 0; i < 64; i++) {
    spawnParticle(true);
    const pt = particles[particles.length - 1];
    const age = Math.floor(Math.random() * 28);
    pt.life += age;
    pt.x += pt.vx * age;
    pt.y += pt.vy * age - 0.007 * age * age;
  }

  const onPointerMove = e => {
    const nx = (e.clientX / window.innerWidth - 0.5) * 2;
    const ny = (e.clientY / window.innerHeight - 0.5) * 2;
    pointerOffset.x = nx;
    pointerOffset.y = ny;
    if (portal && !reducedMotion) {
      portal.style.transform = `translate3d(${nx * 8}px, ${ny * 6}px, 0) rotateY(${nx * 5}deg) rotateX(${-ny * 4}deg)`;
    }
  };
  loader.addEventListener("pointermove", onPointerMove);
  window.addEventListener("resize", resizeCanvas);

  function finishLoader() {
    if (closed) return;
    closed = true;
    sessionStorage.setItem("an_seen_loader", "1");
    loader.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("resize", resizeCanvas);
    if (rafId) cancelAnimationFrame(rafId);
    if (fillEl) fillEl.style.width = "100%";
    if (pctEl) pctEl.textContent = "100%";
    loader.classList.add("is-done");
    document.body.classList.remove("an-loading");
    setTimeout(() => {
      if (portal) portal.style.transform = "";
    }, 900);
  }

  if (skipBtn) skipBtn.onclick = finishLoader;

  function tick(now) {
    if (closed) return;
    const elapsed = now - startTime;
    const rawPct = Math.min(1, elapsed / durationMs);
    const easedPct = 1 - Math.pow(1 - rawPct, 2.2);
    const pctNum = Math.min(99, Math.round(easedPct * 100));

    if (fillEl) fillEl.style.width = (rawPct >= 1 && pageLoaded ? 100 : pctNum) + "%";
    if (pctEl) pctEl.textContent = String(rawPct >= 1 && pageLoaded ? 100 : pctNum).padStart(2, "0") + "%";
    if (statusEl) {
      const sIdx = Math.min(statuses.length - 1, Math.floor(rawPct * statuses.length));
      if (statusEl.textContent !== statuses[sIdx]) statusEl.textContent = statuses[sIdx];
    }

    if (ctx) {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      ctx.globalCompositeOperation = "lighter";
      if (particles.length < 95) {
        spawnParticle(false);
        if (Math.random() < 0.7) spawnParticle(false);
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life += 1;
        pt.wobble += 0.06;
        pt.vx += Math.sin(pt.wobble) * 0.035 + pointerOffset.x * 0.025;
        pt.vy -= 0.015; // buoyant upward splash lift
        pt.x += pt.vx;
        pt.y += pt.vy;

        const progress = pt.life / pt.maxLife;
        if (progress >= 1) {
          particles.splice(i, 1);
          continue;
        }
        const alpha = progress < 0.2 ? (progress / 0.2) : (1 - (progress - 0.2) / 0.8);
        if (pt.bloom) {
          const g = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, pt.size);
          g.addColorStop(0, `rgba(${pt.color}, ${(alpha * 0.34).toFixed(3)})`);
          g.addColorStop(1, `rgba(${pt.color}, 0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(${pt.color}, ${(alpha * 0.85).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size * (1 - progress * 0.4), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalCompositeOperation = "source-over";
    }

    if ((rawPct >= 1 && pageLoaded) || elapsed >= 3400) {
      finishLoader();
      return;
    }
    rafId = requestAnimationFrame(tick);
  }

  rafId = requestAnimationFrame(tick);
}

/* ==========================================================================
   5. Nocturne-Inspired 3D Spatial Digital Exhibition (#spatialExhibition)
   ========================================================================== */
function initSpatialExhibition() {
  const section = $("#spatialExhibition");
  const corridor = $("#spatialCorridor");
  const rail = $("#spatialRail");
  if (!section || !corridor || !rail || typeof PRODUCTS === "undefined") return;

  const CURATION = [
    { id: 4, glow: "214, 160, 82", glow2: "74, 108, 138", note: "Tactile gold leaf and slate impasto brushwork suspended across raw Belgian linen." },
    { id: 9, glow: "205, 148, 68", glow2: "136, 92, 42", note: "Burnished ochre halo and meditative serenity painted in luminous metallic glazes." },
    { id: 37, glow: "218, 134, 88", glow2: "94, 136, 102", note: "First mountain dawn drifting through misted Sahyadri ridges and sunlit valleys." },
    { id: 61, glow: "68, 124, 178", glow2: "198, 118, 112", note: "Moonlit Vrindavan indigo softened by lotus reflections and sacred flute song." },
    { id: 31, glow: "42, 132, 128", glow2: "212, 152, 66", note: "Deep peacock patina crowned with textured saffron impasto and gold leaf." },
    { id: 73, glow: "196, 142, 64", glow2: "120, 94, 48", note: "Golden forest sunbeams illuminating the proud stillness of the wilderness monarch." },
    { id: 43, glow: "192, 92, 82", glow2: "178, 136, 68", note: "Hand-inked Mithila kachni linework celebrating fortune beneath sacred lotuses." },
    { id: 67, glow: "178, 84, 56", glow2: "216, 198, 168", note: "Spiraling chalk rhythms on terracotta earth honoring harvest and shared dance." }
  ];

  const items = CURATION.map(entry => {
    const p = byId(entry.id) || PRODUCTS[0];
    return { ...entry, product: p, artist: artistOf(p) };
  });

  let activeIdx = 0;
  let lastStepAt = -1000;
  let infoTimer = 0;
  let wheelWalk = false;
  let isFullscreen = false;

  // Build vertical progress rail
  rail.innerHTML = items.map((_, i) => `
    <button type="button" class="spatial-rail-btn ${i === 0 ? "active" : ""}" data-sp-idx="${i}" aria-label="Go to Room ${i + 1}">
      <span class="spatial-rail-num">${String(i + 1).padStart(2, "0")}</span>
    </button>`).join("");

  // Build 3D corridor pieces
  corridor.innerHTML = items.map((item, i) => `
    <div class="spatial-piece" data-piece-idx="${i}">
      <div class="antique-frame">
        <img src="${item.product.img}" alt="${item.product.title} by ${item.artist.name}" loading="${i < 3 ? "eager" : "lazy"}">
      </div>
    </div>`).join("");

  const pieces = $$(".spatial-piece", corridor);
  const railBtns = $$(".spatial-rail-btn", rail);
  const infoBox = $("#spatialInfo");
  const glow1 = $("#spatialGlowPrimary");
  const glow2 = $("#spatialGlowSecondary");
  const prevBtn = $("#spatialPrev");
  const nextBtn = $("#spatialNext");
  const fsBtn = $("#spatialFsBtn");
  const wheelBtn = $("#spatialWheelToggle");

  function renderSpatial(immediate = false) {
    const cur = items[activeIdx];
    const p = cur.product;
    const a = cur.artist;

    // Update dynamic dominant-color atmospheric glow
    if (glow1) {
      glow1.style.background = `radial-gradient(circle, rgba(${cur.glow}, 0.28) 0%, rgba(${cur.glow}, 0.08) 44%, transparent 72%)`;
    }
    if (glow2) {
      glow2.style.background = `radial-gradient(circle, rgba(${cur.glow2}, 0.16) 0%, transparent 70%)`;
    }

    // Update editorial info with crisp micro-transition
    const applyInfo = () => {
      $("#spRoom").textContent = `ROOM ${String(activeIdx + 1).padStart(2, "0")} / ${String(items.length).padStart(2, "0")}`;
      $("#spTitle").textContent = p.title;
      $("#spArtist").textContent = `${a.name} · ${a.city} · ${p.year || 2026}`;
      $("#spDesc").textContent = cur.note;
      $("#spMedium").textContent = p.medium;
      $("#spSize").textContent = p.size;
      $("#spPrice").textContent = inr(p.price);
      $("#spInspectBtn").onclick = () => openQuickView(p.id);
      $("#spAddBtn").onclick = () => addToCart(p.id);
    };

    if (immediate || !infoBox) {
      applyInfo();
    } else {
      clearTimeout(infoTimer);
      infoBox.classList.add("is-switching");
      infoTimer = setTimeout(() => {
        applyInfo();
        infoBox.classList.remove("is-switching");
      }, 170);
    }

    // Position all pieces in 3D spatial depth
    pieces.forEach((el, i) => {
      const d = i - activeIdx;
      el.classList.remove("is-active", "is-passed", "is-far");
      if (d === 0) {
        el.classList.add("is-active");
        el.style.transform = "translate3d(0%, 0%, 0px) scale(1) rotateY(0deg)";
        el.style.opacity = "1";
        el.style.filter = "blur(0px) brightness(1)";
        el.style.zIndex = "30";
      } else if (d > 0) {
        const tx = d === 1 ? 31 : (d === 2 ? 50 : 64);
        const ty = d === 1 ? -4 : (d === 2 ? -7 : -9);
        const tz = -340 * d;
        const sc = Math.max(0.28, 1 - d * 0.25);
        const ry = -Math.min(10, d * 4.5);
        const blur = Math.min(7, d * 1.9);
        const op = d === 1 ? 0.64 : (d === 2 ? 0.34 : (d === 3 ? 0.14 : 0));
        const br = Math.max(0.35, 1 - d * 0.24);
        if (d > 3) el.classList.add("is-far");
        el.style.transform = `translate3d(${tx}%, ${ty}%, ${tz}px) scale(${sc}) rotateY(${ry}deg)`;
        el.style.opacity = String(op);
        el.style.filter = `blur(${blur}px) brightness(${br})`;
        el.style.zIndex = String(25 - d);
      } else {
        el.classList.add("is-passed");
        el.style.transform = "translate3d(-16%, 2%, 340px) scale(1.22)";
        el.style.opacity = "0";
        el.style.filter = "blur(7px) brightness(0.85)";
        el.style.zIndex = "40";
      }
    });

    railBtns.forEach((b, i) => b.classList.toggle("active", i === activeIdx));
    if (prevBtn) prevBtn.disabled = activeIdx === 0;
    if (nextBtn) nextBtn.disabled = activeIdx === items.length - 1;
  }

  function goTo(idx) {
    const clamped = Math.max(0, Math.min(items.length - 1, idx));
    if (clamped === activeIdx) return;
    activeIdx = clamped;
    renderSpatial(false);
  }

  function step(dir) {
    const now = performance.now();
    if (now - lastStepAt < 560) return;
    lastStepAt = now;
    goTo(activeIdx + dir);
  }

  // Click handlers: rail, prev/next, distant paintings
  rail.addEventListener("click", e => {
    const b = e.target.closest("[data-sp-idx]");
    if (b) goTo(+b.dataset.spIdx);
  });
  if (prevBtn) prevBtn.onclick = () => goTo(activeIdx - 1);
  if (nextBtn) nextBtn.onclick = () => goTo(activeIdx + 1);

  corridor.addEventListener("click", e => {
    const pc = e.target.closest("[data-piece-idx]");
    if (!pc) return;
    const idx = +pc.dataset.pieceIdx;
    if (idx === activeIdx) openQuickView(items[idx].product.id);
    else goTo(idx);
  });

  // Subtle 3D tilt on active piece
  corridor.addEventListener("pointermove", e => {
    const activeEl = pieces[activeIdx];
    if (!activeEl) return;
    const r = corridor.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width - 0.5;
    const ny = (e.clientY - r.top) / r.height - 0.5;
    const frame = $(".antique-frame", activeEl);
    if (frame) frame.style.transform = `rotateY(${nx * 5}deg) rotateX(${-ny * 4}deg)`;
  });
  corridor.addEventListener("pointerleave", () => {
    const frame = $(".antique-frame", pieces[activeIdx]);
    if (frame) frame.style.transform = "";
  });

  // Fullscreen toggle + intentional scroll-lock walking
  function setFullscreen(on) {
    isFullscreen = on;
    section.classList.toggle("is-fullscreen", on);
    document.body.classList.toggle("spatial-fs-open", on);
    if (fsBtn) {
      fsBtn.innerHTML = on
        ? `<i class="bi bi-fullscreen-exit"></i><span>Exit Exhibition</span>`
        : `<i class="bi bi-arrows-fullscreen"></i><span>Fullscreen Walk</span>`;
    }
  }
  if (fsBtn) fsBtn.onclick = () => setFullscreen(!isFullscreen);
  if (wheelBtn) {
    wheelBtn.onclick = () => {
      wheelWalk = !wheelWalk;
      wheelBtn.setAttribute("aria-pressed", wheelWalk ? "true" : "false");
      toast(wheelWalk ? "Wheel Walk enabled inside Spatial Exhibition" : "Wheel Walk paused for normal page scroll");
    };
  }

  section.addEventListener("wheel", e => {
    if (!isFullscreen && !wheelWalk) return;
    const dy = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (Math.abs(dy) < 12) return;
    const dir = dy > 0 ? 1 : -1;
    // Inline Wheel Walk releases smoothly at start/end so visitor never gets trapped
    if (!isFullscreen && ((dir < 0 && activeIdx === 0) || (dir > 0 && activeIdx === items.length - 1))) {
      return;
    }
    e.preventDefault();
    step(dir);
  }, { passive: false });

  // Touch & drag walking
  let dragStartX = null;
  let dragStartY = null;
  corridor.addEventListener("pointerdown", e => { dragStartX = e.clientX; dragStartY = e.clientY; });
  window.addEventListener("pointerup", e => {
    if (dragStartX === null) return;
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    dragStartX = null;
    dragStartY = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
  });

  // Keyboard navigation
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && isFullscreen) { setFullscreen(false); return; }
    if (!isFullscreen) return;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); step(1); }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); step(-1); }
  });

  renderSpatial(true);
}

/* ==========================================================================
   6. Chiaroscuro Sanctuary Archway (Cursor Lantern, 3D Parallax & Motes)
   ========================================================================== */
function initSanctuaryArchway() {
  const stage = $("#archwayStage");
  const canvas = $("#archwayMotesCanvas");
  if (!stage) return;

  const hotspots = $$(".archway-hotspot", stage);
  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let targetX = 0.5;
  let targetY = 0.45;
  let curX = 0.5;
  let curY = 0.45;
  let hovering = false;
  let inView = true;
  let rafId = 0;

  const ctx = canvas ? canvas.getContext("2d") : null;
  const motes = Array.from({ length: 40 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.9 + Math.random() * 2.1,
    vy: -(0.0004 + Math.random() * 0.0008),
    vx: (Math.random() - 0.5) * 0.0003,
    phase: Math.random() * Math.PI * 2
  }));

  function resizeMotes() {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = stage.clientWidth * dpr;
    canvas.height = stage.clientHeight * dpr;
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeMotes();
  window.addEventListener("resize", resizeMotes);

  stage.addEventListener("pointerenter", () => { hovering = true; });
  stage.addEventListener("pointerleave", () => { hovering = false; });
  stage.addEventListener("pointermove", e => {
    const r = stage.getBoundingClientRect();
    hovering = true;
    targetX = Math.max(0.05, Math.min(0.95, (e.clientX - r.left) / r.width));
    targetY = Math.max(0.08, Math.min(0.92, (e.clientY - r.top) / r.height));
  });

  if (typeof IntersectionObserver !== "undefined") {
    const io = new IntersectionObserver(entries => {
      inView = entries[0].isIntersecting;
      if (inView && !rafId) rafId = requestAnimationFrame(animate);
    }, { threshold: 0.05 });
    io.observe(stage);
  }

  function animate(now) {
    if (!inView) {
      rafId = 0;
      return;
    }
    if (!hovering && !reducedMotion) {
      const t = now * 0.00055;
      targetX = 0.5 + Math.sin(t) * 0.34;
      targetY = 0.45 + Math.sin(t * 1.7) * 0.14;
    }

    const ease = reducedMotion ? 0.3 : 0.11;
    curX += (targetX - curX) * ease;
    curY += (targetY - curY) * ease;

    stage.style.setProperty("--lx", (curX * 100).toFixed(2) + "%");
    stage.style.setProperty("--ly", (curY * 100).toFixed(2) + "%");
    if (!reducedMotion) {
      stage.style.setProperty("--px", ((curX - 0.5) * 26).toFixed(2) + "px");
      stage.style.setProperty("--py", ((curY - 0.5) * 16).toFixed(2) + "px");
    }

    const w = stage.clientWidth;
    const h = stage.clientHeight;
    const lxPx = curX * w;
    const lyPx = curY * h;

    // Illuminate bay plaques near cursor lantern & sync mobile bar
    const bayCenters = [0.112, 0.296, 0.5, 0.704, 0.888];
    const bayMeta = [
      { cat: "Abstract", title: "Golden Drift", qv: 4 },
      { cat: "Landscape", title: "Sahyadri Morning", qv: 37 },
      { cat: "Atelier Muse", title: "The Color Origin", replay: true },
      { cat: "Devotional", title: "Divine Love", qv: 61 },
      { cat: "Sacred Gold", title: "Vighnaharta", qv: 31 }
    ];
    let nearestIdx = 2;
    let nearestDist = Infinity;
    hotspots.forEach((hs, idx) => {
      const dist = Math.hypot(lxPx - bayCenters[idx] * w, lyPx - 0.5 * h);
      hs.classList.toggle("is-near", dist < Math.max(135, w * 0.13));
      if (dist < nearestDist) { nearestDist = dist; nearestIdx = idx; }
    });
    const mobCat = $("#archwayMobCat");
    const mobTitle = $("#archwayMobTitle");
    const mobBtn = $("#archwayMobBtn");
    if (mobCat && mobTitle && mobBtn) {
      const info = bayMeta[nearestIdx];
      if (mobTitle.textContent !== info.title) {
        mobCat.textContent = info.cat;
        mobTitle.textContent = info.title;
        mobBtn.textContent = info.replay ? "Replay Intro" : "Inspect Work";
        mobBtn.onclick = () => (info.replay ? runArtNestLoader({ replay: true }) : openQuickView(info.qv));
      }
    }

    // Draw drifting luminous motes
    if (ctx && !reducedMotion) {
      ctx.clearRect(0, 0, w, h);
      for (const m of motes) {
        m.y += m.vy;
        m.x += m.vx + Math.sin(now * 0.001 + m.phase) * 0.00018;
        if (m.y < -0.04) m.y = 1.04;
        if (m.x < 0) m.x = 1;
        if (m.x > 1) m.x = 0;

        const mx = m.x * w;
        const my = m.y * h;
        const dist = Math.hypot(mx - lxPx, my - lyPx);
        const boost = Math.max(0, 1 - dist / 240);
        const alpha = 0.12 + boost * 0.65;
        ctx.fillStyle = `rgba(255, 218, 152, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(mx, my, m.r * (1 + boost * 0.65), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    rafId = requestAnimationFrame(animate);
  }

  rafId = requestAnimationFrame(animate);
}

/* ==========================================================================
   7. Lookbook Gallery Wall Spotlight & Cross-Page Hooks
   ========================================================================== */
function initLookbookLantern() {
  const stage = $("#lookbookSection .lookbook-stage");
  if (!stage) return;
  stage.addEventListener("pointermove", e => {
    const r = stage.getBoundingClientRect();
    stage.style.setProperty("--llx", (((e.clientX - r.left) / r.width) * 100).toFixed(2) + "%");
    stage.style.setProperty("--lly", (((e.clientY - r.top) / r.height) * 100).toFixed(2) + "%");
  });
}

document.addEventListener("click", e => {
  const replay = e.target.closest("[data-replay-loader]");
  if (replay) {
    e.preventDefault();
    runArtNestLoader({ replay: true });
  }
});

document.addEventListener("DOMContentLoaded", () => {
  runArtNestLoader();
  if ($("#yr")) $("#yr").textContent = new Date().getFullYear();
  initChrome();
  renderCounts();
  renderDrawer();
  markWish();
  initHome();
  initSpatialExhibition();
  initSanctuaryArchway();
  initLookbookLantern();
  initListing();
  initProduct();
  initArtist();
  initCart();
  initWishlist();
  if ($("#offersGrid")) {
    $("#offersGrid").innerHTML = PRODUCTS.filter(p => p.offer).map(p => `<div class="col-6 col-md-4 col-lg-3">${cardHTML(p, { showSale: true })}</div>`).join("");
    markWish();
  }
  renderCheckout();
  initVideo();
});
