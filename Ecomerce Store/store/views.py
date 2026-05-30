from django.contrib import messages
from django.contrib.auth import login
from django.contrib.auth.decorators import login_required
from django.db import transaction
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.views.decorators.http import require_POST

from .cart import get_cart, get_cart_items, save_cart
from .forms import AccountForm, CheckoutForm, RegisterForm
from .models import Order, OrderItem, Product


DEFAULT_PRODUCT_IMAGE = "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=900&q=80"


def product_gallery(product):
    detail_gallery = PRODUCT_DETAIL_CONTENT.get(product.name, {}).get("gallery")
    if detail_gallery:
        return detail_gallery
    if product.image_url:
        return [product.image_url]
    return [DEFAULT_PRODUCT_IMAGE]


def product_highlights(product):
    if product.highlights:
        return [line.strip() for line in product.highlights.splitlines() if line.strip()]
    return [
        "Carefully selected for everyday use",
        "Quality-focused pick from Mehdi's Store",
        "Ready to add to your setup",
    ]


PRODUCT_DETAIL_CONTENT = {
    "Aurora Smart Watch": {
        "description": "The Aurora Smart Watch is built for everyday tracking, quick notifications, and a cleaner look on the wrist. Its bright display makes stats easy to read outdoors, while the soft strap keeps it comfortable through workouts, commuting, and long desk days.",
        "highlights": [
            "Always-on display with glanceable fitness stats",
            "Heart-rate tracking for workouts and daily wellness",
            "Lightweight strap designed for all-day comfort",
        ],
        "gallery": [
            "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1434493789847-2f02dc6ca35d?auto=format&fit=crop&w=1000&q=80",
        ],
    },
    "Nimbus Headphones": {
        "description": "Nimbus Headphones bring focused listening to busy days with cushioned over-ear comfort, active noise cancellation, and battery life made for long study sessions, travel, or work calls.",
        "highlights": [
            "Active noise cancellation for a quieter listening space",
            "Soft ear cushions for extended wear",
            "Wireless design with long battery performance",
        ],
        "gallery": [
            "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1484704849700-f032a568e944?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1546435770-a3e426bf472b?auto=format&fit=crop&w=1000&q=80",
        ],
    },
    "Volt Charging Dock": {
        "description": "The Volt Charging Dock keeps your everyday devices ready without cable clutter. It is a practical desktop station for phones, earbuds, and compact accessories that need quick, tidy charging.",
        "highlights": [
            "Compact dock for phones and small accessories",
            "Clean desktop footprint with fast access",
            "Useful for bedside, office, or study setups",
        ],
        "gallery": [
            "https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1586953208448-b95a79798f07?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&w=1000&q=80",
        ],
    },
    "Terra Backpack": {
        "description": "The Terra Backpack is made for daily movement with laptop storage, weather-resistant fabric, and quick-access pockets for chargers, keys, and tech accessories.",
        "highlights": [
            "Dedicated laptop space for everyday carry",
            "Weather-resistant material for daily commuting",
            "Organized pockets for cables and accessories",
        ],
        "gallery": [
            "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1547949003-9792a18a2601?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?auto=format&fit=crop&w=1000&q=80",
        ],
    },
    "Luma Desk Lamp": {
        "description": "The Luma Desk Lamp adds controlled light to work, study, and reading spaces. Touch controls and adjustable color temperature make it easy to shift from focused work to warmer evening light.",
        "highlights": [
            "Touch controls for quick brightness changes",
            "Warm-to-cool lighting for different tasks",
            "Minimal profile for compact desk setups",
        ],
        "gallery": [
            "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1494438639946-1ebd1d20bf85?auto=format&fit=crop&w=1000&q=80",
        ],
    },
    "Pulse Bluetooth Speaker": {
        "description": "The Pulse Bluetooth Speaker is a grab-and-go audio companion with strong bass, splash resistance, and enough battery for music through the day.",
        "highlights": [
            "Portable shape for travel, desk, or outdoor use",
            "Splash-resistant build for relaxed listening",
            "Balanced sound with rich bass performance",
        ],
        "gallery": [
            "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1545454675-3531b543be5d?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1589003077984-894e133dabab?auto=format&fit=crop&w=1000&q=80",
        ],
    },
    "Nova Mechanical Keyboard": {
        "description": "The Nova Mechanical Keyboard gives a crisp typing feel in a compact wireless layout. Hot-swap switches and soft RGB lighting make it easy to tune for gaming, coding, or everyday writing.",
        "highlights": [
            "Compact wireless layout for cleaner desks",
            "Hot-swap switches for easy customization",
            "Soft RGB backlighting for low-light typing",
        ],
        "gallery": [
            "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1618384887929-16ec33fab9ef?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1595044426077-d36d9236d54a?auto=format&fit=crop&w=1000&q=80",
        ],
    },
    "PixelView 27 Monitor": {
        "description": "The PixelView 27 Monitor gives your setup more room to breathe with a sharp QHD panel, slim frame, vivid color, and USB-C display input for modern laptops.",
        "highlights": [
            "27-inch QHD panel for sharper workspaces",
            "Slim frame that fits clean desktop setups",
            "USB-C display input for simple laptop docking",
        ],
        "gallery": [
            "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1547082299-de196ea013d6?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1593640408182-31c70c8268f5?auto=format&fit=crop&w=1000&q=80",
        ],
    },
    "Orbit Wireless Mouse": {
        "description": "The Orbit Wireless Mouse is shaped for comfortable control with silent clicks, rechargeable power, precision tracking, and quick switching between paired devices.",
        "highlights": [
            "Ergonomic shape for daily productivity",
            "Silent clicks for shared spaces",
            "Multi-device pairing for flexible workflows",
        ],
        "gallery": [
            "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1613141411244-0e4ac259d217?auto=format&fit=crop&w=1000&q=80",
        ],
    },
    "CoreBook Pro Sleeve": {
        "description": "The CoreBook Pro Sleeve protects your laptop with padded lining, a water-resistant outer layer, and an accessory pocket for everyday carry essentials.",
        "highlights": [
            "Padded interior for daily device protection",
            "Accessory pocket for chargers and small gear",
            "Water-resistant fabric for commuting",
        ],
        "gallery": [
            "https://images.unsplash.com/photo-1541807084-5c52b6b3adef?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=1000&q=80",
        ],
    },
    "StreamPro Webcam": {
        "description": "StreamPro Webcam sharpens video calls, online classes, and content recording with Full HD capture, quick autofocus, and helpful low-light correction for uneven rooms.",
        "highlights": [
            "Full HD video for calls and streaming",
            "Autofocus keeps faces crisp while moving",
            "Built-in microphone reduces background noise",
        ],
        "gallery": [
            "https://images.unsplash.com/photo-1587826080692-f439cd0b70da?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1616588589676-62b3bd4ff6d2?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1598550476439-6847785fcea6?auto=format&fit=crop&w=1000&q=80",
        ],
    },
    "Flex Tablet Stand": {
        "description": "Flex Tablet Stand gives tablets and compact screens a steadier viewing angle for video calls, recipes, streaming, sketching, or second-screen desk setups.",
        "highlights": [
            "Adjustable angle for work and entertainment",
            "Aluminum body with a stable desk footprint",
            "Fits tablets, e-readers, and compact displays",
        ],
        "gallery": [
            "https://images.unsplash.com/photo-1611532736597-de2d4265fba3?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1585790050230-5dd28404ccb9?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1561154464-82e9adf32764?auto=format&fit=crop&w=1000&q=80",
        ],
    },
    "SignalMax Wi-Fi Router": {
        "description": "SignalMax Wi-Fi Router is designed for stable browsing, video calls, and streaming across busy homes with dual-band coverage and a simple setup flow.",
        "highlights": [
            "Dual-band wireless coverage for home use",
            "Stable performance for streaming and calls",
            "Fast setup for everyday networks",
        ],
        "gallery": [
            "https://images.unsplash.com/photo-1606904825846-647eb07f5be2?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1544197150-b99a580bb7a8?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1000&q=80",
        ],
    },
    "PocketVault SSD 1TB": {
        "description": "PocketVault SSD 1TB gives creators, students, and professionals fast portable storage for documents, photos, videos, backups, and project files.",
        "highlights": [
            "1TB capacity for files and backups",
            "USB-C connection for fast transfers",
            "Compact build for travel and everyday carry",
        ],
        "gallery": [
            "https://images.unsplash.com/photo-1597848212624-a19eb35e2651?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1611567181534-8e6c33d7a41f?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1591799264318-7e6ef8ddb7ea?auto=format&fit=crop&w=1000&q=80",
        ],
    },
    "LinkHub USB-C Dock": {
        "description": "LinkHub USB-C Dock expands a laptop with HDMI, charging, card reader access, and extra ports while staying small enough to carry between desks.",
        "highlights": [
            "Multi-port USB-C expansion for modern laptops",
            "HDMI and card reader support",
            "Pass-through charging in a compact body",
        ],
        "gallery": [
            "https://images.unsplash.com/photo-1625842268584-8f3296236761?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1550009158-9ebf69173e03?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1516321497487-e288fb19713f?auto=format&fit=crop&w=1000&q=80",
        ],
    },
    "Aero Gaming Controller": {
        "description": "Aero Gaming Controller brings responsive wireless control to relaxed gaming sessions with textured grips, accurate triggers, and a battery made for longer play.",
        "highlights": [
            "Wireless control for comfortable play",
            "Textured grips and responsive triggers",
            "Long battery life for extended sessions",
        ],
        "gallery": [
            "https://images.unsplash.com/photo-1600080972464-8e5f35f63d08?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1593118247619-e2d6f056869e?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1621259182978-fbf93132d53d?auto=format&fit=crop&w=1000&q=80",
        ],
    },
}


CATEGORIES = [
    {"slug": "wearables", "label": "Wearables"},
    {"slug": "audio", "label": "Audio"},
    {"slug": "workspace", "label": "Workspace"},
    {"slug": "accessories", "label": "Accessories"},
    {"slug": "bags-protection", "label": "Bags & Protection"},
    {"slug": "networking", "label": "Networking"},
    {"slug": "storage", "label": "Storage"},
    {"slug": "gaming", "label": "Gaming"},
]

PRODUCT_CATEGORIES = {
    "Aurora Smart Watch": "wearables",
    "Nimbus Headphones": "audio",
    "Pulse Bluetooth Speaker": "audio",
    "PixelView 27 Monitor": "workspace",
    "Luma Desk Lamp": "workspace",
    "StreamPro Webcam": "workspace",
    "Nova Mechanical Keyboard": "accessories",
    "Orbit Wireless Mouse": "accessories",
    "Volt Charging Dock": "accessories",
    "Flex Tablet Stand": "accessories",
    "LinkHub USB-C Dock": "accessories",
    "Terra Backpack": "bags-protection",
    "CoreBook Pro Sleeve": "bags-protection",
    "SignalMax Wi-Fi Router": "networking",
    "PocketVault SSD 1TB": "storage",
    "Aero Gaming Controller": "gaming",
}


def product_list(request):
    selected_category = request.GET.get("category", "all")
    category_slugs = {category["slug"] for category in CATEGORIES}
    category_labels = {category["slug"]: category["label"] for category in CATEGORIES}
    if selected_category not in category_slugs:
        selected_category = "all"

    products = Product.objects.filter(is_active=True)
    product_cards = [
        {
            "product": product,
            "gallery": product_gallery(product),
            "category": PRODUCT_CATEGORIES.get(product.name, "accessories"),
            "category_label": category_labels.get(PRODUCT_CATEGORIES.get(product.name), "Accessories"),
        }
        for product in products
        if selected_category == "all" or PRODUCT_CATEGORIES.get(product.name) == selected_category
    ]
    return render(
        request,
        "store/product_list.html",
        {
            "categories": CATEGORIES,
            "product_cards": product_cards,
            "selected_category": selected_category,
        },
    )


def product_detail(request, pk):
    product = get_object_or_404(Product, pk=pk, is_active=True)
    detail_content = PRODUCT_DETAIL_CONTENT.get(
        product.name,
        {
            "description": product.description,
            "highlights": product_highlights(product),
            "gallery": product_gallery(product),
        },
    )
    return render(
        request,
        "store/product_detail.html",
        {"product": product, "detail_content": detail_content},
    )


@require_POST
def add_to_cart(request, product_id):
    product = get_object_or_404(Product, pk=product_id, is_active=True)
    quantity = max(1, int(request.POST.get("quantity", 1)))
    next_url = request.POST.get("next")
    cart = get_cart(request.session)
    current_quantity = int(cart.get(str(product.id), 0))
    cart[str(product.id)] = min(product.stock, current_quantity + quantity)
    save_cart(request.session, cart)
    if next_url != reverse("checkout"):
        request.session["cart_drawer_open"] = True
        request.session.modified = True
    messages.success(request, f"{product.name} added to cart.")
    return redirect(next_url or "cart_detail")


@require_POST
def buy_now(request, product_id):
    product = get_object_or_404(Product, pk=product_id, is_active=True)
    quantity = max(1, int(request.POST.get("quantity", 1)))
    request.session["buy_now"] = {
        "product_id": product.id,
        "quantity": min(product.stock, quantity),
    }
    request.session.modified = True
    return redirect("checkout")


def cart_detail(request):
    items, total = get_cart_items(request.session)
    return render(request, "store/cart.html", {"items": items, "total": total})


def shipping_policy(request):
    return render(
        request,
        "store/info_page.html",
        {
            "title": "Shipping Policy",
            "eyebrow": "Delivery details",
            "intro": "We pack every Mehdi's Store order carefully and process deliveries as quickly as possible.",
            "points": [
                "Standard delivery usually takes 3 to 5 business days after order confirmation.",
                "Orders over $150 qualify for free standard delivery.",
                "You will receive an order confirmation and status updates in your account order history.",
                "Please make sure your phone number and address are correct before placing an order.",
            ],
        },
    )


def refund_policy(request):
    return render(
        request,
        "store/info_page.html",
        {
            "title": "Refund Policy",
            "eyebrow": "Returns and refunds",
            "intro": "If something is not right, we want the return process to stay simple and fair.",
            "points": [
                "Refund or replacement requests should be made within 7 days of delivery.",
                "Products must be unused, complete, and returned with original packaging.",
                "Damaged or incorrect items should be reported with order details as soon as possible.",
                "Refunds are reviewed after the returned product is received and inspected.",
            ],
        },
    )


def contact_us(request):
    return render(
        request,
        "store/info_page.html",
        {
            "title": "Contact Us",
            "eyebrow": "Support",
            "intro": "Need help with an order, product, payment, or delivery? Reach out to Mehdi's Store support.",
            "points": [
                "Email: support@mehdisstore.com",
                "Phone: +92 300 0000000",
                "Support hours: Monday to Saturday, 10:00 AM to 6:00 PM",
                "For faster help, include your order number and registered username.",
            ],
        },
    )


@login_required
def account_detail(request):
    form = AccountForm(request.POST or None, instance=request.user)
    if request.method == "POST" and form.is_valid():
        form.save()
        messages.success(request, "Account details updated.")
        return redirect("account_detail")

    orders = Order.objects.filter(user=request.user)[:5]
    return render(request, "store/account.html", {"form": form, "orders": orders})


@require_POST
def update_cart(request, product_id):
    product = get_object_or_404(Product, pk=product_id, is_active=True)
    quantity = max(0, int(request.POST.get("quantity", 1)))
    next_url = request.POST.get("next")
    cart = get_cart(request.session)
    if quantity == 0:
        cart.pop(str(product.id), None)
    else:
        cart[str(product.id)] = min(product.stock, quantity)
    save_cart(request.session, cart)
    if next_url and next_url != reverse("cart_detail"):
        request.session["cart_drawer_open"] = True
        request.session.modified = True
    return redirect(next_url or "cart_detail")


@require_POST
def remove_from_cart(request, product_id):
    cart = get_cart(request.session)
    cart.pop(str(product_id), None)
    save_cart(request.session, cart)
    return redirect("cart_detail")


@login_required
def checkout(request):
    if request.GET.get("source") == "cart":
        request.session.pop("buy_now", None)
        request.session.modified = True

    buy_now_data = request.session.get("buy_now")
    if buy_now_data:
        product = get_object_or_404(Product, pk=buy_now_data.get("product_id"), is_active=True)
        quantity = max(1, min(product.stock, int(buy_now_data.get("quantity", 1))))
        items = [
            {
                "product": product,
                "quantity": quantity,
                "line_total": product.price * quantity,
            }
        ]
        total = product.price * quantity
        checkout_mode = "buy_now"
    else:
        items, total = get_cart_items(request.session)
        checkout_mode = "cart"

    if not items:
        messages.info(request, "Your cart is empty.")
        return redirect("product_list")

    initial = {
        "full_name": request.user.get_full_name() or request.user.username,
        "email": request.user.email,
    }
    form = CheckoutForm(request.POST or None, initial=initial)
    if request.method == "POST" and form.is_valid():
        payment_method = form.cleaned_data["payment_method"]
        card_number = (form.cleaned_data.get("card_number") or "").replace(" ", "")
        order_data = {
            field: form.cleaned_data[field]
            for field in ["full_name", "email", "phone", "address"]
        }
        with transaction.atomic():
            order = Order.objects.create(
                user=request.user,
                total=total,
                payment_method=payment_method,
                card_last4=card_number[-4:] if payment_method == "card" else "",
                **order_data,
            )
            for item in items:
                OrderItem.objects.create(
                    order=order,
                    product=item["product"],
                    quantity=item["quantity"],
                    price=item["product"].price,
                )
                item["product"].stock = max(0, item["product"].stock - item["quantity"])
                item["product"].save(update_fields=["stock"])
        if checkout_mode == "cart":
            request.session["cart"] = {}
        else:
            request.session.pop("buy_now", None)
        request.session.modified = True
        messages.success(request, f"Order #{order.id} placed successfully.")
        return redirect("order_detail", order_id=order.id)

    return render(
        request,
        "store/checkout.html",
        {"checkout_mode": checkout_mode, "form": form, "items": items, "total": total},
    )


@login_required
def order_history(request):
    orders = Order.objects.filter(user=request.user)
    return render(request, "store/orders.html", {"orders": orders})


@login_required
def order_detail(request, order_id):
    order = get_object_or_404(Order, id=order_id, user=request.user)
    return render(request, "store/order_detail.html", {"order": order})


def register(request):
    if request.user.is_authenticated:
        return redirect("product_list")

    form = RegisterForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        user = form.save()
        login(request, user)
        messages.success(request, "Account created. Welcome!")
        return redirect("product_list")
    return render(request, "store/register.html", {"form": form})
