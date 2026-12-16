(() => {
  // Destino del formulario: el mismo Google Apps Script que usaba el sitio anterior.
  const DESTINO = "https://script.google.com/macros/s/AKfycbwy4LQ2ZxFX-BKumeljmFlHSX__Yt3ZvFdgdnrvfKj8Wq45Q75_PiEZQiDs_CIKSZCHBg/exec";
  const linea = document.body.dataset.linea || "general";
  // Eventos de conversión en GA4: lead_contacto, lead_whatsapp, lead_agendar, lead_telefono
  // Conversiones de Google Ads: formulario y contacto directo (WhatsApp, teléfono, reunión)
  const ADS = "AW-860165630", CONV = { lead_contacto: "zLnKCPeQt80dEP6rlJoD" }, DIRECTO = "JV9tCPqQt80dEP6rlJoD";
  const hay = typeof window.gtag === "function" && !window.masserInterno; // equipos internos no se miden
  if (hay) window.gtag("config", ADS);
  // Solo Analytics: interacciones que ayudan a entender la página, pero no son contactos.
  const uso = (n, p) => { if (hay) window.gtag("event", n, { linea, ...p }); };
  const evento = (n, p) => {
    if (!hay) return;
    uso(n, p);
    window.gtag("event", "conversion", { send_to: ADS + "/" + (CONV[n] || DIRECTO) });
  };

  // www.masser.cl/?interno=1 deja de contar este equipo; ?interno=0 lo vuelve a contar.
  const interno = new URLSearchParams(location.search).get("interno");
  if (interno === "1" || interno === "0") {
    const av = document.createElement("p");
    av.setAttribute("role", "status");
    av.style.cssText = "position:fixed;left:16px;right:16px;bottom:16px;z-index:99;margin:0 auto;max-width:520px;padding:16px 20px;background:#fff;color:#1d272d;box-shadow:0 4px 24px rgba(0,0,0,.35);text-align:center";
    av.textContent = interno === "0" ? "Este equipo vuelve a contarse en las estadísticas de Masser." : window.masserInterno ? "Listo: las visitas de este equipo ya no se cuentan en las estadísticas de Masser." : "No se pudo guardar la marca. Ábrelo en una ventana normal, no en modo incógnito.";
    document.body.append(av); setTimeout(() => av.remove(), 12000);
  }

  document.addEventListener("click", e => {
    const a = e.target.closest("a[href]"); if (!a) return;
    const h = a.getAttribute("href");
    const ubicacion = a.matches(".wa") ? "boton_flotante" : a.closest("header, .top") ? "menu" : a.closest(".hero") ? "portada" : a.closest("footer") ? "pie" : "contenido";
    if (h.includes("wa.me/")) evento("lead_whatsapp", { metodo: "whatsapp", ubicacion });
    else if (h.startsWith("tel:")) evento("lead_telefono", { metodo: "telefono", ubicacion });
    else if (h.includes("calendly.com")) evento("lead_agendar", { metodo: "calendly", ubicacion });
    else if (h.startsWith("mailto:")) uso("clic_correo", { metodo: "correo", ubicacion });
    else if (h.endsWith("#cotizar")) uso("clic_cotizar", { ubicacion });
  });

  const mb = document.querySelector(".mb"), nav = document.querySelector(".top nav");
  mb.addEventListener("click", () => mb.setAttribute("aria-expanded", nav.classList.toggle("ab")));

  for (const c of document.querySelectorAll(".ad")) {
    const r = c.querySelector("input");
    r.addEventListener("input", () => c.style.setProperty("--x", r.value + "%"));
    r.addEventListener("change", () => uso("ver_antes_despues", { detalle: r.getAttribute("aria-label") || "" }), { once: true });
  }

  for (const v of document.querySelectorAll("video")) {
    const detalle = v.getAttribute("aria-label") || "", vistos = new Set();
    const marca = (n, pct) => { if (!vistos.has(pct)) { vistos.add(pct); uso(n, { detalle, video_percent: pct }); } };
    v.addEventListener("play", () => marca("video_start", 0));
    v.addEventListener("timeupdate", () => { const x = v.currentTime / v.duration * 100; for (const q of [25, 50, 75]) if (x >= q) marca("video_progress", q); });
    v.addEventListener("ended", () => marca("video_complete", 100));
  }

  // En pantallas chicas el botón flotante no tapa los campos del formulario.
  const wa = document.querySelector(".wa");
  const mira = new IntersectionObserver(es => wa.classList.toggle("oculto", innerWidth < 700 && es.some(x => x.isIntersecting)));
  document.querySelectorAll("form[data-contacto]").forEach(f => mira.observe(f));

  for (const f of document.querySelectorAll("form[data-contacto]")) {
    const m = f.querySelector(".msg"), b = f.querySelector("button"), t = b.textContent;
    const di = (c, x) => { m.className = "msg " + c; m.textContent = x; };
    f.addEventListener("submit", async e => {
      e.preventDefault(); di("", "");
      const d = Object.fromEntries(new FormData(f));
      if (d._gotcha) return;
      if (d.telefono.replace(/\D/g, "").length < 8) { di("err", "Revisa el teléfono: faltan dígitos."); uso("formulario_error", { detalle: "telefono_incompleto" }); f.telefono.focus(); return; }
      // El receptor conoce nombre, telefono, email, tipo y mensaje: lo demás viaja dentro del mensaje.
      const mensaje = [d.mensaje, d.comuna && "Comuna: " + d.comuna, d.superficie && "Superficie aprox.: " + d.superficie + " m²", "Página: " + location.pathname].filter(Boolean).join("\n");
      b.disabled = true; b.textContent = "Enviando…";
      try {
        const r = await fetch(DESTINO, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
          body: new URLSearchParams({ nombre: d.nombre, telefono: d.telefono, email: d.email, tipo: d.tipo, mensaje }).toString() });
        let ok = r.ok;
        try { const j = await r.json(); ok = ok && j && j.ok; } catch (_) {}
        if (!ok) throw 0;
        evento("lead_contacto", { tipo_proyecto: d.tipo, metodo: "formulario_web" });
        f.reset(); di("ok", "Recibimos tu solicitud. Te contactaremos a la brevedad.");
      } catch (_) { di("err", "No se pudo enviar. Inténtalo otra vez o escríbenos por WhatsApp al +56 9 6659 3109."); uso("formulario_error", { detalle: "no_se_envio" }); }
      finally { b.disabled = false; b.textContent = t; }
    });
  }
})();
