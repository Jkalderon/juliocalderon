const state = {
    owner: "Jkalderon",
    repo: "juliocalderon",
    branch: "main",
    token: "",
    dataPath: "data/site-data.json",
    fileSha: null,
    data: null,
    activeTab: "profile"
};

document.addEventListener("DOMContentLoaded", () => {
    const saved = sessionStorage.getItem("jc_admin_session");
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            state.owner = parsed.owner;
            state.repo = parsed.repo;
            state.token = parsed.token;
            connectAndLoad();
        } catch {
            sessionStorage.removeItem("jc_admin_session");
        }
    }

    const loginForm = document.getElementById("login-form");
    if (loginForm) {
        loginForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            state.owner = document.getElementById("cfg-owner").value.trim();
            state.repo = document.getElementById("cfg-repo").value.trim();
            state.token = document.getElementById("cfg-token").value.trim();
            await connectAndLoad(true);
        });
    }

    document.getElementById("btn-logout")?.addEventListener("click", () => {
        sessionStorage.removeItem("jc_admin_session");
        location.reload();
    });

    document.querySelectorAll(".tab-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            state.activeTab = btn.dataset.tab;
            updateTabButtons();
            renderActiveTab();
        });
    });

    document.getElementById("btn-publish")?.addEventListener("click", publishChanges);
    document.getElementById("btn-download-json")?.addEventListener("click", downloadBackup);
});

async function ghFetch(path, options = {}) {
    const cleanPath = path ? `/${path.replace(/^\/+/, "")}` : "";
    const url = `https://api.github.com/repos/${encodeURIComponent(state.owner)}/${encodeURIComponent(state.repo)}${cleanPath}`;

    const headers = {
        "Authorization": `Bearer ${state.token}`,
        "Accept": "application/vnd.github+json",
        ...(options.headers || {})
    };

    if (options.body) {
        headers["Content-Type"] = "application/json";
    }

    return await fetch(url, {
        ...options,
        headers
    });
}

function encodeUtf8Base64(str) {
    const bytes = new TextEncoder().encode(str);
    const bin = Array.from(bytes, (b) => String.fromCharCode(b)).join("");
    return btoa(bin);
}

function decodeUtf8Base64(b64) {
    const bin = atob(b64.replace(/\n/g, ""));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
}

async function connectAndLoad(fromForm = false) {
    const errBox = document.getElementById("login-error");
    if (errBox) errBox.classList.add("hidden");

    try {
        const repoRes = await ghFetch("");
        if (!repoRes.ok) {
            const errData = await repoRes.json().catch(() => ({}));
            throw new Error(errData.message || `Error HTTP ${repoRes.status} al conectar con el repositorio.`);
        }

        const repoInfo = await repoRes.json();
        state.branch = repoInfo.default_branch || "main";

        const fileRes = await ghFetch(`contents/${state.dataPath}?ref=${encodeURIComponent(state.branch)}`);
        if (fileRes.ok) {
            const fileObj = await fileRes.json();
            state.fileSha = fileObj.sha;
            state.data = JSON.parse(decodeUtf8Base64(fileObj.content));
        } else {
            const localRes = await fetch(`../${state.dataPath}?t=${Date.now()}`);
            if (!localRes.ok) throw new Error("No se encontró data/site-data.json en el repositorio.");
            state.data = await localRes.json();
            state.fileSha = null;
        }

        // Asegurar estructura mínima
        state.data.meta = state.data.meta || {};
        state.data.profile = state.data.profile || {};
        state.data.profile.socials = state.data.profile.socials || {};
        state.data.terminal = state.data.terminal || { frameworks: [], paragraphs: [] };
        state.data.about = state.data.about || { paragraphs: [] };
        state.data.projects = state.data.projects || [];
        state.data.academic = state.data.academic || [];
        state.data.resources = state.data.resources || [];
        state.data.posts = state.data.posts || [];
        state.data.certifications = state.data.certifications || [];

        sessionStorage.setItem("jc_admin_session", JSON.stringify({
            owner: state.owner,
            repo: state.repo,
            token: state.token
        }));

        document.getElementById("login-screen").classList.add("hidden");
        document.getElementById("dashboard-screen").classList.remove("hidden");
        document.getElementById("btn-logout").classList.remove("hidden");
        document.getElementById("status-indicator").textContent = `● Conectado a ${state.owner}/${state.repo} (${state.branch})`;
        renderActiveTab();
    } catch (err) {
        if (fromForm && errBox) {
            let msg = err.message || "Error desconocido";
            if (msg.includes("NetworkError") || msg.includes("Failed to fetch")) {
                msg += " — Verifica que no haya un bloqueador interceptando api.github.com y presiona Ctrl+Shift+R.";
            }
            errBox.textContent = msg;
            errBox.classList.remove("hidden");
        } else {
            sessionStorage.removeItem("jc_admin_session");
        }
    }
}

function updateTabButtons() {
    document.querySelectorAll(".tab-btn").forEach((b) => {
        const active = b.dataset.tab === state.activeTab;
        b.className = active
            ? "tab-btn px-4 py-2 rounded bg-primary text-black font-bold cursor-pointer"
            : "tab-btn px-4 py-2 rounded bg-[#0a110c] border border-gray-800 text-gray-300 cursor-pointer";
    });
}

function setStatus(msg, isError = false) {
    const el = document.getElementById("status-msg");
    if (!el) return;
    el.textContent = msg;
    el.className = isError ? "text-red-400 mt-1" : "text-cyan-electric mt-1";
}

function renderActiveTab() {
    const box = document.getElementById("tab-content");
    if (!box) return;
    box.innerHTML = "";

    if (state.activeTab === "profile") renderProfileTab(box);
    else if (state.activeTab === "projects") renderProjectsTab(box);
    else if (state.activeTab === "academic") renderAcademicTab(box);
    else if (state.activeTab === "resources") renderResourcesTab(box);
    else if (state.activeTab === "posts") renderPostsTab(box);
    else if (state.activeTab === "cv") renderCvTab(box);
}

function inputField(label, value, onChange, type = "text") {
    const wrap = document.createElement("div");
    const lbl = document.createElement("label");
    lbl.className = "block text-xs font-mono text-gray-400 mb-1";
    lbl.textContent = label;
    wrap.appendChild(lbl);

    const inp = type === "textarea" ? document.createElement("textarea") : document.createElement("input");
    if (type !== "textarea") inp.type = type;
    else inp.rows = 3;
    inp.value = value || "";
    inp.className = "w-full bg-black border border-gray-700 rounded p-2 text-sm text-white focus:border-primary focus:ring-primary";
    inp.addEventListener("input", (e) => {
        onChange(e.target.value);
        setStatus("Cambios pendientes por publicar...");
    });
    wrap.appendChild(inp);
    return wrap;
}

/* --- TAB 1: PERFIL & TERMINAL (Sin carga de CV) --- */
function renderProfileTab(box) {
    const p = state.data.profile;
    const t = state.data.terminal;
    const a = state.data.about;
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
    grid.appendChild(inputField("Párrafos de 'Más sobre mí' (separa párrafos con doble Enter)", (a.paragraphs || []).join("\n\n"), (v) => {
        a.paragraphs = v.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
    }, "textarea"));

    box.appendChild(grid);
}

/* --- TAB 2: PROYECTOS GITHUB --- */
function renderProjectsTab(box) {
    const topBar = document.createElement("div");
    topBar.className = "flex flex-wrap items-center justify-between gap-4 mb-6";

    const autoCheck = document.createElement("label");
    autoCheck.className = "flex items-center gap-2 text-sm text-gray-300 font-mono";
    autoCheck.innerHTML = `<input type="checkbox" ${state.data.meta.autoSyncGitHubRepos ? "checked" : ""} class="rounded bg-black border-gray-700 text-primary"> Sincronizar repos públicos automáticamente si faltan`;
    autoCheck.querySelector("input").addEventListener("change", (e) => {
        state.data.meta.autoSyncGitHubRepos = e.target.checked;
        setStatus("Cambios pendientes por publicar...");
    });
    topBar.appendChild(autoCheck);

    const actions = document.createElement("div");
    actions.className = "flex gap-2";

    const btnImport = document.createElement("button");
    btnImport.type = "button";
    btnImport.className = "px-3 py-1.5 bg-cyan-electric text-black font-bold text-xs font-mono rounded cursor-pointer";
    btnImport.textContent = "Importar Repos de GitHub";
    btnImport.addEventListener("click", importReposFromGitHub);
    actions.appendChild(btnImport);

    const btnAdd = document.createElement("button");
    btnAdd.type = "button";
    btnAdd.className = "px-3 py-1.5 bg-primary text-black font-bold text-xs font-mono rounded cursor-pointer";
    btnAdd.textContent = "+ Nuevo Proyecto";
    btnAdd.addEventListener("click", () => {
        state.data.projects.unshift({
            id: `proj-${Date.now()}`,
            title: "Nuevo Proyecto",
            description: "Descripción ejecutiva del proyecto...",
            tags: ["Ciberseguridad"],
            url: `https://github.com/${state.owner}`
        });
        renderActiveTab();
    });
    actions.appendChild(btnAdd);
    topBar.appendChild(actions);
    box.appendChild(topBar);

    const list = document.createElement("div");
    list.className = "space-y-4";
    state.data.projects.forEach((proj, idx) => {
        const card = document.createElement("div");
        card.className = "p-4 border border-gray-800 rounded-lg bg-black/60 grid grid-cols-1 md:grid-cols-2 gap-3 relative";
        card.appendChild(inputField("Título", proj.title, (v) => proj.title = v));
        card.appendChild(inputField("URL Repositorio / Demo", proj.url, (v) => proj.url = v));
        card.appendChild(inputField("Descripción", proj.description, (v) => proj.description = v, "textarea"));
        card.appendChild(inputField("Etiquetas (separadas por coma)", (proj.tags || []).join(", "), (v) => {
            proj.tags = v.split(",").map((s) => s.trim()).filter(Boolean);
        }));

        const del = document.createElement("button");
        del.type = "button";
        del.className = "text-xs font-mono text-red-400 hover:underline md:col-span-2 text-right cursor-pointer";
        del.textContent = "Eliminar proyecto";
        del.addEventListener("click", () => {
            state.data.projects.splice(idx, 1);
            renderActiveTab();
        });
        card.appendChild(del);
        list.appendChild(card);
    });
    box.appendChild(list);
}

async function importReposFromGitHub() {
    setStatus("Consultando repositorios en GitHub...");
    try {
        const res = await fetch(`https://api.github.com/users/${encodeURIComponent(state.owner)}/repos?sort=updated&per_page=20`);
        if (!res.ok) throw new Error("No se pudieron leer los repositorios");
        const repos = await res.json();
        const existing = new Set(state.data.projects.map((p) => p.url));
        let added = 0;
        repos.forEach((r) => {
            if (!r.fork && !existing.has(r.html_url)) {
                state.data.projects.push({
                    id: `gh-${r.id}`,
                    title: r.name,
                    description: r.description || "Proyecto desarrollado en GitHub.",
                    tags: [r.language || "Tech", `★ ${r.stargazers_count}`],
                    url: r.html_url
                });
                added++;
            }
        });
        setStatus(`Se importaron ${added} repositorios nuevos. Recuerda publicar para guardar.`);
        renderActiveTab();
    } catch (e) {
        setStatus(e.message, true);
    }
}

/* --- TAB 3: MATERIAL ACADÉMICO & PDFs --- */
function renderAcademicTab(box) {
    const bar = document.createElement("div");
    bar.className = "flex justify-between items-center mb-6";
    bar.innerHTML = `<span class="text-sm text-gray-400 font-mono">Sube PDFs públicos de material académico o enlaza publicaciones externas.</span>`;

    const btnAdd = document.createElement("button");
    btnAdd.type = "button";
    btnAdd.className = "px-3 py-1.5 bg-primary text-black font-bold text-xs font-mono rounded cursor-pointer";
    btnAdd.textContent = "+ Agregar Material";
    btnAdd.addEventListener("click", () => {
        state.data.academic.unshift({
            id: `acad-${Date.now()}`,
            title: "Nuevo Material Académico",
            type: "PDF / Guía",
            category: "Ciberseguridad",
            year: "2026",
            summary: "Resumen del documento o ponencia.",
            url: "#"
        });
        renderActiveTab();
    });
    bar.appendChild(btnAdd);
    box.appendChild(bar);

    const list = document.createElement("div");
    list.className = "space-y-4";
    state.data.academic.forEach((item, idx) => {
        const card = document.createElement("div");
        card.className = "p-4 border border-gray-800 rounded-lg bg-black/60 grid grid-cols-1 md:grid-cols-2 gap-3";
        card.appendChild(inputField("Título", item.title, (v) => item.title = v));
        card.appendChild(inputField("Categoría (ej. Ciberseguridad, Inteligencia Artificial, Antifraude)", item.category, (v) => item.category = v));
        card.appendChild(inputField("Tipo (ej. PDF / Paper / Ponencia)", item.type, (v) => item.type = v));
        card.appendChild(inputField("Año", item.year, (v) => item.year = v));
        card.appendChild(inputField("Resumen", item.summary, (v) => item.summary = v, "textarea"));
        card.appendChild(inputField("URL o ruta PDF (ej. ./Data/docs/guia.pdf)", item.url, (v) => item.url = v));

        const pdfWrap = document.createElement("div");
        pdfWrap.className = "md:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-800";
        const fileInp = document.createElement("input");
        fileInp.type = "file";
        fileInp.accept = "application/pdf";
        fileInp.className = "text-xs text-gray-400";
        fileInp.addEventListener("change", async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const path = await uploadBinaryFile(file, "Data/docs");
            if (path) {
                item.url = `./${path}`;
                renderActiveTab();
            }
        });
        pdfWrap.appendChild(fileInp);

        const del = document.createElement("button");
        del.type = "button";
        del.className = "text-xs font-mono text-red-400 hover:underline cursor-pointer";
        del.textContent = "Eliminar material";
        del.addEventListener("click", () => {
            state.data.academic.splice(idx, 1);
            renderActiveTab();
        });
        pdfWrap.appendChild(del);

        card.appendChild(pdfWrap);
        list.appendChild(card);
    });
    box.appendChild(list);
}

/* --- TAB 4: ÁREAS DE RECURSOS --- */
function renderResourcesTab(box) {
    const list = document.createElement("div");
    list.className = "space-y-6";
    state.data.resources.forEach((res) => {
        const card = document.createElement("div");
        card.className = "p-4 border border-gray-800 rounded-lg bg-black/60 space-y-3";
        card.appendChild(inputField(`Área: ${res.title}`, res.description, (v) => res.description = v, "textarea"));

        const itemsBox = document.createElement("div");
        itemsBox.className = "pl-4 border-l border-primary/40 space-y-2";
        (res.items || []).forEach((it, iIdx) => {
            const row = document.createElement("div");
            row.className = "grid grid-cols-1 md:grid-cols-3 gap-2 items-end";
            row.appendChild(inputField("Recurso", it.name, (v) => it.name = v));
            row.appendChild(inputField("Detalle", it.detail, (v) => it.detail = v));
            row.appendChild(inputField("URL", it.url, (v) => it.url = v));
            const rm = document.createElement("button");
            rm.type = "button";
            rm.className = "text-xs font-mono text-red-400 hover:underline md:col-span-3 text-right cursor-pointer";
            rm.textContent = "Quitar recurso";
            rm.addEventListener("click", () => {
                res.items.splice(iIdx, 1);
                renderActiveTab();
            });
            row.appendChild(rm);
            itemsBox.appendChild(row);
        });

        const addIt = document.createElement("button");
        addIt.type = "button";
        addIt.className = "text-xs font-mono text-primary hover:underline cursor-pointer";
        addIt.textContent = "+ Añadir enlace a esta área";
        addIt.addEventListener("click", () => {
            res.items = res.items || [];
            res.items.push({ name: "Nuevo Recurso", detail: "Descripción breve", url: "https://" });
            renderActiveTab();
        });
        card.appendChild(itemsBox);
        card.appendChild(addIt);
        list.appendChild(card);
    });
    box.appendChild(list);
}

/* --- TAB 5: BITÁCORA / POSTS --- */
function renderPostsTab(box) {
    const btnAdd = document.createElement("button");
    btnAdd.type = "button";
    btnAdd.className = "mb-4 px-3 py-1.5 bg-primary text-black font-bold text-xs font-mono rounded cursor-pointer";
    btnAdd.textContent = "+ Nuevo Post";
    btnAdd.addEventListener("click", () => {
        state.data.posts.unshift({
            id: `post-${Date.now()}`,
            date: "DIC 2026",
            color: "primary",
            title: "Nuevo artículo",
            summary: "Resumen corto para la línea de tiempo.",
            content: "Contenido completo del artículo...",
            externalUrl: ""
        });
        renderActiveTab();
    });
    box.appendChild(btnAdd);

    const list = document.createElement("div");
    list.className = "space-y-4";
    state.data.posts.forEach((post, idx) => {
        const card = document.createElement("div");
        card.className = "p-4 border border-gray-800 rounded-lg bg-black/60 grid grid-cols-1 md:grid-cols-2 gap-3";
        card.appendChild(inputField("Título", post.title, (v) => post.title = v));
        card.appendChild(inputField("Fecha (ej. DIC 2026)", post.date, (v) => post.date = v));
        card.appendChild(inputField("Resumen", post.summary, (v) => post.summary = v, "textarea"));
        card.appendChild(inputField("Contenido completo (Modal)", post.content, (v) => post.content = v, "textarea"));
        card.appendChild(inputField("URL externa (opcional, ej. LinkedIn)", post.externalUrl, (v) => post.externalUrl = v));

        const del = document.createElement("button");
        del.type = "button";
        del.className = "text-xs font-mono text-red-400 hover:underline text-right self-end cursor-pointer";
        del.textContent = "Eliminar post";
        del.addEventListener("click", () => {
            state.data.posts.splice(idx, 1);
            renderActiveTab();
        });
        card.appendChild(del);
        list.appendChild(card);
    });
    box.appendChild(list);
}

/* --- TAB 6: EXPERIENCIA & CERTIFICACIONES --- */
function renderCvTab(box) {
    const info = document.createElement("div");
    info.className = "space-y-4";
    info.innerHTML = `<h3 class="text-sm font-mono text-primary">Certificaciones y Formación</h3>`;

    const addCert = document.createElement("button");
    addCert.type = "button";
    addCert.className = "px-3 py-1.5 bg-cyan-electric text-black font-bold text-xs font-mono rounded cursor-pointer";
    addCert.textContent = "+ Agregar Certificación";
    addCert.addEventListener("click", () => {
        state.data.certifications.unshift({ name: "Nueva Certificación", org: "Institución", year: "2026" });
        renderActiveTab();
    });
    info.appendChild(addCert);

    state.data.certifications.forEach((c, idx) => {
        const row = document.createElement("div");
        row.className = "grid grid-cols-1 md:grid-cols-3 gap-2 p-3 border border-gray-800 rounded bg-black/60";
        row.appendChild(inputField("Nombre", c.name, (v) => c.name = v));
        row.appendChild(inputField("Institución", c.org, (v) => c.org = v));
        row.appendChild(inputField("Año", c.year, (v) => c.year = v));
        const rm = document.createElement("button");
        rm.type = "button";
        rm.className = "text-xs font-mono text-red-400 hover:underline md:col-span-3 text-right cursor-pointer";
        rm.textContent = "Eliminar";
        rm.addEventListener("click", () => {
            state.data.certifications.splice(idx, 1);
            renderActiveTab();
        });
        row.appendChild(rm);
        info.appendChild(row);
    });
    box.appendChild(info);
}

/* --- SUBIDA DE ARCHIVOS BINARIOS (PDF) A GITHUB --- */
async function uploadBinaryFile(file, folder) {
    const cleanName = file.name.toLowerCase().replace(/[^a-z0-9._-]/g, "-");
    const targetPath = `${folder}/${cleanName}`;
    setStatus(`Subiendo ${cleanName} a GitHub...`);

    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = async () => {
            try {
                const base64Data = reader.result.split(",")[1];
                let existingSha;
                const check = await ghFetch(`contents/${targetPath}?ref=${encodeURIComponent(state.branch)}`);
                if (check.ok) {
                    const obj = await check.json();
                    existingSha = obj.sha;
                }

                const putRes = await ghFetch(`contents/${targetPath}`, {
                    method: "PUT",
                    body: JSON.stringify({
                        message: `docs: subir ${cleanName} desde consola admin`,
                        content: base64Data,
                        branch: state.branch,
                        sha: existingSha
                    })
                });
                if (!putRes.ok) {
                    const err = await putRes.json().catch(() => ({}));
                    throw new Error(err.message || "Error subiendo archivo a GitHub");
                }
                setStatus(`Archivo subido con éxito en ./${targetPath}`);
                resolve(targetPath);
            } catch (err) {
                setStatus(err.message, true);
                resolve(null);
            }
        };
        reader.readAsDataURL(file);
    });
}

/* --- PUBLICAR SITE-DATA.JSON EN GITHUB --- */
async function publishChanges() {
    const btn = document.getElementById("btn-publish");
    btn.disabled = true;
    setStatus("Publicando cambios en GitHub Pages...");

    try {
        state.data.meta.updatedAt = new Date().toISOString().slice(0, 10);
        const contentStr = JSON.stringify(state.data, null, 2);

        if (!state.fileSha) {
            const check = await ghFetch(`contents/${state.dataPath}?ref=${encodeURIComponent(state.branch)}`);
            if (check.ok) {
                const obj = await check.json();
                state.fileSha = obj.sha;
            }
        }

        const res = await ghFetch(`contents/${state.dataPath}`, {
            method: "PUT",
            body: JSON.stringify({
                message: "cms: actualización de contenido desde admin console",
                content: encodeUtf8Base64(contentStr),
                branch: state.branch,
                sha: state.fileSha || undefined
            })
        });

        const result = await res.json();
        if (!res.ok) throw new Error(result.message || "Error al hacer commit");

        state.fileSha = result.content.sha;
        setStatus(`✓ Publicado (commit ${result.commit.sha.slice(0, 7)}). GitHub Pages actualizará la web en ~45 segundos.`);
    } catch (err) {
        setStatus(`Error: ${err.message}`, true);
    } finally {
        btn.disabled = false;
    }
}

function downloadBackup() {
    const blob = new Blob([JSON.stringify(state.data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "site-data.json";
    a.click();
    URL.revokeObjectURL(a.href);
}