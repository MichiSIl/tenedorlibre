/* =========================================================
   Cuisine M&F — JS principal (popup de login robusto)
   ========================================================= */

/* ============== AUTH (mock) ============== */
const Auth = {
  isAuthed() {
    try { return localStorage.getItem('authed') === '1'; } catch { return false; }
  },
  setAuthed(email, name) {
    try {
      localStorage.setItem('authed', '1');
      if (email) localStorage.setItem('userEmail', email);
      if (name)  localStorage.setItem('userName',  name);
    } catch {}
  },
  clear() {
    try {
      localStorage.removeItem('authed');
      localStorage.removeItem('userEmail');
      localStorage.removeItem('userName');
    } catch {}
  }
};
// Helper dev para probar rápido:
window.cmfLogout = () => { Auth.clear(); alert('Sesión borrada. Probá de nuevo.'); };

/* ============== INTENT (a dónde quería ir) ============== */
const Intent = {
  save(intent) { try { sessionStorage.setItem('intent', JSON.stringify(intent)); } catch {} },
  load()       { try { return JSON.parse(sessionStorage.getItem('intent')||'null'); } catch { return null; } },
  clear()      { try { sessionStorage.removeItem('intent'); } catch {} }
};

/* ============== NAV básico ============== */
function wireNavBasics(){
  const header = document.querySelector('.site-header');
  const toggle = document.querySelector('.nav-toggle');
  const links  = document.getElementById('site-nav') || document.querySelector('.links');

  if (toggle && links){
    toggle.addEventListener('click', () => {
      const open = links.classList.toggle('open');
      document.body.classList.toggle('nav-open', open);
      toggle.setAttribute('aria-expanded', String(open));
    });
  }
  const onScroll = () => {
    if (window.scrollY > 6) header?.classList.add('scrolled');
    else header?.classList.remove('scrolled');
  };
  onScroll();
  window.addEventListener('scroll', onScroll);
}

/* ============== MODAL DE RECETA (si ya está logueado) ============== */
/* ============== MODAL DE RECETA (completo) ============== */
function openRecipeFromCard(card, dialog) {
  const imgEl   = dialog.querySelector('#recipe-modal-img');
  const titleEl = dialog.querySelector('#recipe-modal-title');
  const metaEl  = dialog.querySelector('#recipe-modal-meta');
  const bodyEl  = dialog.querySelector('.recipe-modal-body');
  const btnX    = dialog.querySelector('.recipe-modal-close');

  const img   = card.querySelector('img');
  const title = card.querySelector('.title');
  const meta  = card.querySelector('.meta');

  // Imagen de la receta (evita que quede negra)
  if (img) {
    const src = img.currentSrc || img.src || img.getAttribute('src') || '';
    imgEl.src = src;
    imgEl.alt = img.alt || '';
  } else {
    imgEl.removeAttribute('src');
    imgEl.alt = '';
  }

  // Título y meta
  const t = (title?.textContent || '').trim();
  titleEl.textContent = t || 'Receta';
  metaEl.textContent  = (meta?.textContent  || '').trim();

  // Contenido real si existe en RECIPE_HTML, si no un placeholder
  const html = (typeof RECIPE_HTML !== 'undefined' && RECIPE_HTML[t])
    ? RECIPE_HTML[t]
    : `<p class="muted">Próximamente: ingredientes y paso a paso.</p>`;

  bodyEl.innerHTML = `
    ${html}
    <div class="modal-actions">
      <button class="btn secondary" id="recipe-modal-back">Cerrar</button>
    </div>`;

  // Cerrar modal
  const close = () => { try { dialog.close(); } catch { dialog.removeAttribute('open'); } };
  dialog.querySelector('#recipe-modal-back')?.addEventListener('click', close, { once:true });
  btnX?.addEventListener('click', close, { once:true });

  // Abrir modal (con fallback)
  try {
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open','');
  } catch {
    dialog.setAttribute('open','');
  }
}


/* ============== LOGIN POPUP (robusto + sin duplicar eventos) ============== */
function wireLoginPopupOnce(dialog){
  if (!dialog || dialog.dataset.wired === '1') return;
  dialog.dataset.wired = '1';

  const closeBtn = dialog.querySelector('.login-modal-close');
  closeBtn?.addEventListener('click', () => {
    try { dialog.close(); } catch { dialog.removeAttribute('open'); }
  });

  const form         = dialog.querySelector('#auth-form');
  const radios       = form?.querySelectorAll('input[name="mode"]') || [];
  const signupFields = form?.querySelector('#signup-fields');
  const errorP       = form?.querySelector('.form-error');

  radios.forEach((r) => r.addEventListener('change', () => {
    if (!form) return;
    signupFields.hidden = form.querySelector('input[name="mode"]:checked').value !== 'signup';
  }));

  if (form && !form.dataset.wired){
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = form.querySelector('#email')?.value?.trim();
      const name  = form.querySelector('#name')?.value?.trim();
      if (!email) { if (errorP) errorP.textContent = 'Ingresá un email válido.'; return; }

      Auth.setAuthed(email, name);

      try { dialog.close(); } catch { dialog.removeAttribute('open'); }

      const intent = Intent.load();
      Intent.clear();

      if (intent?.reason === 'see-all' || intent?.reason === 'card') {
        location.href = intent.href || 'recetas.html';
      } else {
        location.reload();
      }
    });
    form.dataset.wired = '1';
  }
}

function openLoginPopup(reason = 'manual', href = location.pathname) {
  const loginDialog = document.getElementById('login-modal');
  if (!loginDialog) {  // Fallback duro: página de login
    Intent.save({ reason, href });
    location.href = 'login.html';
    return;
  }

  // Guardar intención (adónde volver después)
  Intent.save({ reason, href });

  // Asegurar wiring una sola vez
  wireLoginPopupOnce(loginDialog);

  // Abrir modal con fallback
  try {
    if (typeof loginDialog.showModal === 'function') loginDialog.showModal();
    else loginDialog.setAttribute('open', '');
  } catch {
    // Si algo falla (navegador raro / polyfill ausente) -> redirigir a login.html
    location.href = 'login.html';
  }
}

/* ============== INICIALIZACIÓN ============== */
document.addEventListener('DOMContentLoaded', () => {
  wireNavBasics();

  // Interceptar “Ver todas”
  const seeAllSelector = 'a[href$="recetas.html"], a[href*="recetas.html?"], [data-see-all]';
  document.querySelectorAll(seeAllSelector).forEach(el => {
    el.addEventListener('click', (e) => {
      if (Auth.isAuthed()) return;   // Si ya hay sesión, dejá navegar
      e.preventDefault();
      openLoginPopup('see-all', 'recetas.html');
    });
  });

  // Interceptar cualquier .recipe-card (en index.html y recetas.html)
  document.addEventListener('click', (e) => {
    const card = e.target.closest?.('.recipe-card');
    if (!card) return;

    if (!Auth.isAuthed()) {
      e.preventDefault();
      openLoginPopup('card', location.pathname.includes('recetas.html') ? 'recetas.html' : 'index.html');
      return;
    }

    const recipeDialog = document.getElementById('recipe-modal');
    if (recipeDialog) {
      e.preventDefault();
      openRecipeFromCard(card, recipeDialog);
    }
  });

});

/* === Registrarse → login con redirect a la página actual (robusto) === */
(() => {
  const LOGIN_PAGE = 'login.html';

  // Detecta el link de "Registrarse" por data-attr o por el texto
  const isSignupLink = (a) =>
    a?.hasAttribute('data-signup') ||
    /registrarse/i.test(a?.textContent || '');

  // Arma login.html?redirect=<URL actual>
  const withRedirect = () => {
    const u = new URL(LOGIN_PAGE, location.href);
    u.searchParams.set('redirect', location.href);
    return u.href;
  };

  // Inicializa href (por si el HTML puso solo login.html)
  const init = () => {
    document.querySelectorAll('#site-nav a, .links a, a[data-signup]').forEach(a => {
      if (isSignupLink(a)) a.setAttribute('href', withRedirect());
    });
  };
  init();

  // Re-init si el menú cambia dinámicamente
  new MutationObserver(init).observe(document.body, { childList: true, subtree: true });

  // Intercepta clics y fuerza la redirección (aunque otro handler cambie cosas)
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!isSignupLink(a)) return;

    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation?.();
    location.href = withRedirect();
  }, true); // capture = true
})();

// === Reseñas (localStorage) ===
const KEY = "cmf-reviews";
const $ = (sel, ctx=document) => ctx.querySelector(sel);
const $$ = (sel, ctx=document) => Array.from(ctx.querySelectorAll(sel));

function getReviews(){ try{return JSON.parse(localStorage.getItem(KEY))||[]}catch{return[]} }
function saveReview(r){ const all=getReviews(); all.unshift(r); localStorage.setItem(KEY,JSON.stringify(all)); renderReviews(); }
function avgStars(list){ return list.length? (list.reduce((a,b)=>a+b.puntaje,0)/list.length).toFixed(1):0; }

function renderReviews(){
  const list=getReviews();
  const avgEl = document.querySelector("#avg");
  if(avgEl) avgEl.textContent=`⭐ ${avgStars(list)}`;
  const wrap=document.querySelector("#reviews-list");
  if(!wrap) return;
  wrap.innerHTML="";
  if(list.length===0){
    wrap.innerHTML='<p class="muted">Todavía no hay reseñas. ¡Sé la primera persona en opinar!</p>';
    return;
  }
  list.slice(0,6).forEach(r=>{
    const el=document.createElement("div");
    el.className="review-item";
    el.innerHTML=`
      <div class="row-between"><strong>${r.nombre}</strong>
        <span class="stars" aria-label="Puntaje">${"★".repeat(r.puntaje)}${"☆".repeat(5-r.puntaje)}</span>
      </div>
      <p style="margin:.5rem 0 0">${r.comentario}</p>`;
    wrap.appendChild(el);
  });
}

function initStars(){
  const holder=document.querySelector("#stars-input");
  if(!holder) return;
  const btns=holder.querySelectorAll("button");
  btns.forEach(b=>{
    b.addEventListener("click",()=>{
      const v=Number(b.dataset.v);
      document.querySelector("#puntaje").value=v;
      btns.forEach(x=>x.classList.toggle("active",Number(x.dataset.v)<=v));
    });
  });
}

function initReviewForm(){
  const form=document.querySelector("#review-form");
  if(!form) return;
  form.addEventListener("submit",e=>{
    e.preventDefault();
    const nombre=document.querySelector("#nombre").value.trim();
    const comentario=document.querySelector("#comentario").value.trim();
    const puntaje=Number(document.querySelector("#puntaje").value||0);
    if(!nombre||!comentario||!puntaje){alert("Completá nombre, comentario y puntaje (1 a 5 estrellas).");return;}
    saveReview({nombre,comentario,puntaje,ts:Date.now()});
    e.target.reset();
    document.querySelector("#puntaje").value=0;
    document.querySelectorAll("#stars-input button").forEach(b=>b.classList.remove("active"));
  });
}

document.addEventListener("DOMContentLoaded",()=>{
  renderReviews();
  initStars();
  initReviewForm();
});
