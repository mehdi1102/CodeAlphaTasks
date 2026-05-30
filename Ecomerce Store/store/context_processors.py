from .cart import get_cart_items, get_cart_totals


def cart_summary(request):
    cart_drawer_open = request.session.pop("cart_drawer_open", False)
    if cart_drawer_open:
        request.session.modified = True

    cart_items, cart_total = get_cart_items(request.session)
    return {
        "cart_count": get_cart_totals(request.session).get("count", 0),
        "cart_drawer_open": cart_drawer_open,
        "cart_items": cart_items,
        "cart_total": cart_total,
    }
