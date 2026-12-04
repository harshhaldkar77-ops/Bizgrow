
const API_URL = "https://bizgrow-4.onrender.com";

// BIZGROW APPLICATION
document.addEventListener("DOMContentLoaded", () => {

    // YEAR
    const year = document.getElementById("year");
    if (year) year.textContent = new Date().getFullYear();

    // COMMON MESSAGE FUNCTION
    function showMessage(form, message, success = false) {
        let notice = form.querySelector(".auth-message");

        if (!notice) {
            notice = document.createElement("div");
            notice.className = "auth-message small mt-3";
            notice.setAttribute("role", "status");
            form.appendChild(notice);
        }

        notice.className = success
            ? "auth-message small mt-3 text-success"
            : "auth-message small mt-3 text-danger";

        notice.textContent = message;
    }

    // SAFE JSON RESPONSE READER
    async function readApiResponse(response, requestName) {
        const responseText = await response.text();

        console.log(`${requestName} STATUS:`, response.status);
        console.log(`${requestName} RESPONSE:`, responseText);

        let data;

        try {
            data = JSON.parse(responseText);
        } catch (error) {
            throw new Error(
                `${requestName}: Server returned invalid JSON. HTTP ${response.status}. ` +
                responseText.slice(0, 250)
            );
        }

        if (!response.ok) {
            throw new Error(
                data.message || `${requestName} failed. HTTP ${response.status}`
            );
        }

        return data;
    }

    // =====================================
    // REGISTER API
    // =====================================

    const registerForm = document.querySelector(
        "#registerModal .demoAuthForm"
    );

    if (registerForm) {
        registerForm.addEventListener("submit", async (event) => {
            event.preventDefault();

            const inputs = registerForm.querySelectorAll("input");

            const name = inputs[0].value.trim();
            const email = inputs[1].value.trim();
            const password = inputs[2].value;

            const button = registerForm.querySelector("button");

            button.disabled = true;
            button.textContent = "Creating account...";

            try {
                const response = await fetch(
                    `${API_URL}/api/auth/register`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({ name, email, password })
                    }
                );

                const data = await readApiResponse(response, "Registration");

                showMessage(
                    registerForm,
                    data.message || "Registration successful! You can now log in.",
                    true
                );

                registerForm.reset();

            } catch (error) {
                showMessage(registerForm, error.message);

            } finally {
                button.disabled = false;
                button.textContent = "Create account";
            }
        });
    }

    // =====================================
    // LOGIN API
    // =====================================

    const loginForm = document.querySelector(
        "#loginModal .demoAuthForm"
    );

    if (loginForm) {
        loginForm.addEventListener("submit", async (event) => {
            event.preventDefault();

            const inputs = loginForm.querySelectorAll("input");

            const email = inputs[0].value.trim();
            const password = inputs[1].value;

            const button = loginForm.querySelector("button");

            button.disabled = true;
            button.textContent = "Logging in...";

            try {
                const response = await fetch(
                    `${API_URL}/api/auth/login`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({ email, password })
                    }
                );

                const data = await readApiResponse(response, "Login");

                localStorage.setItem("bizgrowToken", data.token);
                localStorage.setItem("bizgrowUser", JSON.stringify(data.user));

                showMessage(
                    loginForm,
                    "Login successful! Welcome to BizGrow.",
                    true
                );

                loginForm.reset();

                setTimeout(() => {
                    const modalElement = document.getElementById("loginModal");
                    const modal = bootstrap.Modal.getInstance(modalElement);

                    if (modal) modal.hide();

                    updateAuthUI();
                    loadHistory();
                }, 1000);

            } catch (error) {
                showMessage(loginForm, error.message);

            } finally {
                button.disabled = false;
                button.textContent = "Log in";
            }
        });
    }

    // =====================================
    // PROFILE API
    // =====================================

    async function fetchProfile() {
        const token = localStorage.getItem("bizgrowToken");
        if (!token) return null;

        try {
            const response = await fetch(
                `${API_URL}/api/auth/profile`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (!response.ok) {
                if (response.status === 401) logout(false);
                return null;
            }

            const data = await readApiResponse(response, "Profile");
            return data.user;

        } catch (error) {
            console.error("Profile Error:", error);
            return null;
        }
    }

    // =====================================
    // UPDATE NAVBAR
    // =====================================

    function updateAuthUI() {
        const userData = localStorage.getItem("bizgrowUser");

        const authButtons = document.querySelector(
            ".navbar .collapse .d-flex.gap-2"
        );

        if (!authButtons) return;

        if (userData) {
            const user = JSON.parse(userData);

            authButtons.innerHTML = `
                <span class="btn btn-light">
                    <i class="bi bi-person-circle me-1"></i>
                    ${escapeHTML(user.name)}
                </span>

                <button class="btn btn-outline-danger" id="logoutButton">
                    Logout
                </button>
            `;

            document.getElementById("logoutButton")
                .addEventListener("click", () => logout(true));

        } else {
            authButtons.innerHTML = `
                <button class="btn btn-login"
                    data-bs-toggle="modal"
                    data-bs-target="#loginModal">
                    Log in
                </button>

                <button class="btn btn-brand"
                    data-bs-toggle="modal"
                    data-bs-target="#registerModal">
                    Get started
                    <i class="bi bi-arrow-up-right ms-1"></i>
                </button>
            `;
        }
    }

    // =====================================
    // LOGOUT
    // =====================================

    function logout(showNotice = true) {
        localStorage.removeItem("bizgrowToken");
        localStorage.removeItem("bizgrowUser");

        updateAuthUI();

        allHistory = [];

        const historyList = document.getElementById("historyList");
        const historyMessage = document.getElementById("historyMessage");

        if (historyList) historyList.innerHTML = "";

        if (historyMessage) {
            historyMessage.textContent =
                "Please login first to view your AI history.";
        }

        if (showNotice) {
            alert("You have logged out successfully!");
        }
    }

    updateAuthUI();

    // VERIFY SAVED LOGIN
    if (localStorage.getItem("bizgrowToken")) {
        fetchProfile().then((user) => {
            if (user) {
                localStorage.setItem(
                    "bizgrowUser",
                    JSON.stringify({
                        id: user._id,
                        name: user.name,
                        email: user.email
                    })
                );

                updateAuthUI();
            }
        });
    }

    // =====================================
    // AI BUSINESS ADVISOR
    // =====================================

    const businessForm = document.getElementById("businessForm");
    const businessPreview = document.getElementById("businessPreview");

    if (businessForm && businessPreview) {
        businessForm.addEventListener("submit", async (event) => {
            event.preventDefault();

            const token = localStorage.getItem("bizgrowToken");

            if (!token) {
                businessPreview.classList.remove("d-none");
                businessPreview.textContent =
                    "Please login first to use the AI Business Advisor.";
                return;
            }

            const businessName =
                document.getElementById("businessName").value.trim();

            const businessType =
                document.getElementById("businessCategory").value;

            const location =
                document.getElementById("businessLocation").value.trim();

            const budget =
                document.getElementById("businessBudget").value;

            const description =
                document.getElementById("businessDescription").value.trim();

            const submitButton = businessForm.querySelector(
                'button[type="submit"]'
            );

            submitButton.disabled = true;
            submitButton.textContent = "AI is preparing your business plan...";

            businessPreview.classList.remove("d-none");
            businessPreview.textContent =
                "Please wait! BizGrow AI is analyzing your business details...";

            try {
                const response = await fetch(
                    `${API_URL}/api/ai/business-advisor`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            Authorization: `Bearer ${token}`
                        },
                        body: JSON.stringify({
                            businessName,
                            businessType,
                            budget,
                            targetAudience:
                                "Identify the most suitable target audience for this business.",
                            goal: `
Create a detailed and practical business growth plan.

Business name: ${businessName}
Business category: ${businessType}
Business location: ${location}
Estimated budget: ${budget}
Business description: ${description}

Include:
1. Business growth strategy
2. Target audience analysis
3. Marketing strategy
4. Budget planning
5. Customer attraction ideas
6. Practical step-by-step action plan

Give realistic, beginner-friendly suggestions.
Consider the business location and available budget.
                            `
                        })
                    }
                );

                const data = await readApiResponse(response, "Business Advisor");

                businessPreview.innerHTML = `
                    <div class="advisor-ai-result">
                        <h4 class="fw-bold mb-3">
                            <i class="bi bi-stars me-2"></i>
                            Your AI Business Growth Plan
                        </h4>

                        <div class="small text-secondary mb-3">
                            Business: ${escapeHTML(businessName)}
                        </div>

                        <div id="aiBusinessAdvice"
                            style="white-space: pre-wrap; line-height: 1.8;">
                        </div>
                    </div>
                `;

                document.getElementById("aiBusinessAdvice").textContent =
                    data.advice || "No advice was generated.";

                await loadHistory();

            } catch (error) {
                console.error("Business Advisor Error:", error);
                businessPreview.textContent = "AI Error: " + error.message;

            } finally {
                submitButton.disabled = false;
                submitButton.innerHTML =
                    'Preview my business plan <i class="bi bi-arrow-right ms-2"></i>';
            }
        });
    }

    // =====================================
    // AI MARKETING CONTENT GENERATOR
    // =====================================

    const generateButton = document.getElementById("generateContent");
    const contentResult = document.getElementById("contentResult");

    if (generateButton && contentResult) {
        generateButton.addEventListener("click", async () => {
            const token = localStorage.getItem("bizgrowToken");

            if (!token) {
                contentResult.textContent = "Please login to use BizGrow AI.";
                return;
            }

            const business =
                document.getElementById("promoBusiness").value.trim();

            const type =
                document.getElementById("promoType").value;

            if (!business) {
                contentResult.textContent =
                    "Please enter your business name first.";
                return;
            }

            generateButton.disabled = true;
            generateButton.textContent = "AI is generating...";
            contentResult.textContent =
                "Please wait! BizGrow AI is preparing your content...";

            try {
                const response = await fetch(
                    `${API_URL}/api/ai/business-advisor`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            Authorization: `Bearer ${token}`
                        },
                        body: JSON.stringify({
                            businessName: business,
                            businessType: "Not specified",
                            budget: "Not specified",
                            targetAudience: "Potential customers",
                            goal: `
Create ${type} for my business named ${business}.
Focus on useful, creative and practical marketing content.
                            `
                        })
                    }
                );

                const data = await readApiResponse(response, "Marketing Assistant");
                contentResult.textContent = data.advice || "No content generated.";

                await loadHistory();

            } catch (error) {
                console.error("Marketing AI Error:", error);
                contentResult.textContent = "AI Error: " + error.message;

            } finally {
                generateButton.disabled = false;
                generateButton.textContent = "Generate Content";
            }
        });
    }

    // COPY MARKETING CONTENT
    const copyButton = document.getElementById("copyContent");

    if (copyButton && contentResult) {
        copyButton.addEventListener("click", async () => {
            try {
                await navigator.clipboard.writeText(contentResult.textContent);

                copyButton.innerHTML =
                    '<i class="bi bi-check2 me-1"></i>Copied';

                setTimeout(() => {
                    copyButton.innerHTML =
                        '<i class="bi bi-copy me-1"></i>Copy';
                }, 1400);

            } catch {
                copyButton.textContent = "Select and copy";
            }
        });
    }

    // =====================================
    // AI POSTER GENERATOR
    // =====================================

    const aiPosterForm = document.getElementById("aiPosterForm");
    const posterStatus = document.getElementById("posterStatus");
    const aiPosterResult = document.getElementById("aiPosterResult");

    const posterFields = [
        ["posterName", "posterPreviewName"],
        ["posterOffer", "posterPreviewOffer"],
        ["posterDetail", "posterPreviewDetail"],
        ["posterContact", "posterPreviewContact"]
    ];

    function updatePoster() {
        posterFields.forEach(([inputId, previewId]) => {
            const input = document.getElementById(inputId);
            const preview = document.getElementById(previewId);

            if (input && preview) {
                preview.textContent = input.value.trim() || " ";
            }
        });
    }

    updatePoster();

    posterFields.forEach(([inputId]) => {
        const input = document.getElementById(inputId);
        if (input) input.addEventListener("input", updatePoster);
    });

    // POSTER FORM SUBMIT
    if (aiPosterForm) {
        aiPosterForm.addEventListener("submit", async (event) => {
            event.preventDefault();

            const token = localStorage.getItem("bizgrowToken");

            if (!token) {
                if (posterStatus) {
                    posterStatus.textContent =
                        "Please login first to use AI Poster Generator.";
                    posterStatus.className = "mt-3 text-danger";
                }
                return;
            }

            const getValue = (id) =>
                document.getElementById(id)?.value.trim() || "";

            const businessName = getValue("posterName");
            const businessType = getValue("posterCategory");
            const posterType = getValue("posterType");
            const product = getValue("posterProduct");
            const offer = getValue("posterOffer");
            const details = getValue("posterDetail");
            const contact = getValue("posterContact");
            const location = getValue("posterLocation");
            const audience = getValue("posterAudience");
            const style = getValue("posterStyle");

            const generateButton =
                document.getElementById("generateAIPoster");

            if (!generateButton || !posterStatus) {
                console.error("Poster form is missing required HTML elements.");
                return;
            }

            generateButton.disabled = true;
            generateButton.innerHTML =
                '<span class="spinner-border spinner-border-sm me-2"></span>AI is creating your poster...';

            posterStatus.textContent =
                "BizGrow AI is preparing your poster content. Please wait...";
            posterStatus.className = "mt-3 text-primary";

            try {
                const response = await fetch(
                    `${API_URL}/api/ai/poster-content`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            Authorization: `Bearer ${token}`
                        },
                        body: JSON.stringify({
                            businessName,
                            businessType,
                            posterType,
                            product,
                            offer,
                            details,
                            contact,
                            location,
                            audience,
                            style
                        })
                    }
                );

                const data = await readApiResponse(response, "AI POSTER");

                const posterData = data.poster;

                if (!posterData) {
                    throw new Error("AI did not return poster content.");
                }

                // UPDATE POSTER INPUTS
                const headlineInput = document.getElementById("posterOffer");
                const detailInput = document.getElementById("posterDetail");
                const contactInput = document.getElementById("posterContact");

                if (headlineInput) {
                    headlineInput.value = posterData.headline || offer;
                }

                if (detailInput) {
                    detailInput.value = posterData.description || details;
                }

                if (contactInput) {
                    contactInput.value = posterData.callToAction || contact;
                }

                updatePoster();

                // DISPLAY AI CONTENT SAFELY
                const setText = (id, value) => {
                    const element = document.getElementById(id);
                    if (element) element.textContent = value || "";
                };

                setText("aiPosterHeadline", posterData.headline);
                setText("aiPosterSubheadline", posterData.subheadline);
                setText("aiPosterDescription", posterData.description);
                setText("aiPosterCTA", posterData.callToAction);
                setText("aiPosterCaption", posterData.socialCaption);
                setText("aiPosterImagePrompt", posterData.imagePrompt);

                const hashtags = Array.isArray(posterData.hashtags)
                    ? posterData.hashtags.join(" ")
                    : "";

                setText("aiPosterHashtags", hashtags);

                if (aiPosterResult) {
                    aiPosterResult.classList.remove("d-none");
                }

                posterStatus.textContent =
                    "Your AI poster content has been generated successfully!";
                posterStatus.className = "mt-3 text-success";

                await loadHistory();

            } catch (error) {
                console.error("AI Poster Error:", error);

                posterStatus.textContent =
                    "AI Poster Error: " + error.message;

                posterStatus.className = "mt-3 text-danger";

            } finally {
                generateButton.disabled = false;
                generateButton.innerHTML =
                    '<i class="bi bi-stars"></i> Generate with AI';
            }
        });
    }

    // =====================================
    // COPY AI POSTER CONTENT
    // =====================================

    const copyAIPosterContent =
        document.getElementById("copyAIPosterContent");

    if (copyAIPosterContent) {
        copyAIPosterContent.addEventListener("click", async () => {
            const ids = [
                ["Headline", "aiPosterHeadline"],
                ["Supporting Headline", "aiPosterSubheadline"],
                ["Description", "aiPosterDescription"],
                ["Call to Action", "aiPosterCTA"],
                ["Social Caption", "aiPosterCaption"],
                ["Hashtags", "aiPosterHashtags"],
                ["Image Prompt", "aiPosterImagePrompt"]
            ];

            const content = ids.map(([label, id]) => {
                const element = document.getElementById(id);
                return `${label}:\n${element?.textContent || ""}`;
            }).join("\n\n");

            try {
                await navigator.clipboard.writeText(content);

                copyAIPosterContent.innerHTML =
                    '<i class="bi bi-check2"></i> Copied Successfully';

                setTimeout(() => {
                    copyAIPosterContent.innerHTML =
                        '<i class="bi bi-clipboard"></i> Copy AI Content';
                }, 1800);

            } catch (error) {
                console.error("Copy Error:", error);

                if (posterStatus) {
                    posterStatus.textContent =
                        "Unable to copy content. Please select and copy manually.";
                    posterStatus.className = "mt-3 text-danger";
                }
            }
        });
    }

    // =====================================
    // DOWNLOAD POSTER AS PNG
    // =====================================

    const poster = document.getElementById("promoPoster");
    const downloadButton = document.getElementById("updatePoster");

    function loadHtml2Canvas() {
        return new Promise((resolve, reject) => {
            if (typeof window.html2canvas === "function") {
                resolve(window.html2canvas);
                return;
            }

            const script = document.createElement("script");

            script.src =
                "https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js";

            script.onload = () => {
                if (typeof window.html2canvas === "function") {
                    resolve(window.html2canvas);
                } else {
                    reject(new Error("Poster image library could not load."));
                }
            };

            script.onerror = () => {
                reject(new Error("Could not load the poster download library."));
            };

            document.head.appendChild(script);
        });
    }

    if (poster && downloadButton) {
        downloadButton.addEventListener("click", async () => {
            const originalText = downloadButton.innerHTML;

            downloadButton.disabled = true;
            downloadButton.textContent = "Preparing your poster...";

            try {
                updatePoster();

                const html2canvas = await loadHtml2Canvas();

                const canvas = await html2canvas(poster, {
                    scale: 3,
                    useCORS: true,
                    backgroundColor: null,
                    logging: false
                });

                const blob = await new Promise((resolve, reject) => {
                    canvas.toBlob((result) => {
                        if (result) {
                            resolve(result);
                        } else {
                            reject(new Error("Could not create PNG image."));
                        }
                    }, "image/png");
                });

                const downloadURL = URL.createObjectURL(blob);
                const link = document.createElement("a");

                const businessName =
                    document.getElementById("posterName")?.value.trim()
                    || "BizGrow";

                const safeName = businessName
                    .replace(/[^a-z0-9]/gi, "-")
                    .replace(/-+/g, "-")
                    .replace(/^-|-$/g, "");

                link.href = downloadURL;
                link.download = `${safeName || "BizGrow"}-Poster.png`;

                document.body.appendChild(link);
                link.click();
                link.remove();

                setTimeout(() => URL.revokeObjectURL(downloadURL), 1000);

                downloadButton.innerHTML =
                    '<i class="bi bi-check-circle me-2"></i>Downloaded!';

                setTimeout(() => {
                    downloadButton.innerHTML = originalText;
                }, 2000);

            } catch (error) {
                console.error("Poster Download Error:", error);
                alert("Poster download failed: " + error.message);
                downloadButton.innerHTML = originalText;

            } finally {
                downloadButton.disabled = false;
            }
        });
    }

    // =====================================
    // AI HISTORY
    // =====================================

    let allHistory = [];

    // CREATE HISTORY SECTION
    function createHistorySection() {
        if (document.getElementById("history")) return;

        const section = document.createElement("section");
        section.id = "history";
        section.className = "py-5";
        section.style.background = "#f8f9ff";

        section.innerHTML = `
            <div class="container">
                <div class="text-center mb-4">
                    <span class="badge bg-primary-subtle text-primary mb-2">
                        YOUR ACTIVITY
                    </span>
                    <h2 class="fw-bold">Your AI History</h2>
                    <p class="text-secondary">
                        View your previously generated AI results.
                    </p>
                </div>

                <div class="card border-0 shadow-sm rounded-4">
                    <div class="card-body p-4">
                        <div class="row g-3 mb-4">
                            <div class="col-md-6">
                                <input type="search"
                                    id="historySearch"
                                    class="form-control"
                                    placeholder="Search by business name...">
                            </div>

                            <div class="col-md-4">
                                <select id="historyFilter" class="form-select">
                                    <option value="all">All History</option>
                                    <option value="business-advisor">Business Advisor</option>
                                    <option value="marketing-assistant">Marketing Assistant</option>
                                    <option value="poster-generator">Poster Generator</option>
                                </select>
                            </div>

                            <div class="col-md-2">
                                <button id="refreshHistory"
                                    class="btn btn-outline-primary w-100">
                                    <i class="bi bi-arrow-clockwise"></i> Refresh
                                </button>
                            </div>
                        </div>

                        <div id="historyMessage"
                            class="text-center text-secondary py-4">
                            Login to view your AI history.
                        </div>

                        <div id="historyList" class="row g-3"></div>
                    </div>
                </div>
            </div>
        `;

        const footer = document.querySelector("footer");

        if (footer) {
            footer.parentNode.insertBefore(section, footer);
        } else {
            document.body.appendChild(section);
        }
    }

    // CREATE HISTORY DETAIL MODAL
    function createHistoryModal() {
        if (document.getElementById("historyDetailModal")) return;

        const modal = document.createElement("div");

        modal.innerHTML = `
            <div class="modal fade" id="historyDetailModal" tabindex="-1">
                <div class="modal-dialog modal-lg modal-dialog-scrollable">
                    <div class="modal-content border-0 rounded-4">
                        <div class="modal-header">
                            <h5 class="modal-title fw-bold">
                                <i class="bi bi-stars me-2"></i>
                                AI Generated Result
                            </h5>
                            <button type="button" class="btn-close"
                                data-bs-dismiss="modal"></button>
                        </div>

                        <div class="modal-body">
                            <h6 id="historyDetailBusiness"
                                class="fw-bold mb-3"></h6>

                            <pre id="historyDetailContent"
                                class="p-3 rounded-3"
                                style="white-space:pre-wrap;overflow-wrap:anywhere;background:#f8f9ff;font-family:inherit;line-height:1.7;"></pre>
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal.firstElementChild);
    }

    // ADD HISTORY NAVBAR LINK
    function createHistoryNavLink() {
        const navbarNav = document.querySelector(".navbar-nav");

        if (!navbarNav || document.getElementById("historyNavLink")) return;

        const item = document.createElement("li");
        item.className = "nav-item";

        item.innerHTML = `
            <a class="nav-link" href="#history" id="historyNavLink">
                <i class="bi bi-clock-history me-1"></i> History
            </a>
        `;

        navbarNav.appendChild(item);

        item.querySelector("a").addEventListener("click", () => {
            loadHistory();
        });
    }

    // FORMAT GENERATED RESULT
    function formatHistoryResult(result) {
        if (typeof result === "string") {
            return result;
        }

        if (result && typeof result === "object") {
            return Object.entries(result)
                .map(([key, value]) => {
                    const formattedKey = key
                        .replace(/([A-Z])/g, " $1")
                        .replace(/^./, char => char.toUpperCase());

                    let formattedValue = value;

                    if (Array.isArray(value)) {
                        formattedValue = value.join(", ");
                    } else if (typeof value === "object" && value !== null) {
                        formattedValue = JSON.stringify(value, null, 2);
                    }

                    return `${formattedKey}:\n${formattedValue ?? ""}`;
                })
                .join("\n\n");
        }

        return "No result available.";
    }

    // DISPLAY HISTORY
    function displayHistory(items) {
        const list = document.getElementById("historyList");
        const message = document.getElementById("historyMessage");

        if (!list || !message) return;

        list.innerHTML = "";

        if (!items.length) {
            message.textContent = "No AI history found.";
            return;
        }

        message.textContent = `${items.length} saved result(s) found.`;

        const toolNames = {
            "business-advisor": "Business Advisor",
            "marketing-assistant": "Marketing Assistant",
            "poster-generator": "Poster Generator"
        };

        items.forEach(item => {
            const date = item.createdAt
                ? new Date(item.createdAt).toLocaleString("en-IN")
                : "Date unavailable";

            const toolName = toolNames[item.toolType] || item.toolType;
            const card = document.createElement("div");

            card.className = "col-md-6";

            const cardBody = document.createElement("div");
            cardBody.className =
                "card h-100 border-0 shadow-sm rounded-4";

            const body = document.createElement("div");
            body.className = "card-body p-4";

            const badge = document.createElement("span");
            badge.className = "badge bg-primary-subtle text-primary mb-3";
            badge.textContent = toolName;

            const title = document.createElement("h5");
            title.className = "fw-bold";
            title.textContent = item.businessName || "My Business";

            const dateText = document.createElement("p");
            dateText.className = "small text-secondary";
            dateText.innerHTML = '<i class="bi bi-calendar3 me-1"></i> ';
            dateText.appendChild(document.createTextNode(date));

            const actions = document.createElement("div");
            actions.className = "d-flex gap-2";

            const viewButton = document.createElement("button");
            viewButton.className = "btn btn-primary btn-sm";
            viewButton.innerHTML = '<i class="bi bi-eye me-1"></i> View';

            const deleteButton = document.createElement("button");
            deleteButton.className = "btn btn-outline-danger btn-sm";
            deleteButton.innerHTML = '<i class="bi bi-trash me-1"></i> Delete';

            viewButton.addEventListener("click", () => {
                document.getElementById("historyDetailBusiness").textContent =
                    `${item.businessName || "My Business"} — ${toolName}`;

                document.getElementById("historyDetailContent").textContent =
                    formatHistoryResult(item.generatedResult);

                const modal = new bootstrap.Modal(
                    document.getElementById("historyDetailModal")
                );

                modal.show();
            });

            deleteButton.addEventListener("click", async () => {
                if (!confirm("Are you sure you want to delete this history item?")) {
                    return;
                }

                const token = localStorage.getItem("bizgrowToken");

                try {
                    const response = await fetch(
                        `${API_URL}/api/ai/history/${encodeURIComponent(item._id)}`,
                        {
                            method: "DELETE",
                            headers: {
                                Authorization: `Bearer ${token}`
                            }
                        }
                    );

                    const data = await readApiResponse(
                        response,
                        "Delete History"
                    );

                    alert(data.message || "History deleted successfully!");

                    await loadHistory();

                } catch (error) {
                    alert("Delete Error: " + error.message);
                }
            });

            actions.append(viewButton, deleteButton);
            body.append(badge, title, dateText, actions);
            cardBody.appendChild(body);
            card.appendChild(cardBody);
            list.appendChild(card);
        });
    }

    // SEARCH AND FILTER
    function applyHistoryFilters() {
        const search = document.getElementById("historySearch")
            ?.value.trim().toLowerCase() || "";

        const filter = document.getElementById("historyFilter")?.value || "all";

        const filtered = allHistory.filter(item => {
            const matchesSearch =
                (item.businessName || "").toLowerCase().includes(search);

            const matchesFilter =
                filter === "all" || item.toolType === filter;

            return matchesSearch && matchesFilter;
        });

        displayHistory(filtered);
    }

    // FETCH HISTORY FROM MONGODB
    async function loadHistory() {
        const message = document.getElementById("historyMessage");
        const list = document.getElementById("historyList");
        const token = localStorage.getItem("bizgrowToken");

        if (!message || !list) return;

        if (!token) {
            allHistory = [];
            list.innerHTML = "";
            message.textContent =
                "Please login first to view your AI history.";
            return;
        }

        message.textContent = "Loading your AI history...";
        list.innerHTML = "";

        try {
            const response = await fetch(
                `${API_URL}/api/ai/history`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await readApiResponse(response, "AI History");

            allHistory = data.history || [];

            applyHistoryFilters();

        } catch (error) {
            console.error("History Error:", error);
            message.textContent = "Unable to load history: " + error.message;
        }
    }

    // INITIALIZE HISTORY
    createHistorySection();
    createHistoryModal();
    createHistoryNavLink();

    document.getElementById("historySearch")
        ?.addEventListener("input", applyHistoryFilters);

    document.getElementById("historyFilter")
        ?.addEventListener("change", applyHistoryFilters);

    document.getElementById("refreshHistory")
        ?.addEventListener("click", loadHistory);

    if (localStorage.getItem("bizgrowToken")) {
        loadHistory();
    }

    // =====================================
    // CONTACT FORM
    // =====================================

    const contactForm = document.getElementById("contactForm");
    const contactNotice = document.getElementById("contactNotice");

    if (contactForm) {
        contactForm.addEventListener("submit", (event) => {
            event.preventDefault();

            if (contactNotice) {
                contactNotice.classList.remove("d-none");
            }

            contactForm.reset();
        });
    }

});

// =====================================
// HTML SECURITY HELPER
// =====================================

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    }[character]));
}

// HASHTAG HELPER
function hashtagify(value) {
    return String(value).replace(/[^a-z0-9]/gi, "");
}
