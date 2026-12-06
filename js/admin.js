/* --- TAB 1: PERFIL & TERMINAL --- */
function renderProfileTab(box) {
    const p = state.data.profile;
    const t = state.data.terminal;
    const grid = document.createElement("div");
    grid.className = "grid grid-cols-1 md:grid-cols-2 gap-4";

    grid.appendChild(inputField("Cargo / Título Profesional", p.role, (v) => p.role = v));
    grid.appendChild(inputField("Titular Principal (Verde)", p.headlinePrefix, (v) => p.headlinePrefix = v));
    grid.appendChild(inputField("Titular Secundario (Cyan)", p.headlineSuffix, (v) => p.headlineSuffix = v));
    grid.appendChild(inputField("Subtítulo Hero (>)", p.tagline, (v) => p.tagline = v));
    grid.appendChild(inputField("Email de contacto", p.email, (v) => p.email = v));
    grid.appendChild(inputField("WhatsApp (solo números, ej. 50378035879)", p.whatsapp, (v) => p.whatsapp = v));
    grid.appendChild(inputField("LinkedIn URL", p.socials.linkedin, (v) => p.socials.linkedin = v));
    grid.appendChild(inputField("GitHub URL", p.socials.github, (v) => p.socials.github = v));
    grid.appendChild(inputField("X / Twitter URL", p.socials.x, (v) => p.socials.x = v));
    grid.appendChild(inputField("Frase destacada en Terminal", t.lead, (v) => t.lead = v, "textarea"));
    grid.appendChild(inputField("Marcos/Normativas (separados por coma)", (t.frameworks || []).join(", "), (v) => {
        t.frameworks = v.split(",").map((s) => s.trim()).filter(Boolean);
    }, "textarea"));

    box.appendChild(grid);
}