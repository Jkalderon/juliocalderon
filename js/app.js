function renderProfile(profile, kpis) {
    if (!profile) return;
    document.getElementById("hero-role").textContent = profile.role || "";
    document.getElementById("hero-prefix").textContent = profile.headlinePrefix || "";
    document.getElementById("hero-suffix").textContent = profile.headlineSuffix || "";
    document.getElementById("hero-tagline").textContent = profile.tagline || "";

    const photo = document.getElementById("hero-photo");
    if (profile.photo) photo.src = safeUrl(profile.photo);

    // QR Modal data
    const waUrl = `https://wa.me/${(profile.whatsapp || "").replace(/\D/g, "")}`;
    document.getElementById("qr-image").src =
        `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(waUrl)}`;
    document.getElementById("qr-wa-link").href = waUrl;
    const emailLink = document.getElementById("qr-email-link");
    emailLink.href = `mailto:${profile.email || ""}`;
    emailLink.textContent = profile.email || "";

    // KPIs (ahora renderizados dentro de "Más sobre mí")
    const kpiContainer = document.getElementById("hero-kpis");
    kpiContainer.innerHTML = "";
    (kpis || []).forEach((kpi) => {
        const colorClass = kpi.color === "cyan" ? "text-cyan-electric" : "text-primary";
        const card = el("div", "bg-black/60 border border-[#1f3a28] rounded-lg p-4 text-center hover:border-primary/60 transition-colors");
        card.appendChild(el("div", `text-2xl md:text-3xl font-bold font-mono ${colorClass}`, kpi.value));
        card.appendChild(el("div", "text-xs text-gray-400 mt-1", kpi.label));
        kpiContainer.appendChild(card);
    });
}