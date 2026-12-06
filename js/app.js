let siteData = null;
let currentAcademicFilter = "Todos";

document.addEventListener("DOMContentLoaded", () => {
    setupNavigationAndModals();
    loadSiteData();
});

function setupNavigationAndModals() {
    const menuBtn = document.getElementById("mobile-menu-btn");
    const mobileMenu = document.getElementById("mobile-menu");

    if (menuBtn && mobileMenu) {
        menuBtn.addEventListener("click", () => {
            const isHidden = mobileMenu.classList.contains("hidden");
            mobileMenu.classList.toggle("hidden", !isHidden);
            mobileMenu.classList.toggle("flex", isHidden);
            menuBtn.setAttribute("aria-expanded", String(isHidden));
        });

        document.querySelectorAll(".mobile-nav-link").forEach((link) => {
            link.addEventListener("click", () => {
                mobileMenu.classList.add("hidden");
                mobileMenu.classList.remove("flex");
                menuBtn.setAttribute("aria-expanded", "false");
            });
        });
    }

    ["popup-qr", "resource-modal", "post-modal"].forEach((id) => {
        const modal = document.getElementById(id);
        if (modal) {
            modal.addEventListener("click", (e) => {
                if (e.target === modal) closeModals();
            });
        }
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeModals();
    });
}

function safeUrl(url) {
    if (!url || typeof url !== "string") return "#";
    const trimmed = url.trim();
    if (
        trimmed.startsWith("https://") ||
        trimmed.startsWith("http://") ||
        trimmed.startsWith("./") ||
        trimmed.startsWith("mailto:")
    ) {
        return trimmed;
    }
    return "#";
}

function setText(id, value) {
    const node = document.getElementById(id);
    if (node) node.textContent = value || "";
}

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
}

async function loadSiteData() {
    try {
        const res = await fetch(`./data/site-data.json?t=${Date.now()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status} al cargar ./data/site-data.json`);
        siteData = await res.json();
        renderAll(siteData);
    } catch (err) {
        console.error("Error cargando configuración:", err);
        setText("terminal-lead", `> [Error cargando datos]: ${err.message}`);
    }
}

function renderAll(data) {
    const steps = [
        () => renderProfile(data.profile, data.kpis),
        () => renderTerminal(data.terminal),
        () => renderProjects(data.projects, data.meta),
        () => renderAcademic(data.academic),
        () => renderResources(data.resources),
        () => renderExperience(data.experience, data.certifications, data.conferences),
        () => renderTimeline(data.posts),
        () => renderAbout(data.about, data.profile)
    ];

    steps.forEach((fn) => {
        try {
            fn();
        } catch (err) {
            console.error("Error renderizando sección:", err);
        }
    });
}

function renderProfile(profile, kpis) {
    if (profile) {
        setText("hero-role", profile.role);
        setText("hero-prefix", profile.headlinePrefix);
        setText("hero-suffix", profile.headlineSuffix);
        setText("hero-tagline", profile.tagline);

        const photo = document.getElementById("hero-photo");
        if (photo && profile.photo) photo.src = safeUrl(profile.photo);

        const waUrl = `https://wa.me/${(profile.whatsapp || "").replace(/\D/g, "")}`;
        const qrImg = document.getElementById("qr-image");
        if (qrImg) {
            qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(waUrl)}`;
        }
        const qrWaLink = document.getElementById("qr-wa-link");
        if (qrWaLink) qrWaLink.href = waUrl;

        const emailLink = document.getElementById("qr-email-link");
        if (emailLink) {
            emailLink.href = `mailto:${profile.email || ""}`;
            emailLink.textContent = profile.email || "";
        }
    }

    const kpiContainer = document.getElementById("hero-kpis");
    if (kpiContainer) {
        kpiContainer.innerHTML = "";
        (kpis || []).forEach((kpi) => {
            const colorClass = kpi.color === "cyan" ? "text-cyan-electric" : "text-primary";
            const card = el("div", "bg-black/60 border border-[#1f3a28] rounded-lg p-4 text-center hover:border-primary/60 transition-colors");
            card.appendChild(el("div", `text-2xl md:text-3xl font-bold font-mono ${colorClass}`, kpi.value));
            card.appendChild(el("div", "text-xs text-gray-400 mt-1", kpi.label));
            kpiContainer.appendChild(card);
        });
    }
}

function renderTerminal(terminal) {
    if (!terminal) return;
    setText("terminal-title", terminal.title);
    setText("terminal-command", terminal.command);
    setText("terminal-lead", terminal.lead);

    const pBox = document.getElementById("terminal-paragraphs");
    if (pBox) {
        pBox.innerHTML = "";
        (terminal.paragraphs || []).forEach((text) => {
            pBox.appendChild(el("p", "", text));
        });
    }

    const badges = document.getElementById("frameworks-badges");
    if (badges) {
        badges.innerHTML = "";
        (terminal.frameworks || []).forEach((fw) => {
            badges.appendChild(
                el("span", "text-xs px-2.5 py-1 rounded bg-primary/10 border border-primary/30 text-primary", fw)
            );
        });
    }
}

async function renderProjects(curatedProjects, meta) {
    const grid = document.getElementById("projects-grid");
    const badge = document.getElementById("projects-source-badge");
    if (!grid) return;
    grid.innerHTML = "";

    let list = Array.isArray(curatedProjects) ? [...curatedProjects] : [];

    if ((list.length === 0 || meta?.autoSyncGitHubRepos) && meta?.githubUsername) {
        try {
            const ghRes = await fetch(
                `https://api.github.com/users/${encodeURIComponent(meta.githubUsername)}/repos?sort=updated&per_page=6`
            );
            if (ghRes.ok) {
                const repos = await ghRes.json();
                const existingUrls = new Set(list.map((p) => p.url));
                repos
                    .filter((r) => !r.fork && r.name.toLowerCase() !== "juliocalderon")
                    .forEach((r) => {
                        if (!existingUrls.has(r.html_url)) {
                            list.push({
                                title: r.name,
                                description: r.description || "Repositorio técnico en GitHub.",
                                tags: [r.language || "Code", `★ ${r.stargazers_count}`],
                                url: r.html_url
                            });
                        }
                    });
                if (badge) badge.textContent = `Sync: @${meta.githubUsername}`;
            }
        } catch {
            if (badge) badge.textContent = "Proyectos destacados";
        }
    } else if (badge) {
        badge.textContent = "Selección curada";
    }

    if (list.length === 0) {
        const empty = el(
            "div",
            "col-span-full bg-[#0a110c] border border-dashed border-gray-800 rounded-lg p-8 text-center text-gray-400 font-mono text-sm",
            "Los repositorios de GitHub aparecerán aquí automáticamente o puedes agregarlos desde /admin."
        );
        grid.appendChild(empty);
        return;
    }

    list.slice(0, 6).forEach((proj) => {
        const card = el("article", "bg-[#0a110c] border border-gray-800 rounded-lg p-6 hover:border-cyan-electric transition-all duration-300 flex flex-col gap-4 group");
        const header = el("div", "flex items-start justify-between gap-2");
        header.appendChild(el("h3", "text-lg font-bold text-white group-hover:text-cyan-electric transition-colors", proj.title));
        header.appendChild(el("span", "material-symbols-outlined text-cyan-electric text-xl", "folder_code"));
        card.appendChild(header);

        card.appendChild(el("p", "text-sm text-gray-400 leading-relaxed flex-1", proj.description));

        const tagsRow = el("div", "flex flex-wrap gap-2");
        (proj.tags || []).forEach((tag) => {
            tagsRow.appendChild(el("span", "text-xs font-mono px-2 py-0.5 rounded bg-cyan-electric/10 text-cyan-electric border border-cyan-electric/20", tag));
        });
        card.appendChild(tagsRow);

        const link = el("a", "inline-flex items-center gap-1.5 text-xs font-bold font-mono text-primary uppercase tracking-wider hover:text-white mt-2");
        link.href = safeUrl(proj.url);
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "VER REPOSITORIO";
        link.appendChild(el("span", "material-symbols-outlined text-sm", "open_in_new"));
        card.appendChild(link);

        grid.appendChild(card);
    });
}

function renderAcademic(items) {
    const filtersBox = document.getElementById("academic-filters");
    const grid = document.getElementById("academic-grid");
    if (!filtersBox || !grid) return;

    const list = items || [];
    const categories = ["Todos", ...new Set(list.map((i) => i.category).filter(Boolean))];

    filtersBox.innerHTML = "";
    categories.forEach((cat) => {
        const active = cat === currentAcademicFilter;
        const btn = el(
            "button",
            `px-3 py-1 rounded border transition-colors cursor-pointer ${
                active ? "border-primary bg-primary text-black font-bold" : "border-gray-800 text-gray-400 hover:border-primary/60"
            }`,
            cat
        );
        btn.type = "button";
        btn.addEventListener("click", () => {
            currentAcademicFilter = cat;
            renderAcademic(list);
        });
        filtersBox.appendChild(btn);
    });

    grid.innerHTML = "";
    const filtered = currentAcademicFilter === "Todos" ? list : list.filter((i) => i.category === currentAcademicFilter);

    filtered.forEach((item) => {
        const card = el("article", "bg-[#0a110c] border border-gray-800 rounded-lg p-6 hover:border-primary transition-all flex flex-col gap-3");
        const metaRow = el("div", "flex items-center justify-between text-xs font-mono");
        metaRow.appendChild(el("span", "text-primary", item.type || "Documento"));
        metaRow.appendChild(el("span", "text-gray-500", item.year || ""));
        card.appendChild(metaRow);

        card.appendChild(el("h3", "text-lg font-bold text-white", item.title));
        card.appendChild(el("p", "text-sm text-gray-400 leading-relaxed flex-1", item.summary));

        if (item.url && item.url !== "#") {
            const link = el("a", "inline-flex items-center gap-1.5 text-xs font-bold font-mono text-cyan-electric uppercase hover:underline mt-2");
            link.href = safeUrl(item.url);
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = "ABRIR MATERIAL";
            link.appendChild(el("span", "material-symbols-outlined text-sm", "download"));
            card.appendChild(link);
        } else {
            card.appendChild(el("span", "text-xs font-mono text-gray-600 mt-2", "Disponible bajo solicitud / Próximamente"));
        }

        grid.appendChild(card);
    });
}

function renderResources(resources) {
    const grid = document.getElementById("resources-grid");
    if (!grid) return;
    grid.innerHTML = "";

    const accentMap = {
        primary: { border: "hover:border-primary", bg: "bg-primary/10 text-primary group-hover:bg-primary group-hover:text-black", text: "text-primary" },
        cyan: { border: "hover:border-cyan-electric", bg: "bg-cyan-electric/10 text-cyan-electric group-hover:bg-cyan-electric group-hover:text-black", text: "text-cyan-electric" },
        blue: { border: "hover:border-blue-500", bg: "bg-blue-500/10 text-blue-500 group-hover:bg-blue-500 group-hover:text-white", text: "text-blue-400" },
        red: { border: "hover:border-red-500", bg: "bg-red-500/10 text-red-500 group-hover:bg-red-500 group-hover:text-white", text: "text-red-400" },
        yellow: { border: "hover:border-yellow-400", bg: "bg-yellow-400/10 text-yellow-400 group-hover:bg-yellow-400 group-hover:text-black", text: "text-yellow-400" },
        purple: { border: "hover:border-purple-500", bg: "bg-purple-500/10 text-purple-500 group-hover:bg-purple-500 group-hover:text-white", text: "text-purple-400" }
    };

    (resources || []).forEach((res) => {
        const theme = accentMap[res.accent] || accentMap.primary;
        const card = el("article", `group bg-[#0a110c] border border-gray-800 p-6 rounded-lg ${theme.border} transition-all duration-300 flex flex-col gap-4`);
        const top = el("div", "flex items-center gap-4");
        const iconBox = el("div", `w-12 h-12 rounded flex items-center justify-center transition-colors duration-300 ${theme.bg}`);
        iconBox.appendChild(el("span", "material-symbols-outlined text-2xl", res.icon || "folder"));
        top.appendChild(iconBox);
        top.appendChild(el("h3", "text-lg font-bold text-white", res.title));
        card.appendChild(top);

        card.appendChild(el("p", "text-gray-400 text-sm leading-relaxed flex-1", res.description));

        const btn = el("button", `inline-flex items-center text-sm font-bold uppercase tracking-wider hover:text-white mt-auto cursor-pointer ${theme.text}`);
        btn.type = "button";
        btn.appendChild(el("span", "mr-2", `EXPLORAR (${(res.items || []).length})`));
        btn.appendChild(el("span", "material-symbols-outlined text-sm transition-transform group-hover:translate-x-1", "arrow_forward_ios"));
        btn.addEventListener("click", () => openResourceModal(res));
        card.appendChild(btn);

        grid.appendChild(card);
    });
}

function renderExperience(expList, certsList, confList) {
    const expBox = document.getElementById("experience-list");
    if (expBox) {
        expBox.innerHTML = "";
        (expList || []).forEach((job) => {
            const card = el("article", "bg-[#0a110c] border border-gray-800 rounded-xl p-6 hover:border-primary/40 transition-colors");
            const top = el("div", "flex flex-wrap justify-between items-baseline gap-2 mb-1");
            top.appendChild(el("h3", "text-lg font-bold text-white", job.company));
            top.appendChild(el("span", "text-xs font-mono text-primary", job.period));
            card.appendChild(top);

            card.appendChild(el("p", "text-sm font-medium text-cyan-electric mb-3", job.role));

            const ul = el("ul", "space-y-1.5 text-sm text-gray-400 list-disc pl-5");
            (job.highlights || []).forEach((h) => ul.appendChild(el("li", "", h)));
            card.appendChild(ul);
            expBox.appendChild(card);
        });
    }

    const certsBox = document.getElementById("certs-list");
    if (certsBox) {
        certsBox.innerHTML = "";
        (certsList || []).forEach((c) => {
            const li = el("li", "border-b border-gray-800/80 pb-2.5 last:border-none last:pb-0");
            const row = el("div", "flex justify-between gap-2");
            row.appendChild(el("span", "text-white font-medium", c.name));
            row.appendChild(el("span", "text-primary font-mono text-xs flex-shrink-0", c.year));
            li.appendChild(row);
            li.appendChild(el("span", "text-xs text-gray-400 block mt-0.5", c.org));
            certsBox.appendChild(li);
        });
    }

    const confBox = document.getElementById("conferences-list");
    if (confBox) {
        confBox.innerHTML = "";
        (confList || []).forEach((conf) => {
            const li = el("li", "flex items-start gap-2");
            li.appendChild(el("span", "text-cyan-electric font-mono", ">"));
            li.appendChild(el("span", "", conf));
            confBox.appendChild(li);
        });
    }
}

function renderTimeline(posts) {
    const list = document.getElementById("timeline-list");
    if (!list) return;
    list.innerHTML = "";

    const dotMap = {
        primary: { dot: "bg-primary", text: "text-primary" },
        cyan: { dot: "bg-cyan-electric", text: "text-cyan-electric" },
        purple: { dot: "bg-purple-500", text: "text-purple-400" }
    };

    (posts || []).forEach((post) => {
        const c = dotMap[post.color] || dotMap.primary;
        const art = el("article", "relative pl-8 md:pl-12 group");
        art.appendChild(el("span", `absolute -left-[5px] top-2 h-2.5 w-2.5 rounded-full ring-4 ring-black ${c.dot}`));
        art.appendChild(el("span", `text-xs font-mono mb-1 block ${c.text}`, post.date));

        const h3 = el("h3", "text-lg font-bold text-white mb-2");
        const btn = el("button", "text-left hover:text-cyan-electric hover:underline decoration-cyan-electric underline-offset-4 transition-all cursor-pointer", post.title);
        btn.type = "button";
        btn.addEventListener("click", () => openPostModal(post));
        h3.appendChild(btn);
        art.appendChild(h3);

        art.appendChild(el("p", "text-gray-400 text-sm max-w-2xl leading-relaxed", post.summary));
        list.appendChild(art);
    });
}

function renderAbout(about, profile) {
    const bioBox = document.getElementById("about-bio");
    if (bioBox) {
        bioBox.innerHTML = "";
        (about?.paragraphs || []).forEach((p) => bioBox.appendChild(el("p", "", p)));
    }

    const socialBox = document.getElementById("social-links");
    if (socialBox) {
        socialBox.innerHTML = "";
        const socials = profile?.socials || {};

        const socialConfig = [
            { key: "linkedin", label: "LinkedIn", icon: "work", text: "LinkedIn" },
            { key: "github", label: "GitHub", icon: "code", text: "GitHub" },
            { key: "x", label: "X (Twitter)", icon: "tag", text: "X / Twitter" }
        ];

        socialConfig.forEach((s) => {
            if (!socials[s.key]) return;
            const a = el("a", "inline-flex items-center gap-2 px-4 py-2 rounded bg-black border border-gray-700 text-sm font-mono text-white hover:border-primary hover:text-primary transition-all");
            a.href = safeUrl(socials[s.key]);
            a.target = "_blank";
            a.rel = "noopener noreferrer";
            a.setAttribute("aria-label", s.label);
            a.appendChild(el("span", "material-symbols-outlined text-lg", s.icon));
            a.appendChild(el("span", "", s.text));
            socialBox.appendChild(a);
        });

        if (profile?.email) {
            const mail = el("a", "inline-flex items-center gap-2 px-4 py-2 rounded bg-black border border-gray-700 text-sm font-mono text-cyan-electric hover:border-cyan-electric transition-all");
            mail.href = `mailto:${profile.email}`;
            mail.appendChild(el("span", "material-symbols-outlined text-lg", "mail"));
            mail.appendChild(el("span", "", profile.email));
            socialBox.appendChild(mail);
        }
    }
}

// --- Modales ---
function openQrModal() {
    document.getElementById("popup-qr")?.classList.remove("hidden");
}

function openResourceModal(res) {
    setText("res-modal-icon", res.icon || "folder");
    setText("res-modal-title", res.title);
    setText("res-modal-desc", res.description);

    const box = document.getElementById("res-modal-items");
    if (box) {
        box.innerHTML = "";
        const items = res.items || [];
        if (items.length === 0) {
            box.appendChild(el("p", "text-sm font-mono text-gray-500", "Sin recursos registrados aún en esta categoría."));
        } else {
            items.forEach((item) => {
                const row = el("a", "block p-4 rounded-lg bg-black border border-gray-800 hover:border-primary transition-colors");
                row.href = safeUrl(item.url);
                row.target = "_blank";
                row.rel = "noopener noreferrer";
                row.appendChild(el("div", "font-bold text-primary text-sm", item.name));
                row.appendChild(el("div", "text-xs text-gray-400 mt-1", item.detail || ""));
                box.appendChild(row);
            });
        }
    }
    document.getElementById("resource-modal")?.classList.remove("hidden");
}

function openPostModal(post) {
    setText("post-modal-date", post.date);
    setText("post-modal-title", post.title);
    setText("post-modal-content", post.content || post.summary);

    const footer = document.getElementById("post-modal-footer");
    const ext = document.getElementById("post-modal-ext");
    if (footer && ext) {
        if (post.externalUrl && post.externalUrl.trim() !== "") {
            ext.href = safeUrl(post.externalUrl);
            footer.classList.remove("hidden");
        } else {
            footer.classList.add("hidden");
        }
    }
    document.getElementById("post-modal")?.classList.remove("hidden");
}

function closeModals() {
    ["popup-qr", "resource-modal", "post-modal"].forEach((id) => {
        document.getElementById(id)?.classList.add("hidden");
    });
}