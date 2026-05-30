document.addEventListener("input", (event) => {
    if (event.target.matches('input[type="number"]')) {
        const input = event.target;
        const min = Number(input.min || 0);
        const max = Number(input.max || input.value);
        const value = Number(input.value);

        if (value < min) {
            input.value = min;
        }
        if (input.max && value > max) {
            input.value = max;
        }
    }
});

const themeToggle = document.querySelector(".theme-toggle");

function setTheme(theme) {
    const isDark = theme === "dark";

    document.documentElement.dataset.theme = theme;
    localStorage.setItem("theme", theme);

    if (themeToggle) {
        themeToggle.setAttribute("aria-pressed", String(isDark));
        themeToggle.setAttribute("aria-label", isDark ? "Switch to light theme" : "Switch to dark theme");
        themeToggle.querySelector(".theme-toggle__text").textContent = isDark ? "Light" : "Dark";
    }
}

if (themeToggle) {
    setTheme(document.documentElement.dataset.theme || "light");

    themeToggle.addEventListener("click", () => {
        const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        setTheme(nextTheme);
    });
}

const sidebarToggle = document.querySelector(".sidebar-toggle");
const categorySidebar = document.querySelector(".category-sidebar");
const sidebarClose = document.querySelector(".sidebar-close");
const sidebarBackdrop = document.querySelector(".sidebar-backdrop");

function setSidebarOpen(isOpen) {
    if (!categorySidebar || !sidebarBackdrop || !sidebarToggle) {
        return;
    }

    categorySidebar.classList.toggle("is-open", isOpen);
    sidebarBackdrop.hidden = !isOpen;
    sidebarToggle.setAttribute("aria-expanded", String(isOpen));
}

if (sidebarToggle && categorySidebar && sidebarBackdrop) {
    categorySidebar.querySelectorAll("a").forEach((link) => {
        const linkUrl = new URL(link.href);
        const currentUrl = new URL(window.location.href);
        const samePath = linkUrl.pathname === currentUrl.pathname;
        const sameCategory = linkUrl.searchParams.get("category") === currentUrl.searchParams.get("category");

        link.classList.toggle("is-active", samePath && sameCategory);
    });

    sidebarToggle.addEventListener("click", () => {
        setSidebarOpen(!categorySidebar.classList.contains("is-open"));
    });

    sidebarClose.addEventListener("click", () => setSidebarOpen(false));
    sidebarBackdrop.addEventListener("click", () => setSidebarOpen(false));

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            setSidebarOpen(false);
        }
    });
}

const cartSidebar = document.querySelector(".cart-sidebar");
const cartSidebarClose = document.querySelector(".cart-sidebar-close");
const cartSidebarBackdrop = document.querySelector(".cart-sidebar-backdrop");

function setCartSidebarOpen(isOpen) {
    if (!cartSidebar || !cartSidebarBackdrop) {
        return;
    }

    cartSidebar.classList.toggle("is-open", isOpen);
    cartSidebarBackdrop.hidden = !isOpen;
}

if (cartSidebar && cartSidebarBackdrop) {
    if (cartSidebar.dataset.openOnLoad === "true") {
        setCartSidebarOpen(true);
    }

    cartSidebarClose?.addEventListener("click", () => setCartSidebarOpen(false));
    cartSidebarBackdrop.addEventListener("click", () => setCartSidebarOpen(false));

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            setCartSidebarOpen(false);
        }
    });
}

const checkoutForm = document.querySelector(".checkout-form");
const cardFields = document.querySelector(".card-fields");

function updatePaymentFields() {
    if (!checkoutForm || !cardFields) {
        return;
    }

    let selectedInput = checkoutForm.querySelector('input[name="payment_method"]:checked');
    if (!selectedInput) {
        selectedInput = checkoutForm.querySelector('input[name="payment_method"][value="cod"]');
        if (selectedInput) {
            selectedInput.checked = true;
        }
    }

    const selectedMethod = selectedInput?.value;
    const isCard = selectedMethod === "card";
    cardFields.hidden = !isCard;
    cardFields.querySelectorAll("input").forEach((input) => {
        input.required = isCard;
    });
}

if (checkoutForm && cardFields) {
    const cardNumberInput = checkoutForm.querySelector("#id_card_number");
    const cardExpiryInput = checkoutForm.querySelector("#id_card_expiry");
    const cardCvvInput = checkoutForm.querySelector("#id_card_cvv");

    cardNumberInput?.addEventListener("input", () => {
        const digits = cardNumberInput.value.replace(/\D/g, "").slice(0, 16);
        cardNumberInput.value = digits.replace(/(\d{4})(?=\d)/g, "$1 ");
    });

    cardExpiryInput?.addEventListener("input", () => {
        const digits = cardExpiryInput.value.replace(/\D/g, "").slice(0, 4);
        cardExpiryInput.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
    });

    cardCvvInput?.addEventListener("input", () => {
        cardCvvInput.value = cardCvvInput.value.replace(/\D/g, "").slice(0, 4);
    });

    checkoutForm.querySelectorAll('input[name="payment_method"]').forEach((input) => {
        input.addEventListener("change", updatePaymentFields);
    });
    updatePaymentFields();
}

const offerSlides = Array.from(document.querySelectorAll(".offer-slide"));
const offerDots = Array.from(document.querySelectorAll(".offer-dot"));
let currentOffer = 0;
let offerTimer;

function showOffer(index) {
    if (!offerSlides.length) {
        return;
    }

    currentOffer = (index + offerSlides.length) % offerSlides.length;

    offerSlides.forEach((slide, slideIndex) => {
        slide.classList.toggle("is-active", slideIndex === currentOffer);
    });

    offerDots.forEach((dot, dotIndex) => {
        const isActive = dotIndex === currentOffer;
        dot.classList.toggle("is-active", isActive);
        dot.toggleAttribute("aria-current", isActive);
    });
}

function startOfferRotation() {
    window.clearInterval(offerTimer);
    offerTimer = window.setInterval(() => {
        showOffer(currentOffer + 1);
    }, 3800);
}

if (offerSlides.length) {
    offerDots.forEach((dot, index) => {
        dot.addEventListener("click", () => {
            showOffer(index);
            startOfferRotation();
        });
    });

    showOffer(0);
    startOfferRotation();
}

const productImages = Array.from(document.querySelectorAll(".detail-gallery-image"));
const productImageDots = Array.from(document.querySelectorAll(".detail-gallery-dot"));
let currentProductImage = 0;
let productImageTimer;

function showProductImage(index) {
    if (!productImages.length) {
        return;
    }

    currentProductImage = (index + productImages.length) % productImages.length;

    productImages.forEach((image, imageIndex) => {
        image.classList.toggle("is-active", imageIndex === currentProductImage);
    });

    productImageDots.forEach((dot, dotIndex) => {
        const isActive = dotIndex === currentProductImage;
        dot.classList.toggle("is-active", isActive);
        dot.toggleAttribute("aria-current", isActive);
    });
}

function startProductImageRotation() {
    window.clearInterval(productImageTimer);
    productImageTimer = window.setInterval(() => {
        showProductImage(currentProductImage + 1);
    }, 3200);
}

if (productImages.length) {
    productImageDots.forEach((dot, index) => {
        dot.addEventListener("click", () => {
            showProductImage(index);
            startProductImageRotation();
        });
    });

    showProductImage(0);
    startProductImageRotation();
}

document.querySelectorAll(".product-card-image").forEach((image) => {
    const gallery = (image.dataset.gallery || "")
        .split("|")
        .filter(Boolean);

    if (gallery.length < 2) {
        return;
    }

    let imageIndex = 0;
    let imageTimer;

    function showNextCardImage() {
        imageIndex = (imageIndex + 1) % gallery.length;
        image.style.opacity = "0";

        window.setTimeout(() => {
            image.src = gallery[imageIndex];
            image.style.opacity = "1";
        }, 140);
    }

    image.addEventListener("mouseenter", () => {
        window.clearInterval(imageTimer);
        showNextCardImage();
        imageTimer = window.setInterval(showNextCardImage, 1100);
    });

    image.addEventListener("mouseleave", () => {
        window.clearInterval(imageTimer);
        imageIndex = 0;
        image.src = gallery[0];
        image.style.opacity = "1";
    });
});
